import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { escapeHtml } from '../../common/utils/sanitize.js';
import { SITE } from '../../config/site.js';
import { env } from '../../config/env.js';
import { OutboxService } from '../telegram/outbox.service.js';
import { TiktokService } from './tiktok.service.js';
import { deviceOf, requestIp, sitePath, utmFromUrl, utmLine } from './request-meta.js';
import { findNavService } from '../services/service-nav.store.js';
import { trackContactSchema, trackEventSchema, type TrackContactDto, type TrackEventDto } from './tracking.dto.js';

const CONTACT_GAP_MS = 60 * 1000;

/** Các nút liên hệ thật trên website; tin Telegram chỉ hiện các giá trị này, không lấy link do trình duyệt gửi lên */
const KNOWN_TARGETS: Record<string, string> = {
  [`tel:${SITE.hotline}`]: `Số: ${SITE.hotlineText}`,
  [`tel:${SITE.hotline2}`]: `Số: ${SITE.hotline2Text}`,
  [SITE.zalo]: 'Zalo phòng khám',
  [SITE.messenger]: 'Messenger phòng khám',
};
const DEFAULT_TARGET: Record<TrackContactDto['type'], string> = {
  phone: `Số: ${SITE.hotlineText}`,
  zalo: 'Zalo phòng khám',
  messenger: 'Messenger phòng khám',
};

const CONTACT_TITLES: Record<TrackContactDto['type'], string> = {
  phone: '📞 Khách bấm GỌI',
  zalo: '💬 Khách bấm ZALO',
  messenger: '💬 Khách bấm MESSENGER',
};

/** Sự kiện từ trình duyệt (sendBeacon): chuyển tiếp TikTok Events API và báo Telegram khi bấm Gọi/Zalo */
@Controller('api/track')
export class TrackingController {
  /** IP + loại nút → lần báo gần nhất; mỗi khách tối đa 1 tin / phút / loại nút */
  private readonly lastContact = new Map<string, number>();

  constructor(
    private readonly tiktok: TiktokService,
    private readonly outbox: OutboxService,
  ) {}

  @Post('event')
  @HttpCode(204)
  @Throttle({ default: { limit: 30, ttl: 60000 } })
  event(@Body(new ZodValidationPipe(trackEventSchema)) dto: TrackEventDto, @Req() req: Request) {
    this.tiktok.send(dto.event, {
      eventId: dto.event_id,
      ttclid: dto.ttclid,
      ttp: dto.ttp,
      userAgent: dto.user_agent ?? req.get('user-agent'),
      ip: requestIp(req),
      url: dto.page,
    });
  }

  @Post('contact')
  @HttpCode(204)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  async contact(@Body(new ZodValidationPipe(trackContactSchema)) dto: TrackContactDto, @Req() req: Request) {
    const ip = requestIp(req) ?? 'unknown';
    const userAgent = dto.user_agent ?? req.get('user-agent');
    this.tiktok.send('Contact', { eventId: dto.event_id, ttclid: dto.ttclid, ttp: dto.ttp, userAgent, ip, url: dto.page });

    if (this.sentRecently(`${ip}|${dto.type}`)) return;
    const utm = dto.utm_source || dto.utm_medium || dto.utm_campaign
      ? utmLine(dto.utm_source, dto.utm_medium, dto.utm_campaign)
      : (() => {
          const fromUrl = utmFromUrl(dto.page);
          return utmLine(fromUrl.utmSource, fromUrl.utmMedium, fromUrl.utmCampaign);
        })();
    const target = KNOWN_TARGETS[dto.href ?? ''] ?? DEFAULT_TARGET[dto.type];
    const path = sitePath(dto.page, env.APP_URL);
    // Khách đang xem trang dịch vụ nào thì ghi tên dịch vụ đó
    const service = findNavService(/^\/dich-vu\/([a-z0-9-]+)/.exec(path ?? '')?.[1]);
    const lines = [
      `<b>${CONTACT_TITLES[dto.type]}</b> – ${escapeHtml(service?.name ?? SITE.name)}`,
      escapeHtml(target),
      utm && `Nguồn: ${escapeHtml(utm)}`,
      `Thiết bị: ${deviceOf(userAgent)}`,
      path && `Trang: <code>${escapeHtml(path)}</code>`,
    ].filter(Boolean);
    const ids = await this.outbox.enqueue({ kind: 'contact', text: lines.join('\n') });
    this.outbox.flush(ids);
  }

  private sentRecently(key: string): boolean {
    const now = Date.now();
    const last = this.lastContact.get(key) ?? 0;
    if (now - last < CONTACT_GAP_MS) return true;
    this.lastContact.set(key, now);
    if (this.lastContact.size > 5000) {
      for (const [k, at] of this.lastContact) if (now - at > CONTACT_GAP_MS) this.lastContact.delete(k);
    }
    return false;
  }
}
