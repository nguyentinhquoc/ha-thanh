import { Injectable } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import type { TelegramOutbox } from '../../generated/prisma/client.js';
import { PrismaService, type PrismaTx } from '../../common/prisma/prisma.service.js';
import { CustomLoggerService } from '../../common/logger/custom-logger.service.js';
import { TelegramApiError, TelegramApiService } from './telegram-api.service.js';

export const MAX_ATTEMPTS = 6;

export interface OutboxMessage {
  kind: string;
  text: string;
  replyMarkup?: object;
  visitId?: string;
  /** Mặc định gửi tới mọi nhóm trong TELEGRAM_CHAT_IDS */
  chatIds?: string[];
}

/** Thời gian chờ trước lần thử thứ n: 10s, 30s, 1.5ph, 4.5ph, 13.5ph… */
export function backoffMs(attempts: number, retryAfterSec?: number): number {
  if (retryAfterSec) return (retryAfterSec + 1) * 1000;
  return 10000 * Math.pow(3, Math.max(0, attempts - 1));
}

/**
 * Hàng đợi tin Telegram (outbox): tin được ghi DB trước, gửi ngay sau đó,
 * lỗi mạng / Telegram quá tải thì worker gửi lại theo thời gian chờ tăng dần.
 */
@Injectable()
export class OutboxService {
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly api: TelegramApiService,
    private readonly logger: CustomLoggerService,
  ) {}

  get enabled(): boolean {
    return this.api.enabled;
  }

  /** Ghi tin vào hàng đợi (có thể trong transaction). Trả về id các dòng để gửi ngay bằng flush(). */
  async enqueue(message: OutboxMessage, tx?: PrismaTx): Promise<string[]> {
    if (!this.enabled) return [];
    const db = tx ?? this.prisma;
    const chatIds = message.chatIds ?? this.api.chatIds;
    const ids: string[] = [];
    for (const chatId of chatIds) {
      const row = await db.telegramOutbox.create({
        data: {
          kind: message.kind,
          chatId,
          text: message.text,
          replyMarkup: message.replyMarkup,
          visitId: message.visitId,
        },
      });
      ids.push(row.id);
    }
    return ids;
  }

  /**
   * Sửa lại một tin đã gửi (vd cập nhật trạng thái lượt khám).
   * Bản sửa mới luôn mang nội dung đầy đủ nhất → huỷ các bản sửa cũ hơn còn đang chờ của cùng tin đó.
   */
  async enqueueEdit(input: { kind: string; chatId: string; messageId: number; text: string; replyMarkup?: object; visitId?: string }) {
    if (!this.enabled) return [];
    await this.prisma.telegramOutbox.deleteMany({
      where: { method: 'editMessageText', status: 'PENDING', attempts: 0, chatId: input.chatId, targetMessageId: input.messageId },
    });
    const row = await this.prisma.telegramOutbox.create({
      data: {
        kind: input.kind,
        chatId: input.chatId,
        method: 'editMessageText',
        targetMessageId: input.messageId,
        text: input.text,
        replyMarkup: input.replyMarkup,
        visitId: input.visitId,
      },
    });
    return [row.id];
  }

  /** Gửi ngay các tin vừa ghi (không chờ worker), không ném lỗi ra ngoài */
  flush(ids: string[]): void {
    if (!ids.length) return;
    void (async () => {
      for (const id of ids) {
        const row = await this.prisma.telegramOutbox.findUnique({ where: { id } });
        if (row?.status === 'PENDING') await this.deliver(row);
      }
    })().catch((error) => this.logger.warn(`flush Telegram lỗi: ${String(error)}`));
  }

  @Interval('telegram-outbox', 5000)
  async processDue(): Promise<number> {
    if (this.running || !this.enabled) return 0;
    this.running = true;
    try {
      const due = await this.prisma.telegramOutbox.findMany({
        where: { status: 'PENDING', nextAttemptAt: { lte: new Date() } },
        orderBy: { createdAt: 'asc' },
        take: 20,
      });
      for (const row of due) await this.deliver(row);
      return due.length;
    } catch (error) {
      this.logger.warn(`Worker Telegram lỗi: ${String(error)}`);
      return 0;
    } finally {
      this.running = false;
    }
  }

  async retry(id: string) {
    await this.prisma.telegramOutbox.update({
      where: { id },
      data: { status: 'PENDING', attempts: 0, nextAttemptAt: new Date(), lastError: null },
    });
    this.flush([id]);
  }

  async deliver(row: TelegramOutbox): Promise<void> {
    // Giữ chỗ: chỉ 1 tiến trình được gửi dòng này (tránh gửi trùng khi flush và worker chạy cùng lúc)
    const claimed = await this.prisma.telegramOutbox.updateMany({
      where: { id: row.id, status: 'PENDING', attempts: row.attempts },
      data: { attempts: { increment: 1 }, nextAttemptAt: new Date(Date.now() + 60000) },
    });
    if (claimed.count === 0) return;
    const attempts = row.attempts + 1;

    // Bản sửa cũ (vd gửi lại sau lỗi) không được đè lên bản sửa mới hơn của cùng tin
    if (row.method === 'editMessageText') {
      const newer = await this.prisma.telegramOutbox.count({
        where: { method: 'editMessageText', chatId: row.chatId, targetMessageId: row.targetMessageId, createdAt: { gt: row.createdAt } },
      });
      if (newer > 0) {
        await this.prisma.telegramOutbox.update({
          where: { id: row.id },
          data: { status: 'SENT', sentAt: new Date(), lastError: 'Bỏ qua: đã có bản sửa mới hơn' },
        });
        return;
      }
    }

    try {
      const payload: Record<string, unknown> = {
        chat_id: row.chatId,
        text: row.text,
        parse_mode: 'HTML',
        link_preview_options: { is_disabled: true },
      };
      if (row.replyMarkup) payload.reply_markup = row.replyMarkup;
      if (row.method === 'editMessageText') payload.message_id = row.targetMessageId;

      const result = await this.api.call<{ message_id?: number } | true>(row.method, payload);
      const sentMessageId = typeof result === 'object' ? (result.message_id ?? row.targetMessageId) : row.targetMessageId;
      const saved = await this.prisma.telegramOutbox.update({
        where: { id: row.id },
        data: { status: 'SENT', sentAt: new Date(), lastError: null, sentMessageId },
      });
      // Nội dung được cập nhật (đổi trạng thái lượt khám) đúng lúc tin gốc đang gửi → sửa lại tin cho khớp
      if (row.method === 'sendMessage' && sentMessageId && saved.text !== row.text) {
        this.flush(
          await this.enqueueEdit({
            kind: `${row.kind}-edit`,
            chatId: row.chatId,
            messageId: sentMessageId,
            text: saved.text,
            replyMarkup: (saved.replyMarkup as object | null) ?? undefined,
            visitId: row.visitId ?? undefined,
          }),
        );
      }
    } catch (error) {
      const apiError = error instanceof TelegramApiError ? error : new TelegramApiError(String(error), 0);
      // Sửa tin mà nội dung không đổi: coi như đã xong
      if (/message is not modified/i.test(apiError.message)) {
        await this.prisma.telegramOutbox.update({ where: { id: row.id }, data: { status: 'SENT', sentAt: new Date() } });
        return;
      }
      const failed = apiError.permanent || attempts >= MAX_ATTEMPTS;
      await this.prisma.telegramOutbox.update({
        where: { id: row.id },
        data: {
          status: failed ? 'FAILED' : 'PENDING',
          lastError: apiError.message.slice(0, 500),
          nextAttemptAt: new Date(Date.now() + backoffMs(attempts, apiError.retryAfter)),
        },
      });
      this.logger.warn(`Gửi Telegram ${row.kind} lỗi (lần ${attempts}${failed ? ', dừng' : ''}): ${apiError.message}`);
    }
  }
}
