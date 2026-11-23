import { z } from 'zod';
import { escapeHtml, sanitizeBasicHtml } from '../../../common/utils/sanitize.js';

const checkbox = z.preprocess((value) => value === true || value === 'true' || value === 'on' || value === '1', z.boolean());

/** Dịch vụ có câu hỏi này: để trống = câu hỏi chung (chỉ hiện ở /hoi-dap và trang chủ nếu nổi bật) */
const servicePageId = z.preprocess(
  (value) => (value === '' || value === undefined ? null : value),
  z.string().uuid('Dịch vụ không hợp lệ').nullable(),
);

/** Câu trả lời nhập ở ô textarea: chữ thường thì tự chia đoạn, có thẻ HTML thì lọc giữ thẻ cơ bản */
export function answerToHtml(input: string): string {
  const text = input.trim();
  if (/<\/?(p|br|strong|b|em|i|u|ul|ol|li|a)\b/i.test(text)) return sanitizeBasicHtml(text);
  return text
    .split(/\n\s*\n/)
    .map((para) => `<p>${escapeHtml(para.trim()).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

export const createFaqSchema = z.object({
  question: z.string().trim().min(5, 'Câu hỏi tối thiểu 5 ký tự').max(300, 'Câu hỏi tối đa 300 ký tự'),
  answer: z.string().trim().min(5, 'Nhập câu trả lời').max(5000).transform(answerToHtml),
  isFeatured: checkbox.default(false),
  isActive: checkbox.default(true),
  servicePageId: servicePageId.default(null),
});
export type CreateFaqDto = z.infer<typeof createFaqSchema>;

export const updateFaqSchema = z.object({
  question: createFaqSchema.shape.question.optional(),
  answer: z.string().trim().min(5, 'Nhập câu trả lời').max(5000).transform(answerToHtml).optional(),
  isFeatured: checkbox.optional(),
  isActive: checkbox.optional(),
  servicePageId: servicePageId.optional(),
});
export type UpdateFaqDto = z.infer<typeof updateFaqSchema>;

export const reorderFaqSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(500),
});
export type ReorderFaqDto = z.infer<typeof reorderFaqSchema>;
