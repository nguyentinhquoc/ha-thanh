import { timingSafeEqual } from 'node:crypto';
import { Body, Controller, ForbiddenException, Headers, HttpCode, Post } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { HttpException } from '@nestjs/common';
import { env } from '../../../config/env.js';
import { PrismaService } from '../../../common/prisma/prisma.service.js';
import { CustomLoggerService } from '../../../common/logger/custom-logger.service.js';
import type { Actor } from '../../../common/auth/auth.types.js';
import { TelegramApiService } from '../../telegram/telegram-api.service.js';
import { VisitService } from '../services/visit.service.js';
import { VISIT_STATUS } from '../visit-status.js';
import { ClinicNotifyService } from './clinic-notify.service.js';
import { parseCallbackData } from './visit-messages.js';

interface TelegramUser {
  id: number;
  username?: string;
  first_name?: string;
  last_name?: string;
}

interface TelegramUpdate {
  callback_query?: {
    id: string;
    from: TelegramUser;
    data?: string;
    message?: { message_id: number; chat: { id: number } };
  };
  message?: { text?: string; chat: { id: number }; from?: TelegramUser };
}

function secretMatches(received: string | undefined): boolean {
  const expected = Buffer.from(env.TELEGRAM_WEBHOOK_SECRET);
  const actual = Buffer.from(received ?? '');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/**
 * Webhook Telegram: nhân viên bấm nút trong tin booking để đổi trạng thái lượt khám,
 * hoặc gõ /lichhen, /baocao trong nhóm để xem nhanh.
 */
@Controller('api/telegram')
@SkipThrottle()
export class TelegramWebhookController {
  constructor(
    private readonly api: TelegramApiService,
    private readonly visits: VisitService,
    private readonly notify: ClinicNotifyService,
    private readonly prisma: PrismaService,
    private readonly logger: CustomLoggerService,
  ) {}

  @Post('webhook')
  @HttpCode(200)
  async handle(@Headers('x-telegram-bot-api-secret-token') secret: string | undefined, @Body() update: TelegramUpdate) {
    if (!secretMatches(secret)) throw new ForbiddenException({ success: false, message: 'Sai secret' });
    try {
      if (update.callback_query) await this.onCallback(update.callback_query);
      else if (update.message?.text) await this.onCommand(update.message);
    } catch (error) {
      this.logger.warn(`Xử lý webhook Telegram lỗi: ${String(error)}`);
    }
    return { ok: true };
  }

  private allowedChat(chatId: number | undefined): boolean {
    return chatId !== undefined && this.api.chatIds.includes(String(chatId));
  }

  private async actorFor(from: TelegramUser): Promise<Actor> {
    const user = await this.prisma.user.findFirst({ where: { telegramUserId: String(from.id), isActive: true } });
    if (user) return { userId: user.id, name: user.fullName };
    const name = from.username ? `@${from.username}` : [from.first_name, from.last_name].filter(Boolean).join(' ') || `id ${from.id}`;
    return { name: `Telegram ${name}` };
  }

  private async onCallback(query: NonNullable<TelegramUpdate['callback_query']>) {
    const answer = (text: string, alert = false) =>
      this.api.call('answerCallbackQuery', { callback_query_id: query.id, text, show_alert: alert }).catch(() => undefined);

    if (!this.allowedChat(query.message?.chat.id)) return answer('Nhóm này không được phép thao tác', true);
    const parsed = parseCallbackData(query.data);
    if (!parsed) return answer('Nút không hợp lệ', true);

    try {
      await this.visits.changeStatus(parsed.visitId, parsed.status, await this.actorFor(query.from), { note: 'Bấm trong Telegram' });
      return answer(`Đã cập nhật: ${VISIT_STATUS[parsed.status].label}`);
    } catch (error) {
      const message =
        error instanceof HttpException
          ? String((error.getResponse() as { message?: string }).message ?? error.message)
          : 'Có lỗi, vui lòng thử lại trong trang admin';
      return answer(message, true);
    }
  }

  private async onCommand(message: NonNullable<TelegramUpdate['message']>) {
    if (!this.allowedChat(message.chat.id)) return;
    const command = message.text!.trim().split(/[\s@]/)[0].toLowerCase();
    const chatIds = [String(message.chat.id)];
    if (command === '/lichhen') await this.notify.sendReminder(chatIds);
    if (command === '/baocao') await this.notify.sendReport(chatIds);
  }
}
