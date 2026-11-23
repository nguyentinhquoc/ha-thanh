import { BadRequestException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import type { ServicePage } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../common/prisma/prisma.service.js';
import { CustomLoggerService } from '../../../common/logger/custom-logger.service.js';
import { AuditService } from '../../../common/audit/audit.service.js';
import { RedirectService } from '../../../common/redirect/redirect.service.js';
import { handleServiceError } from '../../../common/errors/handle-service-error.js';
import { slugify } from '../../../common/utils/slugify.js';
import type { Actor } from '../../../common/auth/auth.types.js';
import { parseLines, parsePrices, parseTitled } from '../service-lines.js';
import { servicePath, setNavServices } from '../service-nav.store.js';
import type { ServicePageDto, ToggleServicePageDto } from '../dto/service-page.dto.js';

const ordered = [{ sortOrder: 'asc' as const }, { name: 'asc' as const }];
const visible = { isActive: true, deletedAt: null };

/** Trang dịch vụ đã tách sẵn các trường "mỗi dòng 1 mục" để hiển thị */
export function presentService(page: ServicePage) {
  return {
    ...page,
    menuName: page.menuLabel || page.name,
    highlightItems: parseTitled(page.highlights),
    signItems: parseLines(page.signs, 20),
    stepItems: parseTitled(page.steps),
    priceList: parsePrices(page.priceItems),
    concernList: parseLines(page.concerns, 12),
  };
}
export type PresentedService = ReturnType<typeof presentService>;

@Injectable()
export class ServicePagesService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: CustomLoggerService,
    private readonly audit: AuditService,
    private readonly redirects: RedirectService,
  ) {}

  async onModuleInit() {
    await this.refreshNav().catch((error) => this.logger.warn(`Không nạp được menu dịch vụ: ${String(error)}`));
  }

  /** Nạp lại danh sách dịch vụ đang hiển thị cho menu / footer / form đặt lịch */
  async refreshNav(): Promise<void> {
    const pages = await this.prisma.servicePage.findMany({ where: visible, orderBy: ordered });
    setNavServices(
      pages.map((page) => ({
        id: page.id,
        name: page.name,
        slug: page.slug,
        menuLabel: page.menuLabel || page.name,
        icon: page.icon,
        heroLead: page.heroLead,
        showOnHome: page.showOnHome,
        concerns: parseLines(page.concerns, 12),
      })),
    );
  }

  // ─────────── Trang public ───────────

  async bySlug(slug: string) {
    const page = await this.prisma.servicePage.findFirst({ where: { ...visible, slug } });
    return page && presentService(page);
  }

  async listVisible() {
    return (await this.prisma.servicePage.findMany({ where: visible, orderBy: ordered })).map(presentService);
  }

  // ─────────── Admin ───────────

  async adminList(trash = false) {
    const [items, trashCount] = await Promise.all([
      this.prisma.servicePage.findMany({
        where: { deletedAt: trash ? { not: null } : null },
        orderBy: ordered,
        include: { _count: { select: { faqs: true, posts: true, visits: true } } },
      }),
      this.prisma.servicePage.count({ where: { deletedAt: { not: null } } }),
    ]);
    return { items, trashCount };
  }

  /** Danh sách gọn cho ô chọn dịch vụ (FAQ, bài viết, lượt khám) */
  options() {
    return this.prisma.servicePage.findMany({ where: { deletedAt: null }, orderBy: ordered, select: { id: true, name: true, slug: true } });
  }

  async findForEdit(id: string) {
    const page = await this.prisma.servicePage.findFirst({ where: { id, deletedAt: null } });
    if (!page) throw new NotFoundException({ success: false, message: 'Không tìm thấy dịch vụ' });
    return page;
  }

  async create(dto: ServicePageDto, actor: Actor) {
    try {
      const slug = dto.slug ?? slugify(dto.name);
      const page = await this.prisma.$transaction(async (tx) => {
        const created = await tx.servicePage.create({ data: { ...dto, slug } });
        await this.redirects.release(tx, servicePath(slug));
        return created;
      });
      await this.audit.log(actor, { action: 'create', entity: 'ServicePage', entityId: page.id, diff: { name: page.name, slug } });
      await this.refreshNav();
      return { success: true, data: { id: page.id, slug: page.slug } };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Thêm dịch vụ' });
    }
  }

  async update(id: string, dto: ServicePageDto, actor: Actor) {
    try {
      const current = await this.findForEdit(id);
      const slug = dto.slug ?? current.slug;
      const page = await this.prisma.$transaction(async (tx) => {
        const updated = await tx.servicePage.update({ where: { id }, data: { ...dto, slug } });
        // Đổi slug: đường dẫn cũ chuyển hướng 301 sang đường dẫn mới (giữ thứ hạng Google)
        if (slug !== current.slug) await this.redirects.record(tx, servicePath(current.slug), servicePath(slug));
        return updated;
      });
      await this.audit.log(actor, {
        action: 'update',
        entity: 'ServicePage',
        entityId: id,
        diff: { name: page.name, slug: slug !== current.slug ? `${current.slug} → ${slug}` : undefined, isActive: page.isActive },
      });
      await this.refreshNav();
      return { success: true, data: { id: page.id, slug: page.slug } };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Cập nhật dịch vụ' });
    }
  }

  async toggle(id: string, dto: ToggleServicePageDto, actor: Actor) {
    try {
      await this.prisma.servicePage.update({ where: { id }, data: dto });
      await this.audit.log(actor, { action: 'update', entity: 'ServicePage', entityId: id, diff: { ...dto } });
      await this.refreshNav();
      return { success: true };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Cập nhật dịch vụ' });
    }
  }

  async reorder(ids: string[], actor: Actor) {
    try {
      await this.prisma.$transaction(ids.map((id, index) => this.prisma.servicePage.update({ where: { id }, data: { sortOrder: index + 1 } })));
      await this.audit.log(actor, { action: 'reorder', entity: 'ServicePage', diff: { count: ids.length } });
      await this.refreshNav();
      return { success: true };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Sắp xếp dịch vụ' });
    }
  }

  async trash(id: string, actor: Actor) {
    try {
      const page = await this.prisma.servicePage.update({ where: { id }, data: { deletedAt: new Date() } });
      await this.audit.log(actor, { action: 'trash', entity: 'ServicePage', entityId: id, diff: { name: page.name } });
      await this.refreshNav();
      return { success: true, message: 'Đã chuyển dịch vụ vào thùng rác' };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Xoá dịch vụ' });
    }
  }

  async restore(id: string, actor: Actor) {
    try {
      await this.prisma.servicePage.update({ where: { id }, data: { deletedAt: null } });
      await this.audit.log(actor, { action: 'restore', entity: 'ServicePage', entityId: id });
      await this.refreshNav();
      return { success: true, message: 'Đã khôi phục dịch vụ' };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Khôi phục dịch vụ' });
    }
  }

  /** Xoá hẳn – chỉ khi đã ở thùng rác. FAQ / bài viết / lượt khám gắn dịch vụ này được giữ lại (bỏ liên kết). */
  async destroy(id: string, actor: Actor) {
    try {
      const page = await this.prisma.servicePage.findUniqueOrThrow({ where: { id } });
      if (!page.deletedAt) throw new BadRequestException({ success: false, message: 'Chỉ xoá hẳn được dịch vụ đã ở thùng rác' });
      await this.prisma.servicePage.delete({ where: { id } });
      await this.audit.log(actor, { action: 'destroy', entity: 'ServicePage', entityId: id, diff: { name: page.name } });
      return { success: true, message: 'Đã xoá hẳn dịch vụ' };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Xoá hẳn dịch vụ' });
    }
  }
}
