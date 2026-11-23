import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CustomLoggerService } from '../logger/custom-logger.service.js';
import type { Actor } from '../auth/auth.types.js';

export interface AuditEntry {
  action: string;
  entity: string;
  entityId?: string;
  diff?: Record<string, unknown>;
}

@Injectable()
export class AuditService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: CustomLoggerService,
  ) {}

  /** Ghi nhật ký; lỗi ghi log không được làm hỏng thao tác chính */
  async log(actor: Actor, entry: AuditEntry): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          userId: actor.userId,
          actor: actor.name,
          ip: actor.ip,
          action: entry.action,
          entity: entry.entity,
          entityId: entry.entityId,
          diff: entry.diff as object | undefined,
        },
      });
    } catch (error) {
      this.logger.warn(`Không ghi được nhật ký ${entry.action} ${entry.entity}: ${String(error)}`);
    }
  }
}
