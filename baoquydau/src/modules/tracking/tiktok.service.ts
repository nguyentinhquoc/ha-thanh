import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { env } from '../../config/env.js';
import { CustomLoggerService } from '../../common/logger/custom-logger.service.js';

export type TiktokEvent = 'ViewContent' | 'Contact' | 'Lead';

export interface TiktokContext {
  eventId?: string;
  ttclid?: string;
  ttp?: string;
  userAgent?: string;
  ip?: string;
  url?: string;
  /** SĐT dạng 0xxxxxxxxx, được băm SHA-256 (E.164) trước khi gửi */
  phone?: string;
}

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

/**
 * TikTok Events API (chuyển từ sendTiktok_ trong Google Apps Script cũ).
 * Dùng cùng event_id với TikTok Pixel trên trang để TikTok gộp làm 1, không đếm trùng.
 */
@Injectable()
export class TiktokService {
  constructor(private readonly logger: CustomLoggerService) {}

  get enabled(): boolean {
    return Boolean(env.TIKTOK_PIXEL_ID && env.TIKTOK_ACCESS_TOKEN);
  }

  buildPayload(event: TiktokEvent, ctx: TiktokContext) {
    const user: Record<string, string> = {};
    if (ctx.ttclid) user.ttclid = ctx.ttclid.slice(0, 500);
    if (ctx.ttp) user.ttp = ctx.ttp.slice(0, 500);
    if (ctx.userAgent) user.user_agent = ctx.userAgent.slice(0, 500);
    if (ctx.ip) user.ip = ctx.ip;
    if (ctx.phone) user.phone = sha256('+84' + ctx.phone.replace(/^0/, ''));

    const data: Record<string, unknown> = {
      event,
      event_time: Math.floor(Date.now() / 1000),
      user,
      page: { url: ctx.url ?? env.APP_URL },
    };
    if (ctx.eventId) data.event_id = ctx.eventId.slice(0, 100);

    const payload: Record<string, unknown> = { event_source: 'web', event_source_id: env.TIKTOK_PIXEL_ID, data: [data] };
    if (env.TIKTOK_TEST_EVENT_CODE) payload.test_event_code = env.TIKTOK_TEST_EVENT_CODE;
    return payload;
  }

  /** Gửi không chặn luồng chính; lỗi chỉ ghi log */
  send(event: TiktokEvent, ctx: TiktokContext): void {
    if (!this.enabled) return;
    void this.sendNow(event, ctx);
  }

  async sendNow(event: TiktokEvent, ctx: TiktokContext): Promise<string | undefined> {
    if (!this.enabled) return undefined;
    try {
      const response = await fetch('https://business-api.tiktok.com/open_api/v1.3/event/track/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Access-Token': env.TIKTOK_ACCESS_TOKEN! },
        body: JSON.stringify(this.buildPayload(event, ctx)),
        signal: AbortSignal.timeout(10000),
      });
      const body = await response.text();
      const code = (() => {
        try {
          return (JSON.parse(body) as { code?: number }).code;
        } catch {
          return undefined;
        }
      })();
      if (!response.ok || code !== 0) this.logger.warn(`TikTok Events API báo lỗi (${event}): ${body.slice(0, 300)}`);
      return body;
    } catch (error) {
      this.logger.warn(`Không gửi được sự kiện TikTok ${event}: ${String(error)}`);
      return undefined;
    }
  }
}
