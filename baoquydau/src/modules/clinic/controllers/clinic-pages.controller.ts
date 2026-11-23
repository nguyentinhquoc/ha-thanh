import { Controller, Get, Param, ParseUUIDPipe, Query, Render, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { AdminAuthGuard } from '../../../common/auth/admin-auth.guard.js';
import { CurrentUser, Roles } from '../../../common/auth/roles.decorator.js';
import type { AuthUser } from '../../../common/auth/auth.types.js';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js';
import { PrismaService } from '../../../common/prisma/prisma.service.js';
import { dayjs, isValidDateKey, vnDateKey } from '../../../common/utils/vn-time.js';
import { homeFor } from '../../users/services/users.service.js';
import { VisitService } from '../services/visit.service.js';
import { CustomerService } from '../services/customer.service.js';
import { CatalogService } from '../services/catalog.service.js';
import { DashboardService } from '../services/dashboard.service.js';
import { normalizeRange, ReportService } from '../services/report.service.js';
import { rangeQuerySchema, visitListQuerySchema, type RangeQuery, type VisitListQuery } from '../dto/clinic.dto.js';
import { CALLBACK_STATUSES } from '../visit-status.js';
import { ServicePagesService } from '../../services/services/service-pages.service.js';

const WEEKDAYS = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

@Controller('admin')
@UseGuards(AdminAuthGuard)
export class ClinicPagesController {
  constructor(
    private readonly visits: VisitService,
    private readonly customers: CustomerService,
    private readonly catalog: CatalogService,
    private readonly dashboard: DashboardService,
    private readonly reports: ReportService,
    private readonly prisma: PrismaService,
    private readonly servicePages: ServicePagesService,
  ) {}

  @Get()
  async home(@CurrentUser() me: AuthUser, @Res() res: Response) {
    if (me.role === 'EDITOR') return res.redirect(homeFor(me.role));
    const data = await this.dashboard.overview(me.role === 'ADMIN');
    return res.render('admin/dashboard.njk', { ...data, title: 'Tổng quan' });
  }

  @Get('lich-hen')
  @Roles('ADMIN', 'RECEPTIONIST')
  async visitList(@Query() raw: Record<string, unknown>, @Res() res: Response) {
    const todayKey = vnDateKey();
    // Mở trang không kèm bộ lọc nào → mặc định lượt khám hôm nay (xem mọi ngày: ?all=1)
    if (Object.keys(raw).length === 0) {
      return res.redirect(`/admin/lich-hen?dateField=visit&from=${todayKey}&to=${todayKey}`);
    }
    const query: VisitListQuery = new ZodValidationPipe(visitListQuerySchema).transform(raw);
    const [data, services, serviceOptions, uncalledAll] = await Promise.all([
      this.visits.list(query),
      this.catalog.list(true),
      this.servicePages.options(),
      // Đang lọc theo ngày thì vẫn báo số booking chưa gọi ở mọi ngày, tránh bỏ sót khách đặt cho ngày khác
      this.prisma.visit.count({ where: { deletedAt: null, status: { in: CALLBACK_STATUSES } } }),
    ]);
    return res.render('admin/visits/index.njk', {
      ...data,
      services,
      serviceOptions,
      query,
      todayKey,
      uncalledAll,
      isTodayView: query.from === todayKey && query.to === todayKey && !query.status && !query.q && !query.source && !query.service,
      title: 'Lịch hẹn & lượt khám',
    });
  }

  @Get('lich-hen/ngay')
  @Roles('ADMIN', 'RECEPTIONIST')
  @Render('admin/visits/day.njk')
  async dayBoard(@Query('d') d?: string) {
    const dateKey = d && isValidDateKey(d) ? d : vnDateKey();
    const day = dayjs.utc(dateKey);
    const [board, services] = await Promise.all([this.visits.dayBoard(dateKey), this.catalog.list(true)]);
    return {
      ...board,
      services,
      dateKey,
      dateLabel: `${WEEKDAYS[day.day()]}, ${day.format('DD/MM/YYYY')}`,
      prevKey: day.subtract(1, 'day').format('YYYY-MM-DD'),
      nextKey: day.add(1, 'day').format('YYYY-MM-DD'),
      isToday: dateKey === vnDateKey(),
      todayKey: vnDateKey(),
      title: 'Bảng theo ngày',
    };
  }

  @Get('lich-hen/:id')
  @Roles('ADMIN', 'RECEPTIONIST')
  @Render('admin/visits/show.njk')
  async visitDetail(@Param('id', ParseUUIDPipe) id: string) {
    const [data, services, staff] = await Promise.all([
      this.visits.detail(id),
      this.catalog.list(true),
      this.prisma.user.findMany({ where: { isActive: true, role: { in: ['ADMIN', 'RECEPTIONIST'] } }, orderBy: { fullName: 'asc' } }),
    ]);
    return { ...data, services, staff, title: `Lượt khám ${data.visit.code}` };
  }

  @Get('khach-hang')
  @Roles('ADMIN', 'RECEPTIONIST')
  @Render('admin/customers/index.njk')
  async customerList(@Query('page') page?: string, @Query('q') q?: string) {
    const data = await this.customers.list(Math.max(1, parseInt(page ?? '1', 10) || 1), q?.trim() || undefined);
    return { ...data, query: { q: q ?? '' }, title: 'Khách hàng' };
  }

  @Get('khach-hang/:id')
  @Roles('ADMIN', 'RECEPTIONIST')
  @Render('admin/customers/show.njk')
  async customerDetail(@Param('id', ParseUUIDPipe) id: string) {
    const customer = await this.customers.detail(id);
    return { customer, title: customer.fullName };
  }

  @Get('dich-vu')
  @Roles('ADMIN')
  @Render('admin/services/index.njk')
  async services() {
    return { items: await this.catalog.list(), title: 'Bảng giá thu tiền' };
  }

  @Get('bao-cao')
  @Roles('ADMIN')
  @Render('admin/reports/index.njk')
  async report(@Query(new ZodValidationPipe(rangeQuerySchema)) query: RangeQuery) {
    const summary = await this.reports.summary(normalizeRange(query.from, query.to));
    return { ...summary, title: 'Báo cáo doanh thu' };
  }

  @Get('bao-cao/xuat-csv')
  @Roles('ADMIN')
  async exportCsv(@Query(new ZodValidationPipe(rangeQuerySchema)) query: RangeQuery, @Res() res: Response) {
    const range = normalizeRange(query.from, query.to);
    const csv = await this.reports.visitsCsv(range);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="luot-kham-${range.from}_${range.to}.csv"`);
    res.send(csv);
  }
}
