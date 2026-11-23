import { ConflictException, HttpException, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import type { CustomLoggerService } from '../logger/custom-logger.service.js';

const UNIQUE_FIELD_LABELS: Record<string, string> = {
  slug: 'Đường dẫn (slug) đã được dùng',
  email: 'Email đã được dùng',
  phone: 'Số điện thoại đã thuộc về khách hàng khác',
  telegramUserId: 'Telegram ID đã gắn với tài khoản khác',
  code: 'Mã đã tồn tại',
};

/** Tên cột bị trùng: Prisma cũ để ở meta.target, khi dùng driver adapter thì ở meta.driverAdapterError.cause.constraint.fields */
function uniqueFields(meta: Record<string, unknown> | undefined): string[] {
  const target = meta?.target;
  if (Array.isArray(target)) return target.map(String);
  if (typeof target === 'string') return [target];
  const cause = (meta?.driverAdapterError as { cause?: { constraint?: { fields?: string[]; index?: string } } } | undefined)?.cause;
  if (cause?.constraint?.fields) return cause.constraint.fields.map((name) => name.replace(/"/g, ''));
  // Chỉ có tên index kiểu "Category_slug_key" (MySQL có thể kèm tên bảng: "Category.Category_slug_key")
  const indexName = (cause?.constraint?.index ?? '').split('.').pop() ?? '';
  const index = /^[A-Za-z]+_(.+)_key$/.exec(indexName);
  return index ? index[1].split('_') : [];
}

/**
 * Chuẩn hoá lỗi trong service: lỗi HTTP giữ nguyên, lỗi Prisma đổi sang 404/409 dễ hiểu,
 * còn lại ghi log và trả 500. Luôn ném lỗi (kiểu never) để dùng được `return handleServiceError(...)`.
 */
export function handleServiceError(
  error: unknown,
  logger: CustomLoggerService,
  context: { operation: string },
): never {
  if (error instanceof HttpException) throw error;

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2025') throw new NotFoundException({ success: false, message: 'Không tìm thấy dữ liệu' });
    if (error.code === 'P2002') {
      const fields = uniqueFields(error.meta);
      const field = fields.find((name) => UNIQUE_FIELD_LABELS[name]) ?? fields[0] ?? '';
      throw new ConflictException({
        success: false,
        message: UNIQUE_FIELD_LABELS[field] ?? 'Dữ liệu bị trùng',
        errors: field ? { [field]: UNIQUE_FIELD_LABELS[field] ?? 'Đã tồn tại' } : undefined,
      });
    }
    if (error.code === 'P2003') {
      throw new ConflictException({ success: false, message: 'Dữ liệu đang được dùng ở nơi khác, không thể thực hiện' });
    }
  }

  logger.error(`${context.operation} thất bại: ${error instanceof Error ? error.stack : String(error)}`);
  throw new InternalServerErrorException({ success: false, message: 'Có lỗi xảy ra, vui lòng thử lại' });
}
