import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { env, isProd } from '../../config/env.js';
import { CustomLoggerService } from '../../common/logger/custom-logger.service.js';
import { escapeHtml } from '../../common/utils/sanitize.js';
import { isPublicHttpsUrl } from '../../common/utils/url.js';
import { TelegramApiService } from './telegram-api.service.js';
import { OutboxService } from './outbox.service.js';

export interface WebhookInfo {
  url?: string;
  pending_update_count?: number;
  last_error_message?: string;
  last_error_date?: number;
}

export const WEBHOOK_PATH = '/api/telegram/webhook';

/**
 * Giữ webhook của bot luôn trỏ về server này.
 * Token bot đang dùng chung và đã lộ công khai: ai có token đều gọi được setWebhook để "cướp" nút bấm
 * (và đọc nội dung tin booking). Production: kiểm tra lúc khởi động + 10 phút/lần, sai thì đặt lại và báo nhóm.
 */
@Injectable()
export class WebhookGuardService implements OnApplicationBootstrap {
  constructor(
    private readonly api: TelegramApiService,
    private readonly outbox: OutboxService,
    private readonly logger: CustomLoggerService,
  ) {}

  get expectedUrl(): string {
    return env.APP_URL + WEBHOOK_PATH;
  }

  /** Telegram chỉ nhận webhook https công khai */
  get canRegister(): boolean {
    return this.api.enabled && isPublicHttpsUrl(env.APP_URL);
  }

  info(): Promise<WebhookInfo> {
    return this.api.call<WebhookInfo>('getWebhookInfo', {});
  }

  async register(): Promise<void> {
    await this.api.call('setWebhook', {
      url: this.expectedUrl,
      secret_token: env.TELEGRAM_WEBHOOK_SECRET,
      allowed_updates: ['callback_query', 'message'],
    });
  }

  async onApplicationBootstrap() {
    if (isProd) await this.check();
  }

  @Interval('telegram-webhook-guard', 10 * 60 * 1000)
  async scheduledCheck() {
    if (isProd) await this.check();
  }

  /** Trả về true nếu vừa phải đặt lại webhook */
  async check(): Promise<boolean> {
    if (!this.canRegister) return false;
    try {
      const current = await this.info();
      if (current.url === this.expectedUrl) return false;
      await this.register();
      if (current.url) {
        // Đã từng trỏ về chỗ khác (không phải lần đăng ký đầu tiên) → báo nhóm
        let host = current.url;
        try {
          host = new URL(current.url).host;
        } catch {
          /* giữ nguyên */
        }
        this.logger.warn(`Webhook Telegram bị đổi sang ${host}, đã đặt lại`, 'WebhookGuard');
        const ids = await this.outbox.enqueue({
          kind: 'webhook-alert',
          text:
            `⚠️ <b>Webhook của bot bị đổi</b> sang <code>${escapeHtml(host)}</code> – hệ thống đã tự đặt lại.\n` +
            'Có người đang dùng token bot. Nên thu hồi token (@BotFather → /revoke) và cập nhật lại trên server.',
        });
        this.outbox.flush(ids);
      } else {
        this.logger.log('Đã đăng ký webhook Telegram', 'WebhookGuard');
      }
      return true;
    } catch (error) {
      this.logger.warn(`Kiểm tra webhook Telegram lỗi: ${String(error)}`, 'WebhookGuard');
      return false;
    }
  }
}
