import { BadRequestException, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Render, UseGuards } from '@nestjs/common';
import { AdminAuthGuard } from '../../../common/auth/admin-auth.guard.js';
import { Roles } from '../../../common/auth/roles.decorator.js';
import { PrismaService } from '../../../common/prisma/prisma.service.js';
import { env } from '../../../config/env.js';
import { escapeHtml } from '../../../common/utils/sanitize.js';
import { formatVn } from '../../../common/utils/vn-time.js';
import { TelegramApiService } from '../../telegram/telegram-api.service.js';
import { OutboxService } from '../../telegram/outbox.service.js';
import { TiktokService } from '../../tracking/tiktok.service.js';
import { ClinicNotifyService } from '../telegram/clinic-notify.service.js';
import { WebhookGuardService, type WebhookInfo } from '../../telegram/webhook-guard.service.js';

/** Cài đặt & Telegram: trạng thái kết nối, tin lỗi, nút gửi thử */
@Controller()
@UseGuards(AdminAuthGuard)
@Roles('ADMIN')
export class SettingsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly api: TelegramApiService,
    private readonly outbox: OutboxService,
    private readonly tiktok: TiktokService,
    private readonly notify: ClinicNotifyService,
    private readonly webhookGuard: WebhookGuardService,
  ) {}

  @Get('admin/cai-dat')
  @Render('admin/settings.njk')
  async page() {
    const [counts, failed, recent, webhook] = await Promise.all([
      this.prisma.telegramOutbox.groupBy({ by: ['status'], _count: true }),
      this.prisma.telegramOutbox.findMany({ where: { status: 'FAILED' }, orderBy: { createdAt: 'desc' }, take: 20 }),
      this.prisma.telegramOutbox.findMany({ orderBy: { createdAt: 'desc' }, take: 15 }),
      this.api.enabled ? this.webhookGuard.info().catch((e: Error): WebhookInfo => ({ last_error_message: e.message })) : null,
    ]);
    return {
      telegram: {
        enabled: this.api.enabled,
        chatIds: this.api.chatIds,
        reminderCron: env.REMINDER_CRON,
        reportCron: env.REPORT_CRON,
        webhook,
        webhookUrl: this.webhookGuard.expectedUrl,
        webhookOk: webhook?.url === this.webhookGuard.expectedUrl,
        webhookDate: webhook?.last_error_date ? formatVn(new Date(webhook.last_error_date * 1000)) : '',
      },
      tiktok: { enabled: this.tiktok.enabled, pixel: env.TIKTOK_PIXEL_ID, testMode: Boolean(env.TIKTOK_TEST_EVENT_CODE) },
      counts: Object.fromEntries(counts.map((c) => [c.status, c._count])),
      failed,
      recent,
      title: 'Cài đặt & Telegram',
    };
  }

  private ensureEnabled() {
    if (!this.api.enabled) {
      throw new BadRequestException({ success: false, message: 'Chưa cấu hình TELEGRAM_BOT_TOKEN và TELEGRAM_CHAT_IDS trong .env' });
    }
  }

  @Post('api/admin/telegram/test')
  @HttpCode(200)
  async test() {
    this.ensureEnabled();
    const ids = await this.outbox.enqueue({ kind: 'test', text: `✅ <b>Tin thử</b> từ trang quản trị\n${escapeHtml(env.APP_URL)}` });
    this.outbox.flush(ids);
    return { success: true, message: `Đã gửi tin thử tới ${ids.length} nhóm` };
  }

  @Post('api/admin/telegram/reminder')
  @HttpCode(200)
  async reminder() {
    this.ensureEnabled();
    return { success: true, message: `Đã gửi nhắc lịch hẹn tới ${await this.notify.sendReminder()} nhóm` };
  }

  @Post('api/admin/telegram/report')
  @HttpCode(200)
  async report() {
    this.ensureEnabled();
    return { success: true, message: `Đã gửi báo cáo hôm nay tới ${await this.notify.sendReport()} nhóm` };
  }

  /** Đăng ký webhook với Telegram (cần APP_URL là https công khai) */
  @Post('api/admin/telegram/webhook')
  @HttpCode(200)
  async setWebhook() {
    this.ensureEnabled();
    if (!this.webhookGuard.canRegister) {
      throw new BadRequestException({ success: false, message: 'Webhook cần APP_URL là địa chỉ https công khai (chạy trên VPS)' });
    }
    await this.webhookGuard.register();
    return { success: true, message: 'Đã đăng ký webhook Telegram' };
  }

  @Post('api/admin/telegram/outbox/:id/retry')
  @HttpCode(200)
  async retry(@Param('id', ParseUUIDPipe) id: string) {
    this.ensureEnabled();
    await this.outbox.retry(id);
    return { success: true, message: 'Đã đưa tin vào hàng đợi gửi lại' };
  }
}
