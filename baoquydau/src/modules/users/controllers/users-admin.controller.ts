import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, Render, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { AdminAuthGuard } from '../../../common/auth/admin-auth.guard.js';
import { CurrentUser, Roles } from '../../../common/auth/roles.decorator.js';
import { actorOf, type AppRequest, type AuthUser } from '../../../common/auth/auth.types.js';
import { SessionService } from '../../../common/auth/session.service.js';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js';
import { PrismaService } from '../../../common/prisma/prisma.service.js';
import { pageArgs, pageMeta } from '../../../common/utils/paginate.js';
import { UsersService, toUserDto } from '../services/users.service.js';
import {
  changePasswordSchema,
  createUserSchema,
  updateProfileSchema,
  updateUserSchema,
  type ChangePasswordDto,
  type CreateUserDto,
  type UpdateProfileDto,
  type UpdateUserDto,
} from '../dto/user.dto.js';

const pageOf = (value?: string) => Math.max(1, parseInt(value ?? '1', 10) || 1);

/** Trang admin: tài khoản, hồ sơ, nhật ký */
@Controller('admin')
@UseGuards(AdminAuthGuard)
export class UsersPageController {
  constructor(
    private readonly users: UsersService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('tai-khoan')
  @Roles('ADMIN')
  @Render('admin/users/index.njk')
  async list(@Query('page') page?: string, @Query('q') q?: string) {
    const data = await this.users.list(pageOf(page), q?.trim() || undefined);
    return { ...data, query: { q: q ?? '' }, title: 'Tài khoản' };
  }

  @Get('ho-so')
  @Render('admin/users/profile.njk')
  async profile(@CurrentUser() me: AuthUser) {
    const user = await this.users.findById(me.id);
    return { profile: user && toUserDto(user), title: 'Hồ sơ của tôi' };
  }

  @Get('nhat-ky')
  @Roles('ADMIN')
  @Render('admin/users/audit.njk')
  async audit(@Query('page') page?: string, @Query('entity') entity?: string) {
    const current = pageOf(page);
    const where = entity ? { entity } : {};
    const [items, total, entities] = await Promise.all([
      this.prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, ...pageArgs(current, 30) }),
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({ distinct: ['entity'], select: { entity: true }, orderBy: { entity: 'asc' } }),
    ]);
    return {
      items,
      meta: pageMeta(current, 30, total),
      entities: entities.map((row) => row.entity),
      query: { entity: entity ?? '' },
      title: 'Nhật ký thao tác',
    };
  }
}

@Controller('api/admin')
@UseGuards(AdminAuthGuard)
export class UsersApiController {
  constructor(
    private readonly users: UsersService,
    private readonly sessions: SessionService,
  ) {}

  @Post('users')
  @Roles('ADMIN')
  create(@Body(new ZodValidationPipe(createUserSchema)) dto: CreateUserDto, @Req() req: AppRequest) {
    return this.users.create(dto, actorOf(req));
  }

  @Patch('users/:id')
  @Roles('ADMIN')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateUserSchema)) dto: UpdateUserDto,
    @Req() req: AppRequest,
  ) {
    return this.users.update(id, dto, actorOf(req));
  }

  @Patch('profile')
  updateProfile(@Body(new ZodValidationPipe(updateProfileSchema)) dto: UpdateProfileDto, @CurrentUser() me: AuthUser) {
    return this.users.updateProfile(me.id, dto);
  }

  @Post('profile/password')
  async changePassword(
    @Body(new ZodValidationPipe(changePasswordSchema)) dto: ChangePasswordDto,
    @Req() req: AppRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.users.changePassword(req.user!.id, dto, actorOf(req));
    await this.sessions.issue(res, user); // phiên cũ ở máy khác bị đăng xuất, máy này giữ đăng nhập
    return { success: true, message: 'Đã đổi mật khẩu' };
  }
}
