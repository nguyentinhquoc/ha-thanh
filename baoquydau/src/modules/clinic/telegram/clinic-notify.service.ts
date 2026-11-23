import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { CronJob } from 'cron';
import { PrismaService } from '../../../common/prisma/prisma.service.js';
import { CustomLoggerService } from '../../../common/logger/custom-logger.service.js';
import { dateOnly, dayjs, vnDateKey } from '../../../common/utils/vn-time.js';
import { env, TIMEZONE } from '../../../config/env.js';
import { OutboxService } from '../../telegram/outbox.service.js';
import { ReportService } from '../services/report.service.js';
import { CALLBACK_STATUSES } from '../visit-status.js';
import { reminderText, reportText } from './visit-messages.js';

const WEEKDAYS = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

/** Tin định kỳ: nhắc lịch hẹn buổi sáng, báo cáo cuối ngày (giờ chạy lấy từ REMINDER_CRON / REPORT_CRON) */
@Injectable()
export class ClinicNotifyService implements OnModuleInit, OnModuleDestroy {
  private jobs: CronJob[] = [];

  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
    private readonly reports: ReportService,
    private readonly logger: CustomLoggerService,
  ) {}

  onModuleInit() {
    // Chỉ server thật mới tự gửi nhắc lịch / báo cáo; máy dev dùng chung bot thì bấm "Gửi thử" trong trang Cài đặt
    if (env.NODE_ENV !== 'production') {
      this.logger.log('Bỏ qua lịch nhắc / báo cáo Telegram (chỉ chạy khi NODE_ENV=production)', 'ClinicNotify');
      return;
    }
    const schedule = (expression: string, name: string, task: () => Promise<unknown>) => {
      try {
        this.jobs.push(
          CronJob.from({
            cronTime: expression,
            timeZone: TIMEZONE,
            start: true,
            onTick: () => void task().catch((error) => this.logger.warn(`${name} lỗi: ${String(error)}`)),
          }),
        );
      } catch (error) {
        this.logger.error(`Lịch "${expression}" của ${name} không hợp lệ: ${String(error)}`);
      }
    };
    schedule(env.REMINDER_CRON, 'Nhắc lịch hẹn', () => this.sendReminder());
    schedule(env.REPORT_CRON, 'Báo cáo cuối ngày', () => this.sendReport());
  }

  onModuleDestroy() {
    this.jobs.forEach((job) => job.stop());
  }

  async reminderMessage(dateKey = vnDateKey()): Promise<string> {
    const base = { deletedAt: null, visitDate: dateOnly(dateKey) };
    const include = { customer: { select: { fullName: true, phone: true } } };
    const [scheduled, pendingToday, uncalled] = await Promise.all([
      this.prisma.visit.findMany({
        where: { ...base, status: 'SCHEDULED' },
        include,
        orderBy: [{ scheduledAt: { sort: 'asc', nulls: 'last' } }],
      }),
      this.prisma.visit.findMany({ where: { ...base, status: { in: ['NEW', 'NO_ANSWER', 'CONTACTED'] } }, include, orderBy: { createdAt: 'asc' } }),
      this.prisma.visit.count({ where: { deletedAt: null, status: { in: CALLBACK_STATUSES } } }),
    ]);
    const day = dayjs.utc(dateKey);
    return reminderText({ dateLabel: `${WEEKDAYS[day.day()]}, ${day.format('DD/MM/YYYY')}`, scheduled, pendingToday, uncalled });
  }

  async sendReminder(chatIds?: string[]) {
    const ids = await this.outbox.enqueue({ kind: 'reminder', text: await this.reminderMessage(), chatIds });
    this.outbox.flush(ids);
    return ids.length;
  }

  async sendReport(chatIds?: string[]) {
    const ids = await this.outbox.enqueue({ kind: 'report', text: reportText(await this.reports.daily(vnDateKey())), chatIds });
    this.outbox.flush(ids);
    return ids.length;
  }
}
