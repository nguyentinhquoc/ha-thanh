import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/prisma/prisma.service.js';
import { dateOnly, dayjs, vnDateKey, vnDayRange, vnNow } from '../../../common/utils/vn-time.js';
import { CALLBACK_STATUSES, VISIT_SOURCE } from '../visit-status.js';
import { ReportService } from './report.service.js';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reports: ReportService,
  ) {}

  async overview(includeRevenue: boolean) {
    const todayKey = vnDateKey();
    const today = vnDayRange(todayKey);
    const todayDate = dateOnly(todayKey);
    const from30 = dayjs.utc(todayKey).subtract(29, 'day').format('YYYY-MM-DD');
    const since30 = vnDayRange(from30, todayKey);
    const base = { deletedAt: null };

    const [newWeb, walkIns, scheduledToday, inClinic, completedToday, uncalled, callbacks, schedule, sources, web30, webCompleted30] =
      await Promise.all([
        this.prisma.visit.count({ where: { ...base, source: 'WEB', createdAt: today } }),
        this.prisma.visit.count({ where: { ...base, source: { not: 'WEB' }, createdAt: today } }),
        this.prisma.visit.count({ where: { ...base, visitDate: todayDate, status: 'SCHEDULED' } }),
        this.prisma.visit.count({ where: { ...base, visitDate: todayDate, status: { in: ['ARRIVED', 'IN_PROGRESS'] } } }),
        this.prisma.visit.count({ where: { ...base, status: 'COMPLETED', completedAt: today } }),
        this.prisma.visit.count({ where: { ...base, status: { in: CALLBACK_STATUSES } } }),
        this.prisma.visit.findMany({
          where: { ...base, status: { in: CALLBACK_STATUSES } },
          include: { customer: { select: { fullName: true, phone: true } } },
          orderBy: { createdAt: 'asc' },
          take: 8,
        }),
        this.prisma.visit.findMany({
          where: { ...base, visitDate: todayDate, status: { in: ['SCHEDULED', 'ARRIVED', 'IN_PROGRESS', 'COMPLETED'] } },
          include: { customer: { select: { fullName: true, phone: true } } },
          orderBy: [{ scheduledAt: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
          take: 12,
        }),
        this.prisma.visit.groupBy({ by: ['source'], where: { ...base, createdAt: since30 }, _count: true }),
        this.prisma.visit.count({ where: { ...base, source: 'WEB', createdAt: since30 } }),
        this.prisma.visit.count({ where: { ...base, source: 'WEB', createdAt: since30, status: 'COMPLETED' } }),
      ]);

    let revenue: { today: number; month: number; series: Array<{ day: string; total: number }> } | null = null;
    if (includeRevenue) {
      const monthStart = vnNow().startOf('month').format('YYYY-MM-DD');
      const [series, month] = await Promise.all([
        this.reports.revenueByDay({ from: from30, to: todayKey }),
        this.reports.revenueByDay({ from: monthStart, to: todayKey }),
      ]);
      revenue = {
        today: series[series.length - 1]?.total ?? 0,
        month: month.reduce((sum, d) => sum + d.total, 0),
        series,
      };
    }

    return {
      todayKey,
      stats: { newWeb, walkIns, scheduledToday, inClinic, completedToday, uncalled },
      callbacks,
      schedule,
      sources: sources
        .map((s) => ({ source: s.source, label: VISIT_SOURCE[s.source], count: s._count }))
        .sort((a, b) => b.count - a.count),
      conversion: { web: web30, completed: webCompleted30, rate: web30 ? Math.round((webCompleted30 / web30) * 100) : 0 },
      revenue,
    };
  }
}
