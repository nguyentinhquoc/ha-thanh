import { z } from 'zod';
import { SLUG_PATTERN } from '../utils/slugify.js';
import { sanitizePostHtml } from '../utils/sanitize.js';

/** Chữ tuỳ chọn: bỏ khoảng trắng 2 đầu, rỗng → null */
export const optionalText = (max: number, message?: string) =>
  z
    .string()
    .trim()
    .max(max, message ?? `Tối đa ${max} ký tự`)
    .optional()
    .nullable()
    .transform((value) => value || null);

/** Ô checkbox / switch gửi lên dạng true | 'on' | '1' */
export const checkbox = z.preprocess((value) => value === true || value === 'true' || value === 'on' || value === '1', z.boolean());

export const slugField = z
  .string()
  .trim()
  .toLowerCase()
  .max(120, 'Slug tối đa 120 ký tự')
  .optional()
  .transform((value) => value || undefined)
  .refine((value) => value === undefined || SLUG_PATTERN.test(value), 'Slug chỉ gồm chữ thường không dấu, số và dấu -');

/** Ảnh: đường dẫn nội bộ /uploads/... /assets/... hoặc URL https */
export const imageField = z
  .string()
  .trim()
  .max(500)
  .optional()
  .nullable()
  .transform((value) => value || null)
  .refine((value) => value === null || /^(\/(uploads|assets)\/|https:\/\/)/.test(value), 'Đường dẫn ảnh không hợp lệ');

/** Nội dung soạn bằng TinyMCE: sanitize khi parse, không được rỗng */
export const richContent = (emptyMessage: string) =>
  z
    .string()
    .min(1, emptyMessage)
    .max(500000, 'Nội dung quá dài')
    .transform(sanitizePostHtml)
    .refine((html) => html.replace(/<[^>]*>/g, '').trim().length > 0 || /<img/i.test(html), emptyMessage);

/** Số ảnh trong HTML chưa có mô tả (alt) */
export function imagesMissingAlt(html: string): number {
  return (html.match(/<img\b[^>]*>/gi) ?? []).filter((tag) => !/\balt="[^"]*\S[^"]*"/i.test(tag)).length;
}

/** Thông báo lỗi khi ảnh trong bài thiếu alt */
export const missingAltMessage = (count: number) =>
  `${count} ảnh trong bài chưa có mô tả (alt). Bấm vào ảnh → biểu tượng ảnh → nhập "Alternative description".`;
