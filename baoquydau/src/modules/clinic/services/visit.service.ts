import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma, Visit, VisitStatus } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../common/prisma/prisma.service.js';
import { CustomLoggerService } from '../../../common/logger/custom-logger.service.js';
import { AuditService } from '../../../common/audit/audit.service.js';
import { handleServiceError } from '../../../common/errors/handle-service-error.js';
import { pageArgs, pageMeta } from '../../../common/utils/paginate.js';
import { dateOnly, parseVnDateTime, vnDateOnly, vnDayRange } from '../../../common/utils/vn-time.js';
import type { Actor } from '../../../common/auth/auth.types.js';
import { SITE } from '../../../config/site.js';
import { TiktokService } from '../../tracking/tiktok.service.js';
import { deviceOf, utmFromUrl } from '../../tracking/request-meta.js';
import { VisitTelegramService } from '../telegram/visit-telegram.service.js';
import { CustomerService } from './customer.service.js';
import { nextVisitCode } from './visit-code.js';
import { canTransition, STATUS_ORDER, VISIT_STATUS, visitTotals } from '../visit-status.js';
import type { AddItemDto, BookingDto, PaymentDto, UpdateVisitDto, VisitListQuery, WalkInDto } from '../dto/clinic.dto.js';

const PAGE_SIZE = 20;

const listInclude = {
  customer: { select: { id: true, fullName: true, phone: true } },
  items: { select: { unitPrice: true, quantity: true, name: true } },
  payments: { select: { amount: true } },
  servicePage: { select: { name: true } },
} satisfies Prisma.VisitInclude;

/**
 * Ngày lượt khám thuộc về: ngày đến > giờ hẹn > ngày muốn khám > ngày tạo.
 * Khách đã đến thì luôn thuộc ngày đến (kể cả khi đến sớm/muộn hơn giờ hẹn).
 */
export function computeVisitDate(v: { scheduledAt?: Date | null; arrivedAt?: Date | null; requestedDate?: Date | null; createdAt?: Date }): Date {
  if (v.arrivedAt) return vnDateOnly(v.arrivedAt);
  if (v.scheduledAt) return vnDateOnly(v.scheduledAt);
  if (v.requestedDate) return v.requestedDate;
  return vnDateOnly(v.createdAt ?? new Date());
}

export interface StatusChangeOptions {
  note?: string | null;
  scheduledAt?: string | null;
}

@Injectable()
export class VisitService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: CustomLoggerService,
    private readonly audit: AuditService,
    private readonly customers: CustomerService,
    private readonly telegram: VisitTelegramService,
    private readonly tiktok: TiktokService,
  ) {}

  // ───────────────────────── Tạo mới ─────────────────────────

  /** Booking từ form website: lưu DB + tin Telegram trong 1 transaction, rồi gửi Lead lên TikTok */
  async createFromWeb(dto: BookingDto, meta: { ip?: string; userAgent?: string }) {
    try {
      const utm = dto.utm_source || dto.utm_medium || dto.utm_campaign
        ? { utmSource: dto.utm_source, utmMedium: dto.utm_medium, utmCampaign: dto.utm_campaign }
        : utmFromUrl(dto.trang ?? undefined);
      const requestedDate = dto.ngay_hen ? dateOnly(dto.ngay_hen) : null;
      const service = dto.dich_vu
        ? await this.prisma.servicePage.findFirst({ where: { slug: dto.dich_vu, deletedAt: null }, select: { id: true, name: true } })
        : null;

      const { visit, outboxIds } = await this.prisma.$transaction(async (tx) => {
        const customer = await this.customers.findOrCreate(tx, { fullName: dto.ho_ten, phone: dto.so_dien_thoai });
        const created = await tx.visit.create({
          data: {
            code: await nextVisitCode(tx),
            customerId: customer.id,
            site: SITE.siteKey,
            source: 'WEB',
            status: 'NEW',
            servicePageId: service?.id ?? null,
            concern: dto.van_de ?? service?.name ?? null,
            requestedDate,
            visitDate: computeVisitDate({ requestedDate }),
            customerNote: dto.ghi_chu,
            utmSource: utm.utmSource ?? null,
            utmMedium: utm.utmMedium ?? null,
            utmCampaign: utm.utmCampaign ?? null,
            landingUrl: dto.trang,
            ttclid: dto.ttclid,
            device: deviceOf(dto.user_agent ?? meta.userAgent),
          },
        });
        await tx.visitStatusLog.create({ data: { visitId: created.id, toStatus: 'NEW', actor: 'Website' } });
        return { visit: created, outboxIds: await this.telegram.enqueueNew(tx, created.id) };
      });

      this.telegram.flush(outboxIds);
      this.tiktok.send('Lead', {
        eventId: dto.event_id ?? undefined,
        ttclid: dto.ttclid ?? undefined,
        ttp: dto.ttp ?? undefined,
        userAgent: dto.user_agent ?? meta.userAgent,
        ip: meta.ip,
        url: dto.trang ?? undefined,
        phone: dto.so_dien_thoai,
      });
      this.logger.logBusiness('booking', 'Visit', visit.id, visit.code);
      return { success: true, data: { code: visit.code } };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Lưu đặt lịch từ website' });
    }
  }

  /** Lễ tân thêm khách vãng lai / khách gọi điện đặt hẹn */
  async createWalkIn(dto: WalkInDto, actor: Actor) {
    try {
      const now = new Date();
      const scheduledAt = dto.scheduledAt ? parseVnDateTime(dto.scheduledAt) : null;
      const arrived = dto.status !== 'SCHEDULED';
      const services = dto.items.length
        ? await this.prisma.service.findMany({ where: { id: { in: dto.items.map((i) => i.serviceId) } } })
        : [];

      const visit = await this.prisma.$transaction(async (tx) => {
        const customer = await this.customers.findOrCreate(tx, {
          fullName: dto.fullName,
          phone: dto.phone,
          birthYear: dto.birthYear,
          address: dto.address,
        });
        const created = await tx.visit.create({
          data: {
            code: await nextVisitCode(tx),
            customerId: customer.id,
            site: SITE.siteKey,
            source: dto.source,
            status: dto.status,
            concern: dto.concern,
            servicePageId: dto.servicePageId ?? null,
            scheduledAt,
            arrivedAt: arrived ? now : null,
            completedAt: dto.status === 'COMPLETED' ? now : null,
            visitDate: computeVisitDate({ scheduledAt, arrivedAt: arrived ? now : null }),
            discount: dto.discount,
            internalNote: dto.internalNote,
            createdById: actor.userId,
            items: {
              create: dto.items
                .map((item) => {
                  const service = services.find((s) => s.id === item.serviceId);
                  return service && { serviceId: service.id, name: service.name, unitPrice: service.price, quantity: item.quantity };
                })
                .filter((item): item is NonNullable<typeof item> => Boolean(item)),
            },
          },
        });
        await tx.visitStatusLog.create({
          data: { visitId: created.id, toStatus: dto.status, actor: actor.name, userId: actor.userId, note: 'Lễ tân tạo lượt khám' },
        });
        if (dto.paymentAmount > 0) {
          await tx.payment.create({
            data: { visitId: created.id, amount: dto.paymentAmount, method: dto.paymentMethod, receivedById: actor.userId },
          });
        }
        return created;
      });

      await this.audit.log(actor, { action: 'create', entity: 'Visit', entityId: visit.id, diff: { code: visit.code, source: dto.source, status: dto.status } });
      return { success: true, data: { id: visit.id, code: visit.code } };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Thêm khách vãng lai' });
    }
  }

  // ───────────────────────── Danh sách / xem ─────────────────────────

  private listWhere(query: VisitListQuery, withStatus = true): Prisma.VisitWhereInput {
    const where: Prisma.VisitWhereInput = { deletedAt: null };
    if (withStatus && query.status) where.status = query.status;
    if (query.source) where.source = query.source;
    if (query.service) where.servicePageId = query.service;
    if (query.q) {
      const digits = query.q.replace(/\D/g, '').replace(/^84/, '0');
      where.OR = [
        { code: { contains: query.q } },
        { customer: { fullName: { contains: query.q } } },
        ...(digits.length >= 3 ? [{ customer: { phone: { contains: digits } } }] : []),
      ];
    }
    if (query.from || query.to) {
      const from = query.from ?? query.to!;
      const to = query.to ?? query.from!;
      if (query.dateField === 'created') where.createdAt = vnDayRange(from, to);
      else where.visitDate = { gte: dateOnly(from), lte: dateOnly(to) };
    }
    return where;
  }

  async list(query: VisitListQuery) {
    const where = this.listWhere(query);
    const [items, total, grouped] = await Promise.all([
      this.prisma.visit.findMany({
        where,
        include: listInclude,
        orderBy: [{ createdAt: 'desc' }],
        ...pageArgs(query.page, PAGE_SIZE),
      }),
      this.prisma.visit.count({ where }),
      this.prisma.visit.groupBy({ by: ['status'], where: this.listWhere(query, false), _count: true }),
    ]);
    const counts = Object.fromEntries(STATUS_ORDER.map((s) => [s, grouped.find((g) => g.status === s)?._count ?? 0]));
    return {
      items: items.map((visit) => ({ ...visit, totals: visitTotals(visit) })),
      meta: pageMeta(query.page, PAGE_SIZE, total),
      counts: { ...counts, all: grouped.reduce((sum, g) => sum + g._count, 0) } as Record<VisitStatus | 'all', number>,
    };
  }

  /** Bảng theo ngày: các lượt khám của 1 ngày, gom theo trạng thái */
  async dayBoard(dateKey: string) {
    const visits = await this.prisma.visit.findMany({
      where: { deletedAt: null, visitDate: dateOnly(dateKey) },
      include: listInclude,
      orderBy: [{ scheduledAt: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
    });
    const columns = STATUS_ORDER.map((status) => ({
      status,
      meta: VISIT_STATUS[status],
      visits: visits.filter((v) => v.status === status).map((v) => ({ ...v, totals: visitTotals(v) })),
    }));
    const revenue = await this.prisma.payment.aggregate({
      _sum: { amount: true },
      where: { paidAt: vnDayRange(dateKey), visit: { deletedAt: null } },
    });
    return { columns, total: visits.length, revenue: revenue._sum.amount ?? 0 };
  }

  async detail(id: string) {
    const visit = await this.prisma.visit.findFirst({
      where: { id, deletedAt: null },
      include: {
        customer: true,
        items: { orderBy: { createdAt: 'asc' } },
        payments: { orderBy: { paidAt: 'asc' }, include: { receivedBy: { select: { fullName: true } } } },
        statusLogs: { orderBy: { createdAt: 'desc' } },
        assignedUser: { select: { id: true, fullName: true } },
        createdBy: { select: { fullName: true } },
      },
    });
    if (!visit) throw new NotFoundException({ success: false, message: 'Không tìm thấy lượt khám' });
    const history = await this.prisma.visit.findMany({
      where: { customerId: visit.customerId, id: { not: id }, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: { items: { select: { unitPrice: true, quantity: true } }, payments: { select: { amount: true } } },
    });
    return {
      visit: { ...visit, totals: visitTotals(visit) },
      history: history.map((h) => ({ ...h, totals: visitTotals(h) })),
    };
  }

  private async findOpen(id: string): Promise<Visit> {
    const visit = await this.prisma.visit.findFirst({ where: { id, deletedAt: null } });
    if (!visit) throw new NotFoundException({ success: false, message: 'Không tìm thấy lượt khám' });
    return visit;
  }

  // ───────────────────────── Cập nhật ─────────────────────────

  /**
   * Đổi trạng thái – dùng chung cho admin và nút bấm Telegram.
   * Kiểm tra bảng chuyển trạng thái hợp lệ, tự ghi giờ đến / giờ xong, ghi lịch sử, sửa lại tin Telegram.
   */
  async changeStatus(id: string, to: VisitStatus, actor: Actor, options: StatusChangeOptions = {}) {
    try {
      const visit = await this.findOpen(id);
      if (visit.status === to) {
        throw new BadRequestException({ success: false, message: `Lượt khám đã ở trạng thái "${VISIT_STATUS[to].label}"` });
      }
      if (!canTransition(visit.status, to)) {
        throw new BadRequestException({
          success: false,
          message: `Không thể chuyển từ "${VISIT_STATUS[visit.status].label}" sang "${VISIT_STATUS[to].label}"`,
        });
      }
      const now = new Date();
      const data: Prisma.VisitUpdateManyMutationInput = { status: to };
      let scheduledAt = visit.scheduledAt;
      let arrivedAt = visit.arrivedAt;
      if (to === 'SCHEDULED' && options.scheduledAt) scheduledAt = data.scheduledAt = parseVnDateTime(options.scheduledAt);
      if ((to === 'ARRIVED' || to === 'IN_PROGRESS' || to === 'COMPLETED') && !arrivedAt) arrivedAt = data.arrivedAt = now;
      // Khách đã đến thì lượt khám thuộc về ngày đến (không phải ngày hẹn cũ)
      data.visitDate = computeVisitDate({ scheduledAt, arrivedAt, requestedDate: visit.requestedDate, createdAt: visit.createdAt });
      if (to === 'COMPLETED') data.completedAt = now;
      if (visit.status === 'COMPLETED') data.completedAt = null;

      const updated = await this.prisma.$transaction(async (tx) => {
        // Chỉ cập nhật nếu trạng thái vẫn là trạng thái vừa kiểm tra: 2 người bấm cùng lúc thì người sau nhận lỗi 409
        const { count } = await tx.visit.updateMany({ where: { id, status: visit.status, deletedAt: null }, data });
        if (count === 0) {
          throw new ConflictException({ success: false, message: 'Lượt khám vừa được người khác cập nhật, vui lòng tải lại trang' });
        }
        await tx.visitStatusLog.create({
          data: { visitId: id, fromStatus: visit.status, toStatus: to, actor: actor.name, userId: actor.userId, note: options.note },
        });
        return tx.visit.findUniqueOrThrow({ where: { id } });
      });
      await this.audit.log(actor, { action: 'status', entity: 'Visit', entityId: id, diff: { from: visit.status, to } });
      void this.telegram.refresh(id);
      return { success: true, data: updated };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Đổi trạng thái lượt khám' });
    }
  }

  async update(id: string, dto: UpdateVisitDto, actor: Actor) {
    try {
      const visit = await this.findOpen(id);
      const scheduledAt = dto.scheduledAt ? parseVnDateTime(dto.scheduledAt) : null;
      const requestedDate = dto.requestedDate ? dateOnly(dto.requestedDate) : null;
      const updated = await this.prisma.visit.update({
        where: { id },
        data: {
          concern: dto.concern,
          customerNote: dto.customerNote,
          internalNote: dto.internalNote,
          discount: dto.discount,
          source: dto.source,
          assignedUserId: dto.assignedUserId,
          requestedDate,
          scheduledAt,
          visitDate: computeVisitDate({ scheduledAt, arrivedAt: visit.arrivedAt, requestedDate, createdAt: visit.createdAt }),
        },
      });
      await this.audit.log(actor, { action: 'update', entity: 'Visit', entityId: id, diff: { ...dto, internalNote: undefined } });
      if ((visit.scheduledAt?.getTime() ?? 0) !== (scheduledAt?.getTime() ?? 0)) void this.telegram.refresh(id);
      return { success: true, data: updated };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Cập nhật lượt khám' });
    }
  }

  async addItem(id: string, dto: AddItemDto, actor: Actor) {
    try {
      await this.findOpen(id);
      let name = dto.name;
      let unitPrice = dto.unitPrice;
      if (dto.serviceId) {
        const service = await this.prisma.service.findUnique({ where: { id: dto.serviceId } });
        if (!service) throw new BadRequestException({ success: false, message: 'Dịch vụ không tồn tại' });
        name = name || service.name;
        unitPrice = unitPrice ?? service.price;
      }
      const item = await this.prisma.visitItem.create({
        data: { visitId: id, serviceId: dto.serviceId, name: name!, unitPrice: unitPrice!, quantity: dto.quantity },
      });
      await this.audit.log(actor, { action: 'add-item', entity: 'Visit', entityId: id, diff: { name, unitPrice, quantity: dto.quantity } });
      return { success: true, data: item };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Thêm dịch vụ vào lượt khám' });
    }
  }

  async removeItem(id: string, itemId: string, actor: Actor) {
    try {
      const item = await this.prisma.visitItem.findFirst({ where: { id: itemId, visitId: id } });
      if (!item) throw new NotFoundException({ success: false, message: 'Không tìm thấy dịch vụ' });
      await this.prisma.visitItem.delete({ where: { id: itemId } });
      await this.audit.log(actor, { action: 'remove-item', entity: 'Visit', entityId: id, diff: { name: item.name } });
      return { success: true };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Xoá dịch vụ khỏi lượt khám' });
    }
  }

  async addPayment(id: string, dto: PaymentDto, actor: Actor) {
    try {
      const visit = await this.findOpen(id);
      if (visit.status === 'CANCELLED') {
        throw new BadRequestException({ success: false, message: 'Lượt khám đã huỷ, không thể thu tiền' });
      }
      const payment = await this.prisma.payment.create({
        data: {
          visitId: id,
          amount: dto.amount,
          method: dto.method,
          paidAt: dto.paidAt ? parseVnDateTime(dto.paidAt) : new Date(),
          note: dto.note,
          receivedById: actor.userId,
        },
      });
      await this.audit.log(actor, { action: 'payment', entity: 'Visit', entityId: id, diff: { amount: dto.amount, method: dto.method } });
      return { success: true, data: payment };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Thu tiền' });
    }
  }

  async removePayment(paymentId: string, actor: Actor) {
    try {
      const payment = await this.prisma.payment.delete({ where: { id: paymentId } });
      await this.audit.log(actor, {
        action: 'delete-payment',
        entity: 'Visit',
        entityId: payment.visitId,
        diff: { amount: payment.amount, method: payment.method },
      });
      return { success: true };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Xoá phiếu thu' });
    }
  }

  async remove(id: string, actor: Actor) {
    try {
      const visit = await this.findOpen(id);
      await this.prisma.visit.update({ where: { id }, data: { deletedAt: new Date() } });
      await this.audit.log(actor, { action: 'delete', entity: 'Visit', entityId: id, diff: { code: visit.code } });
      return { success: true };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Xoá lượt khám' });
    }
  }
}
