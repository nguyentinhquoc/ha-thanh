import { BadRequestException, PipeTransform } from '@nestjs/common';
import { z } from 'zod';

/** Gom lỗi Zod thành { tênTrường: 'thông báo' } để JS admin hiện dưới từng ô form. */
export function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_';
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

export class ZodValidationPipe<T extends z.ZodType> implements PipeTransform {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.infer<T> {
    const result = this.schema.safeParse(value ?? {});
    if (!result.success) {
      throw new BadRequestException({
        success: false,
        message: 'Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại',
        errors: zodFieldErrors(result.error),
      });
    }
    return result.data;
  }
}
