import { Injectable } from '@nestjs/common';
import { Prisma, type PaymentMethod, type VisitSource } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../common/prisma/prisma.service.js';
import { dayjs, vnDateKey, vnDayRange, vnNow, dateOnly } from '../../../common/utils/vn-time.js';
import { CALLBACK_STATUSES, PAYMENT_METHOD, VISIT_SOURCE, VISIT_STATUS, visitTotals } from '../visit-status.js';
import type { DailyReport } from '../telegram/visit-messages.js';

const MAX_RANGE_DAYS = 366;
/** Đánh dấu cột SĐT trong CSV */
const PHONE_CELL = Symbol('phone');

export interface DateRange {
  from: string;
  to: string;
}

/** Danh sách "YYYY-MM-DD" từ from tới to (gồm cả 2 đầu) */
export function dayKeys(from: string, to: string): string[] {
  const keys: string[] = [];
  let cursor = dayjs.utc(from);
  const end = dayjs.utc(to);
  while (!cursor.isAfter(end) && keys.length <= MAX_RANGE_DAYS) {
    keys.push(cursor.format('YYYY-MM-DD'));
    cursor = cursor.add(1, 'day');
  }
  return keys;
}

/** Khoảng mặc định: đầu tháng hiện tại tới hôm nay; đảo lại nếu from > to */
export function normalizeRange(from?: string, to?: string): DateRange {
  const today = vnDateKey();
  let start = from ?? vnNow().startOf('month').format('YYYY-MM-DD');
  let end = to ?? today;
  if (start > end) [start, end] = [end, start];
  if (dayKeys(start, end).length > MAX_RANGE_DAYS) start = dayjs.utc(end).subtract(MAX_RANGE_DAYS - 1, 'day').format('YYYY-MM-DD');
  return { from: start, to: end };
}

/**
 * Ngày Việt Nam của thời điểm thu tiền (lưu UTC). Việt Nam cố định UTC+7, không đổi giờ mùa hè,
 * nên dùng offset '+07:00' – không cần nạp bảng múi giờ vào MySQL.
 */
const localDay = Prisma.sql`DATE_FORMAT(CONVERT_TZ(p.paidAt, '+00:00', '+07:00'), '%Y-%m-%d')`;

@Injectable()
export class ReportService {
  constructor(private readonly prisma: PrismaService) {}

  /** Doanh thu theo ngày (tính theo ngày thu tiền, giờ Việt Nam), đủ mọi ngày kể cả ngày 0 đồng */
  async revenueByDay(range: DateRange) {
    const { gte, lt } = vnDayRange(range.from, range.to);
    const rows = await this.prisma.$queryRaw<Array<{ day: string; total: bigint; count: bigint }>>(Prisma.sql`
      SELECT ${localDay} AS day, CAST(SUM(p.amount) AS SIGNED) AS total, COUNT(*) AS count
      FROM Payment p JOIN Visit v ON v.id = p.visitId
      WHERE p.paidAt >= ${gte} AND p.paidAt < ${lt} AND v.deletedAt IS NULL
      GROUP BY 1 ORDER BY 1`);
    const map = new Map(rows.map((r) => [r.day, Number(r.total)]));
    return dayKeys(range.from, range.to).map((day) => ({ day, total: map.get(day) ?? 0 }));
  }

  async revenueByMethod(range: DateRange) {
    const { gte, lt } = vnDayRange(range.from, range.to);
    const rows = await this.prisma.$queryRaw<Array<{ method: PaymentMethod; total: bigint; count: bigint }>>(Prisma.sql`
      SELECT p.method, CAST(SUM(p.amount) AS SIGNED) AS total, COUNT(*) AS count
      FROM Payment p JOIN Visit v ON v.id = p.visitId
      WHERE p.paidAt >= ${gte} AND p.paidAt < ${lt} AND v.deletedAt IS NULL
      GROUP BY p.method ORDER BY total DESC`);
    return rows.map((r) => ({ method: r.method, label: PAYMENT_METHOD[r.method], total: Number(r.total), count: Number(r.count) }));
  }

  async revenueBySource(range: DateRange) {
    const { gte, lt } = vnDayRange(range.from, range.to);
    const rows = await this.prisma.$queryRaw<Array<{ source: VisitSource; total: bigint }>>(Prisma.sql`
      SELECT v.source, CAST(SUM(p.amount) AS SIGNED) AS total
      FROM Payment p JOIN Visit v ON v.id = p.visitId
      WHERE p.paidAt >= ${gte} AND p.paidAt < ${lt} AND v.deletedAt IS NULL
      GROUP BY v.source ORDER BY total DESC`);
    return rows.map((r) => ({ source: r.source, label: VISIT_SOURCE[r.source], total: Number(r.total) }));
  }

  /** Dịch vụ của các lượt khám hoàn thành trong khoảng */
  async byService(range: DateRange) {
    const { gte, lt } = vnDayRange(range.from, range.to);
    const rows = await this.prisma.$queryRaw<Array<{ name: string; quantity: bigint; total: bigint }>>(Prisma.sql`
      SELECT i.name, CAST(SUM(i.quantity) AS SIGNED) AS quantity, CAST(SUM(i.unitPrice * i.quantity) AS SIGNED) AS total
      FROM VisitItem i JOIN Visit v ON v.id = i.visitId
      WHERE v.status = 'COMPLETED' AND v.completedAt >= ${gte} AND v.completedAt < ${lt} AND v.deletedAt IS NULL
      GROUP BY i.name ORDER BY total DESC`);
    return rows.map((r) => ({ name: r.name, quantity: Number(r.quantity), total: Number(r.total) }));
  }

  /** Lượt đặt / lượt khám tạo trong khoảng, gom theo trang dịch vụ khách chọn */
  async byServicePage(range: DateRange) {
    const { gte, lt } = vnDayRange(range.from, range.to);
    const rows = await this.prisma.$queryRaw<Array<{ name: string | null; total: bigint; web: bigint; completed: bigint }>>(Prisma.sql`
      SELECT s.name, COUNT(*) AS total,
        CAST(SUM(v.source = 'WEB') AS SIGNED) AS web,
        CAST(SUM(v.status = 'COMPLETED') AS SIGNED) AS completed
      FROM Visit v LEFT JOIN ServicePage s ON s.id = v.servicePageId
      WHERE v.createdAt >= ${gte} AND v.createdAt < ${lt} AND v.deletedAt IS NULL
      GROUP BY s.id, s.name ORDER BY total DESC`);
    return rows.map((r) => ({ name: r.name ?? 'Chưa rõ dịch vụ', total: Number(r.total), web: Number(r.web), completed: Number(r.completed) }));
  }

  /** Lượt khám còn nợ (tổng tiền dịch vụ − giảm giá > đã thu), chưa huỷ */
  async debts(limit = 50) {
    const rows = await this.prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT v.id FROM Visit v
      LEFT JOIN (SELECT visitId, SUM(unitPrice * quantity) AS subtotal FROM VisitItem GROUP BY visitId) i ON i.visitId = v.id
      LEFT JOIN (SELECT visitId, SUM(amount) AS paid FROM Payment GROUP BY visitId) p ON p.visitId = v.id
      WHERE v.deletedAt IS NULL AND v.status <> 'CANCELLED'
        AND GREATEST(COALESCE(i.subtotal, 0) - v.discount, 0) > COALESCE(p.paid, 0)
      ORDER BY v.createdAt DESC LIMIT ${limit}`);
    if (!rows.length) return [];
    const visits = await this.prisma.visit.findMany({
      where: { id: { in: rows.map((r) => r.id) } },
      include: { customer: { select: { fullName: true, phone: true } }, items: true, payments: true },
      orderBy: { createdAt: 'desc' },
    });
    return visits.map((v) => ({ ...v, totals: visitTotals(v) }));
  }

  /** Tổng tiền còn nợ của mọi lượt khám chưa huỷ */
  async debtTotal(): Promise<number> {
    const rows = await this.prisma.$queryRaw<Array<{ total: bigint | null }>>(Prisma.sql`
      SELECT CAST(COALESCE(SUM(GREATEST(COALESCE(i.subtotal, 0) - v.discount, 0) - COALESCE(p.paid, 0)), 0) AS SIGNED) AS total
      FROM Visit v
      LEFT JOIN (SELECT visitId, SUM(unitPrice * quantity) AS subtotal FROM VisitItem GROUP BY visitId) i ON i.visitId = v.id
      LEFT JOIN (SELECT visitId, SUM(amount) AS paid FROM Payment GROUP BY visitId) p ON p.visitId = v.id
      WHERE v.deletedAt IS NULL AND v.status <> 'CANCELLED'
        AND GREATEST(COALESCE(i.subtotal, 0) - v.discount, 0) > COALESCE(p.paid, 0)`);
    return Number(rows[0]?.total ?? 0);
  }

  async summary(range: DateRange) {
    const { gte, lt } = vnDayRange(range.from, range.to);
    const [byDay, byMethod, bySource, services, servicePages, debts, debtTotal, completed, newWeb] = await Promise.all([
      this.revenueByDay(range),
      this.revenueByMethod(range),
      this.revenueBySource(range),
      this.byService(range),
      this.byServicePage(range),
      this.debts(),
      this.debtTotal(),
      this.prisma.visit.count({ where: { deletedAt: null, status: 'COMPLETED', completedAt: { gte, lt } } }),
      this.prisma.visit.count({ where: { deletedAt: null, source: 'WEB', createdAt: { gte, lt } } }),
    ]);
    const revenue = byDay.reduce((sum, d) => sum + d.total, 0);
    return {
      range,
      byDay,
      byMethod,
      bySource,
      services,
      servicePages,
      debts,
      totals: {
        revenue,
        completed,
        newWeb,
        average: completed ? Math.round(revenue / completed) : 0,
        debt: debtTotal,
      },
    };
  }

  /** CSV các lượt khám trong khoảng (theo ngày khám), UTF-8 có BOM để Excel đọc đúng tiếng Việt */
  async visitsCsv(range: DateRange): Promise<string> {
    const visits = await this.prisma.visit.findMany({
      where: { deletedAt: null, visitDate: { gte: dateOnly(range.from), lte: dateOnly(range.to) } },
      include: { customer: true, items: true, payments: true },
      orderBy: [{ visitDate: 'asc' }, { createdAt: 'asc' }],
    });
    const cell = (value: unknown) => {
      const text = String(value ?? '');
      const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text; // chặn công thức khi mở bằng Excel
      return /[",\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
    };
    const header = ['Mã', 'Ngày khám', 'Tạo lúc', 'Khách hàng', 'SĐT', 'Nguồn', 'Trạng thái', 'Vấn đề', 'Dịch vụ', 'Tổng tiền', 'Giảm giá', 'Đã thu', 'Còn nợ'];
    const lines = visits.map((v) => {
      const t = visitTotals(v);
      return [
        v.code,
        dayjs.utc(v.visitDate).format('DD/MM/YYYY'),
        vnNow(v.createdAt).format('DD/MM/YYYY HH:mm'),
        v.customer.fullName,
        PHONE_CELL,
        VISIT_SOURCE[v.source],
        VISIT_STATUS[v.status].label,
        v.concern,
        v.items.map((i) => `${i.name} x${i.quantity}`).join('; '),
        t.subtotal,
        v.discount,
        t.paid,
        t.due,
      ]
        .map((value) => (value === PHONE_CELL ? `"=""${v.customer.phone.replace(/\D/g, '')}"""` : cell(value)))
        .join(',');
    });
    return '﻿' + [header.join(','), ...lines].join('\r\n');
  }

  /** Số liệu cho tin báo cáo cuối ngày */
  async daily(dateKey: string): Promise<DailyReport> {
    const today = vnDayRange(dateKey);
    const yesterdayKey = dayjs.utc(dateKey).subtract(1, 'day').format('YYYY-MM-DD');
    const yesterday = vnDayRange(yesterdayKey);
    const base = { deletedAt: null };
    const [webBookings, webBookingsYesterday, walkIns, completed, cancelledLogs, noShowLogs, uncalled, byMethod, revenueYesterday, services] =
      await Promise.all([
        this.prisma.visit.count({ where: { ...base, source: 'WEB', createdAt: today } }),
        this.prisma.visit.count({ where: { ...base, source: 'WEB', createdAt: yesterday } }),
        this.prisma.visit.count({ where: { ...base, source: { not: 'WEB' }, createdAt: today } }),
        this.prisma.visit.count({ where: { ...base, status: 'COMPLETED', completedAt: today } }),
        this.prisma.visitStatusLog.count({ where: { toStatus: 'CANCELLED', createdAt: today, visit: base } }),
        this.prisma.visitStatusLog.count({ where: { toStatus: 'NO_SHOW', createdAt: today, visit: base } }),
        this.prisma.visit.count({ where: { ...base, status: { in: CALLBACK_STATUSES } } }),
        this.revenueByMethod({ from: dateKey, to: dateKey }),
        this.revenueByMethod({ from: yesterdayKey, to: yesterdayKey }),
        this.byService({ from: dateKey, to: dateKey }),
      ]);
    return {
      dateLabel: dayjs.utc(dateKey).format('DD/MM/YYYY'),
      webBookings,
      webBookingsYesterday,
      walkIns,
      completed,
      cancelled: cancelledLogs,
      noShow: noShowLogs,
      uncalled,
      revenue: byMethod.reduce((sum, m) => sum + m.total, 0),
      revenueYesterday: revenueYesterday.reduce((sum, m) => sum + m.total, 0),
      revenueByMethod: byMethod.map((m) => ({ method: m.method, total: m.total })),
      topServices: services.slice(0, 5).map((s) => ({ name: s.name, count: s.quantity })),
    };
  }
}
