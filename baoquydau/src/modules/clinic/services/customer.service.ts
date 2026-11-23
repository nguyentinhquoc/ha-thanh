import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { v7 as uuidv7 } from 'uuid';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService, type PrismaTx } from '../../../common/prisma/prisma.service.js';
import { CustomLoggerService } from '../../../common/logger/custom-logger.service.js';
import { AuditService } from '../../../common/audit/audit.service.js';
import { handleServiceError } from '../../../common/errors/handle-service-error.js';
import { pageArgs, pageMeta } from '../../../common/utils/paginate.js';
import { normalizePhone } from '../../../common/utils/phone.js';
import type { Actor } from '../../../common/auth/auth.types.js';
import { visitTotals } from '../visit-status.js';
import type { UpdateCustomerDto } from '../dto/clinic.dto.js';

const PAGE_SIZE = 20;

@Injectable()
export class CustomerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: CustomLoggerService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Tìm khách theo SĐT (đã chuẩn hoá), chưa có thì tạo. Khách cũ đặt lại thì nhận ra ngay.
   * Thông tin mới chỉ bổ sung chỗ còn trống, không ghi đè dữ liệu lễ tân đã sửa.
   * Dùng INSERT … ON DUPLICATE KEY UPDATE (nguyên tử): 2 booking cùng 1 SĐT mới đến cùng lúc không bị lỗi trùng;
   * đọc lại bằng FOR UPDATE để thấy dòng mới nhất (đọc thường trong transaction MySQL có thể dùng snapshot cũ).
   */
  async findOrCreate(
    tx: PrismaTx,
    input: { fullName: string; phone: string; birthYear?: number | null; address?: string | null },
  ): Promise<{ id: string }> {
    await tx.$executeRaw`
      INSERT INTO Customer (id, fullName, phone, birthYear, address, createdAt, updatedAt)
      VALUES (${uuidv7()}, ${input.fullName}, ${input.phone}, ${input.birthYear ?? null}, ${input.address ?? null}, NOW(3), NOW(3))
      ON DUPLICATE KEY UPDATE
        birthYear = COALESCE(birthYear, VALUES(birthYear)),
        address = COALESCE(address, VALUES(address))`;
    const rows = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM Customer WHERE phone = ${input.phone} FOR UPDATE`;
    return rows[0];
  }

  async list(page: number, q?: string) {
    const where: Prisma.CustomerWhereInput = {};
    if (q) {
      const phone = q.replace(/\D/g, '');
      where.OR = [
        { fullName: { contains: q } },
        ...(phone.length >= 3 ? [{ phone: { contains: phone.replace(/^84/, '0') } }] : []),
      ];
    }
    const [items, total] = await Promise.all([
      this.prisma.customer.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        include: {
          _count: { select: { visits: { where: { deletedAt: null } } } },
          visits: { where: { deletedAt: null }, orderBy: { createdAt: 'desc' }, take: 1, select: { createdAt: true, status: true, code: true } },
        },
        ...pageArgs(page, PAGE_SIZE),
      }),
      this.prisma.customer.count({ where }),
    ]);
    const spent = await this.spentByCustomer(items.map((c) => c.id));
    return {
      items: items.map((c) => ({ ...c, lastVisit: c.visits[0] ?? null, totalPaid: spent.get(c.id) ?? 0 })),
      meta: pageMeta(page, PAGE_SIZE, total),
    };
  }

  private async spentByCustomer(ids: string[]): Promise<Map<string, number>> {
    if (!ids.length) return new Map();
    const rows = await this.prisma.$queryRaw<Array<{ customerId: string; total: bigint }>>(Prisma.sql`
      SELECT v.customerId, CAST(COALESCE(SUM(p.amount), 0) AS SIGNED) AS total
      FROM Payment p JOIN Visit v ON v.id = p.visitId
      WHERE v.deletedAt IS NULL AND v.customerId IN (${Prisma.join(ids)})
      GROUP BY v.customerId`);
    return new Map(rows.map((row) => [row.customerId, Number(row.total)]));
  }

  async detail(id: string) {
    const customer = await this.prisma.customer.findUniqueOrThrow({
      where: { id },
      include: {
        visits: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
          include: { items: true, payments: true },
        },
      },
    });
    const visits = customer.visits.map((visit) => ({ ...visit, totals: visitTotals(visit) }));
    const summary = visits.reduce(
      (acc, v) => ({ total: acc.total + v.totals.total, paid: acc.paid + v.totals.paid, due: acc.due + v.totals.due }),
      { total: 0, paid: 0, due: 0 },
    );
    return { ...customer, visits, summary };
  }

  /** Ô SĐT trong form khách vãng lai: gõ xong tự điền nếu là khách cũ */
  async lookup(rawPhone: string) {
    const phone = normalizePhone(rawPhone);
    if (!phone) return { success: true, data: null };
    const customer = await this.prisma.customer.findUnique({
      where: { phone },
      include: {
        _count: { select: { visits: { where: { deletedAt: null } } } },
        visits: { where: { deletedAt: null }, orderBy: { createdAt: 'desc' }, take: 1, select: { createdAt: true, code: true, status: true } },
      },
    });
    return {
      success: true,
      data: customer && {
        id: customer.id,
        fullName: customer.fullName,
        phone: customer.phone,
        birthYear: customer.birthYear,
        address: customer.address,
        visitCount: customer._count.visits,
        lastVisit: customer.visits[0] ?? null,
      },
    };
  }

  async update(id: string, dto: UpdateCustomerDto, actor: Actor) {
    try {
      const duplicate = await this.prisma.customer.findUnique({ where: { phone: dto.phone } });
      if (duplicate && duplicate.id !== id) {
        throw new ConflictException({
          success: false,
          message: `SĐT này đã thuộc khách "${duplicate.fullName}". Dùng nút "Gộp khách" để gộp 2 hồ sơ.`,
          errors: { phone: 'SĐT đã thuộc khách hàng khác' },
          duplicateId: duplicate.id,
        });
      }
      const customer = await this.prisma.customer.update({ where: { id }, data: dto });
      await this.audit.log(actor, { action: 'update', entity: 'Customer', entityId: id, diff: { fullName: dto.fullName, phone: dto.phone } });
      return { success: true, data: customer };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Cập nhật khách hàng' });
    }
  }

  /** Gộp hồ sơ trùng: chuyển toàn bộ lượt khám sang khách đích rồi xoá hồ sơ nguồn */
  async merge(sourceId: string, targetId: string, actor: Actor) {
    try {
      if (sourceId === targetId) throw new BadRequestException({ success: false, message: 'Không thể gộp khách với chính họ' });
      const [source, target] = await Promise.all([
        this.prisma.customer.findUniqueOrThrow({ where: { id: sourceId } }),
        this.prisma.customer.findUniqueOrThrow({ where: { id: targetId } }),
      ]);
      await this.prisma.$transaction(async (tx) => {
        await tx.visit.updateMany({ where: { customerId: sourceId }, data: { customerId: targetId } });
        const notes = [target.note, source.note && `[Gộp từ ${source.fullName} – ${source.phone}] ${source.note}`].filter(Boolean).join('\n');
        await tx.customer.update({
          where: { id: targetId },
          data: { note: notes || null, birthYear: target.birthYear ?? source.birthYear, address: target.address ?? source.address },
        });
        await tx.customer.delete({ where: { id: sourceId } });
      });
      await this.audit.log(actor, {
        action: 'merge',
        entity: 'Customer',
        entityId: targetId,
        diff: { from: `${source.fullName} ${source.phone}`, into: `${target.fullName} ${target.phone}` },
      });
      return { success: true, data: { id: targetId } };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Gộp khách hàng' });
    }
  }
}
