import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import argon2 from 'argon2';
import type { Role, User } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../common/prisma/prisma.service.js';
import { CustomLoggerService } from '../../../common/logger/custom-logger.service.js';
import { AuditService } from '../../../common/audit/audit.service.js';
import { handleServiceError } from '../../../common/errors/handle-service-error.js';
import { pageArgs, pageMeta } from '../../../common/utils/paginate.js';
import type { Actor } from '../../../common/auth/auth.types.js';
import type { ChangePasswordDto, CreateUserDto, LoginDto, UpdateProfileDto, UpdateUserDto } from '../dto/user.dto.js';

const PAGE_SIZE = 20;

export function toUserDto(user: User) {
  const { passwordHash: _hash, tokenVersion: _tv, ...rest } = user;
  return rest;
}

/** Trang đầu tiên sau khi đăng nhập, theo vai trò */
export function homeFor(role: Role): string {
  return role === 'EDITOR' ? '/admin/bai-viet' : '/admin';
}

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: CustomLoggerService,
    private readonly audit: AuditService,
  ) {}

  private dummyHash?: Promise<string>;

  async login(dto: LoginDto): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    // Luôn chạy verify để thời gian phản hồi như nhau dù email có tồn tại hay không
    this.dummyHash ??= argon2.hash('khong-phai-mat-khau-that');
    const hash = user?.passwordHash ?? (await this.dummyHash);
    const ok = await argon2.verify(hash, dto.password).catch(() => false);
    if (!user || !ok || !user.isActive) {
      throw new UnauthorizedException({ success: false, message: 'Email hoặc mật khẩu không đúng' });
    }
    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    this.logger.logBusiness('login', 'User', user.id);
    return user;
  }

  async list(page: number, q?: string) {
    const where = q
      ? { OR: [{ fullName: { contains: q } }, { email: { contains: q } }] }
      : {};
    const [items, total] = await Promise.all([
      this.prisma.user.findMany({ where, orderBy: [{ isActive: 'desc' }, { createdAt: 'asc' }], ...pageArgs(page, PAGE_SIZE) }),
      this.prisma.user.count({ where }),
    ]);
    return { items: items.map(toUserDto), meta: pageMeta(page, PAGE_SIZE, total) };
  }

  async findById(id: string) {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async create(dto: CreateUserDto, actor: Actor) {
    try {
      const user = await this.prisma.user.create({
        data: { email: dto.email, fullName: dto.fullName, role: dto.role, passwordHash: await argon2.hash(dto.password) },
      });
      await this.audit.log(actor, { action: 'create', entity: 'User', entityId: user.id, diff: { email: user.email, role: user.role } });
      return { success: true, data: toUserDto(user) };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Tạo tài khoản' });
    }
  }

  async update(id: string, dto: UpdateUserDto, actor: Actor) {
    try {
      const current = await this.prisma.user.findUniqueOrThrow({ where: { id } });
      const losingAdmin = current.role === 'ADMIN' && current.isActive && (dto.role !== 'ADMIN' || !dto.isActive);
      if (losingAdmin) {
        const admins = await this.prisma.user.count({ where: { role: 'ADMIN', isActive: true } });
        if (admins <= 1) throw new BadRequestException({ success: false, message: 'Phải còn ít nhất 1 tài khoản Quản trị đang hoạt động' });
      }
      if (id === actor.userId && !dto.isActive) {
        throw new BadRequestException({ success: false, message: 'Không thể tự khoá tài khoản đang đăng nhập' });
      }
      const revokeSessions = Boolean(dto.password) || (current.isActive && !dto.isActive) || current.role !== dto.role;
      const user = await this.prisma.user.update({
        where: { id },
        data: {
          fullName: dto.fullName,
          role: dto.role,
          isActive: dto.isActive,
          ...(dto.password ? { passwordHash: await argon2.hash(dto.password) } : {}),
          ...(revokeSessions ? { tokenVersion: { increment: 1 } } : {}),
        },
      });
      await this.audit.log(actor, {
        action: 'update',
        entity: 'User',
        entityId: id,
        diff: { role: dto.role, isActive: dto.isActive, passwordChanged: Boolean(dto.password) },
      });
      return { success: true, data: toUserDto(user) };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Cập nhật tài khoản' });
    }
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    try {
      const user = await this.prisma.user.update({
        where: { id: userId },
        data: { fullName: dto.fullName, telegramUserId: dto.telegramUserId },
      });
      return { success: true, data: toUserDto(user) };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Cập nhật hồ sơ' });
    }
  }

  /** Đổi mật khẩu; trả user mới (tokenVersion đã tăng) để cấp lại cookie phiên */
  async changePassword(userId: string, dto: ChangePasswordDto, actor: Actor): Promise<User> {
    try {
      const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
      if (!(await argon2.verify(user.passwordHash, dto.currentPassword))) {
        throw new BadRequestException({
          success: false,
          message: 'Mật khẩu hiện tại không đúng',
          errors: { currentPassword: 'Mật khẩu hiện tại không đúng' },
        });
      }
      const updated = await this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash: await argon2.hash(dto.newPassword), tokenVersion: { increment: 1 } },
      });
      await this.audit.log(actor, { action: 'change-password', entity: 'User', entityId: userId });
      return updated;
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Đổi mật khẩu' });
    }
  }
}
