import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/prisma/prisma.service.js';
import { CustomLoggerService } from '../../../common/logger/custom-logger.service.js';
import { AuditService } from '../../../common/audit/audit.service.js';
import { handleServiceError } from '../../../common/errors/handle-service-error.js';
import type { Actor } from '../../../common/auth/auth.types.js';
import type { ServiceDto } from '../dto/clinic.dto.js';

/** Dịch vụ & bảng giá */
@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: CustomLoggerService,
    private readonly audit: AuditService,
  ) {}

  list(onlyActive = false) {
    return this.prisma.service.findMany({
      where: onlyActive ? { isActive: true } : undefined,
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { items: true } } },
    });
  }

  async create(dto: ServiceDto, actor: Actor) {
    try {
      const service = await this.prisma.service.create({ data: dto });
      await this.audit.log(actor, { action: 'create', entity: 'Service', entityId: service.id, diff: { ...dto } });
      return { success: true, data: service };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Thêm dịch vụ' });
    }
  }

  async update(id: string, dto: ServiceDto, actor: Actor) {
    try {
      const service = await this.prisma.service.update({ where: { id }, data: dto });
      await this.audit.log(actor, { action: 'update', entity: 'Service', entityId: id, diff: { ...dto } });
      return { success: true, data: service };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Cập nhật dịch vụ' });
    }
  }

  /** Dịch vụ đã dùng trong lượt khám vẫn xoá được: lượt cũ giữ tên + giá đã chụp lại */
  async remove(id: string, actor: Actor) {
    try {
      const service = await this.prisma.service.delete({ where: { id } });
      await this.audit.log(actor, { action: 'delete', entity: 'Service', entityId: id, diff: { name: service.name } });
      return { success: true };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Xoá dịch vụ' });
    }
  }
}
