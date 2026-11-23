import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService, type PrismaTx } from '../../../common/prisma/prisma.service.js';
import { CustomLoggerService } from '../../../common/logger/custom-logger.service.js';
import { OutboxService } from '../../telegram/outbox.service.js';
import { bookingKeyboard, bookingText } from './visit-messages.js';

export const BOOKING_KIND = 'booking';

const messageInclude = {
  customer: { select: { fullName: true, phone: true } },
  servicePage: { select: { name: true } },
  statusLogs: { orderBy: { createdAt: 'asc' }, select: { fromStatus: true, toStatus: true, actor: true, createdAt: true } },
} satisfies Prisma.VisitInclude;

/** Tin Telegram gắn với 1 lượt khám: gửi khi có booking mới, sửa lại tin mỗi lần đổi trạng thái */
@Injectable()
export class VisitTelegramService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
    private readonly logger: CustomLoggerService,
  ) {}

  private async previousVisits(db: PrismaTx | PrismaService, customerId: string, visitId: string) {
    return db.visit.count({ where: { customerId, id: { not: visitId }, deletedAt: null } });
  }

  /** Ghi tin booking mới vào hàng đợi (trong cùng transaction tạo lượt khám) */
  async enqueueNew(tx: PrismaTx, visitId: string): Promise<string[]> {
    const visit = await tx.visit.findUniqueOrThrow({ where: { id: visitId }, include: messageInclude });
    const previous = await this.previousVisits(tx, visit.customerId, visit.id);
    return this.outbox.enqueue(
      { kind: BOOKING_KIND, text: bookingText(visit, previous), replyMarkup: bookingKeyboard(visit), visitId: visit.id },
      tx,
    );
  }

  /** Gửi ngay các tin vừa ghi (sau khi transaction đã commit) */
  flush(ids: string[]) {
    this.outbox.flush(ids);
  }

  /** Cập nhật lại mọi tin booking của lượt khám theo trạng thái mới nhất */
  async refresh(visitId: string): Promise<void> {
    if (!this.outbox.enabled) return;
    try {
      const rows = await this.prisma.telegramOutbox.findMany({
        where: { visitId, kind: BOOKING_KIND, method: 'sendMessage', status: { in: ['PENDING', 'SENT'] } },
      });
      if (!rows.length) return;
      const visit = await this.prisma.visit.findUniqueOrThrow({ where: { id: visitId }, include: messageInclude });
      const text = bookingText(visit, await this.previousVisits(this.prisma, visit.customerId, visit.id));
      const replyMarkup = bookingKeyboard(visit);
      const ids: string[] = [];
      for (const row of rows) {
        if (row.status === 'PENDING') {
          // Tin gốc chưa gửi được: sửa luôn nội dung sẽ gửi
          await this.prisma.telegramOutbox.update({ where: { id: row.id }, data: { text, replyMarkup } });
        } else if (row.sentMessageId) {
          ids.push(
            ...(await this.outbox.enqueueEdit({
              kind: 'booking-edit',
              chatId: row.chatId,
              messageId: row.sentMessageId,
              text,
              replyMarkup,
              visitId,
            })),
          );
        }
      }
      this.outbox.flush(ids);
    } catch (error) {
      this.logger.warn(`Không cập nhật được tin Telegram của lượt khám ${visitId}: ${String(error)}`);
    }
  }
}
