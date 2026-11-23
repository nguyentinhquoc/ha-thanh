import { BadRequestException, Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../common/prisma/prisma.service.js';
import { CustomLoggerService } from '../../../common/logger/custom-logger.service.js';
import { AuditService } from '../../../common/audit/audit.service.js';
import { handleServiceError } from '../../../common/errors/handle-service-error.js';
import { pageArgs, pageMeta } from '../../../common/utils/paginate.js';
import type { Actor } from '../../../common/auth/auth.types.js';
import type { CreateFaqDto, UpdateFaqDto } from '../dto/faq.dto.js';

export const HOME_FAQ_LIMIT = 8;
export const SERVICE_FAQ_LIMIT = 8;
const ADMIN_PAGE_SIZE = 50;

export interface FaqAdminQuery {
  page: number;
  q?: string;
  filter?: 'featured' | 'hidden' | 'trash' | '';
  /** id dịch vụ, 'none' = câu hỏi chung */
  service?: string;
}

/** FAQ đang hiển thị trên website: bật hiển thị và không ở thùng rác */
const visible = { isActive: true, deletedAt: null } satisfies Prisma.FaqWhereInput;
/** Câu hỏi chung hoặc thuộc dịch vụ đang hiển thị (không lộ FAQ của dịch vụ đã tắt) */
const serviceVisible = {
  OR: [{ servicePageId: null }, { servicePage: { isActive: true, deletedAt: null } }],
} satisfies Prisma.FaqWhereInput;
const ordered = [{ sortOrder: 'asc' as const }, { createdAt: 'asc' as const }];

@Injectable()
export class FaqService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: CustomLoggerService,
    private readonly audit: AuditService,
  ) {}

  /** FAQ nổi bật cho trang chủ */
  featured(limit = HOME_FAQ_LIMIT) {
    return this.prisma.faq.findMany({ where: { ...visible, ...serviceVisible, isFeatured: true }, orderBy: ordered, take: limit });
  }

  /** FAQ của 1 dịch vụ (trang dịch vụ, trang con của dịch vụ) */
  forService(servicePageId: string, limit = SERVICE_FAQ_LIMIT) {
    return this.prisma.faq.findMany({ where: { ...visible, servicePageId }, orderBy: ordered, take: limit });
  }

  /** Mọi FAQ đang hiển thị (JSON-LD trang /hoi-dap) */
  allActive() {
    return this.prisma.faq.findMany({ where: { ...visible, ...serviceVisible }, orderBy: ordered });
  }

  /** FAQ chia nhóm theo dịch vụ (theo thứ tự dịch vụ), câu hỏi chung để cuối */
  async groupedByService() {
    const faqs = await this.prisma.faq.findMany({
      where: { ...visible, ...serviceVisible },
      orderBy: ordered,
      include: { servicePage: { select: { id: true, name: true, slug: true, sortOrder: true } } },
    });
    const groups = new Map<string, { service: { name: string; slug: string } | null; sort: number; faqs: typeof faqs }>();
    for (const faq of faqs) {
      const key = faq.servicePage?.id ?? 'chung';
      if (!groups.has(key)) {
        groups.set(key, {
          service: faq.servicePage ? { name: faq.servicePage.name, slug: faq.servicePage.slug } : null,
          sort: faq.servicePage?.sortOrder ?? Number.MAX_SAFE_INTEGER,
          faqs: [],
        });
      }
      groups.get(key)!.faqs.push(faq);
    }
    return { all: faqs, groups: [...groups.values()].sort((a, b) => a.sort - b.sort) };
  }

  async adminList(query: FaqAdminQuery) {
    const where: Prisma.FaqWhereInput = { deletedAt: query.filter === 'trash' ? { not: null } : null };
    if (query.q) {
      where.OR = [{ question: { contains: query.q } }, { answer: { contains: query.q } }];
    }
    if (query.filter === 'featured') where.isFeatured = true;
    if (query.filter === 'hidden') where.isActive = false;
    if (query.service === 'none') where.servicePageId = null;
    else if (query.service) where.servicePageId = query.service;

    const [items, total, counts, trash] = await Promise.all([
      this.prisma.faq.findMany({
        where,
        orderBy: ordered,
        include: { servicePage: { select: { name: true } } },
        ...pageArgs(query.page, ADMIN_PAGE_SIZE),
      }),
      this.prisma.faq.count({ where }),
      this.prisma.faq.groupBy({ by: ['isFeatured', 'isActive'], where: { deletedAt: null }, _count: true }),
      this.prisma.faq.count({ where: { deletedAt: { not: null } } }),
    ]);
    const sum = (rows: typeof counts) => rows.reduce((total, c) => total + c._count, 0);
    return {
      items,
      meta: pageMeta(query.page, ADMIN_PAGE_SIZE, total),
      stats: {
        total: sum(counts),
        featured: sum(counts.filter((c) => c.isFeatured)),
        featuredOnHome: sum(counts.filter((c) => c.isFeatured && c.isActive)),
        hidden: sum(counts.filter((c) => !c.isActive)),
        trash,
      },
    };
  }

  async create(dto: CreateFaqDto, actor: Actor) {
    try {
      const last = await this.prisma.faq.aggregate({ _max: { sortOrder: true } });
      const faq = await this.prisma.faq.create({ data: { ...dto, sortOrder: (last._max.sortOrder ?? 0) + 1 } });
      await this.audit.log(actor, { action: 'create', entity: 'Faq', entityId: faq.id, diff: { question: faq.question, servicePageId: faq.servicePageId } });
      return { success: true, data: faq };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Thêm câu hỏi' });
    }
  }

  async update(id: string, dto: UpdateFaqDto, actor: Actor) {
    try {
      const faq = await this.prisma.faq.update({ where: { id }, data: dto });
      await this.audit.log(actor, { action: 'update', entity: 'Faq', entityId: id, diff: { ...dto, answer: undefined } });
      return { success: true, data: faq };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Cập nhật câu hỏi' });
    }
  }

  /**
   * Sắp xếp lại theo thứ tự id mới. Dùng lại chính các giá trị sortOrder hiện có của nhóm id này
   * nên kéo thả trong 1 trang không làm xáo trộn các trang khác.
   */
  async reorder(ids: string[], actor: Actor) {
    try {
      const rows = await this.prisma.faq.findMany({ where: { id: { in: ids } }, select: { id: true, sortOrder: true } });
      const slots = rows.map((row) => row.sortOrder).sort((a, b) => a - b);
      const known = ids.filter((id) => rows.some((row) => row.id === id));
      // Giá trị trùng nhau (dữ liệu cũ) thì giãn ra để thứ tự luôn xác định
      for (let i = 1; i < slots.length; i++) if (slots[i] <= slots[i - 1]) slots[i] = slots[i - 1] + 1;
      await this.prisma.$transaction(
        known.map((id, index) => this.prisma.faq.update({ where: { id }, data: { sortOrder: slots[index] } })),
      );
      await this.audit.log(actor, { action: 'reorder', entity: 'Faq', diff: { count: known.length } });
      return { success: true };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Sắp xếp câu hỏi' });
    }
  }

  /** Chuyển vào thùng rác (ẩn khỏi website, khôi phục được) */
  async trash(id: string, actor: Actor) {
    try {
      const faq = await this.prisma.faq.update({ where: { id }, data: { deletedAt: new Date() } });
      await this.audit.log(actor, { action: 'trash', entity: 'Faq', entityId: id, diff: { question: faq.question } });
      return { success: true, message: 'Đã chuyển câu hỏi vào thùng rác' };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Xoá câu hỏi' });
    }
  }

  async restore(id: string, actor: Actor) {
    try {
      await this.prisma.faq.update({ where: { id }, data: { deletedAt: null } });
      await this.audit.log(actor, { action: 'restore', entity: 'Faq', entityId: id });
      return { success: true, message: 'Đã khôi phục câu hỏi' };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Khôi phục câu hỏi' });
    }
  }

  /** Xoá hẳn – chỉ áp dụng cho câu hỏi đã ở thùng rác */
  async destroy(id: string, actor: Actor) {
    try {
      const faq = await this.prisma.faq.findUniqueOrThrow({ where: { id } });
      if (!faq.deletedAt) throw new BadRequestException({ success: false, message: 'Chỉ xoá hẳn được câu hỏi đã ở thùng rác' });
      await this.prisma.faq.delete({ where: { id } });
      await this.audit.log(actor, { action: 'destroy', entity: 'Faq', entityId: id, diff: { question: faq.question } });
      return { success: true, message: 'Đã xoá hẳn câu hỏi' };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Xoá hẳn câu hỏi' });
    }
  }
}
