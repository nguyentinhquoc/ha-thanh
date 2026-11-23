import { z } from 'zod';
import {
  checkbox,
  imageField,
  imagesMissingAlt,
  missingAltMessage,
  optionalText,
  richContent,
  slugField,
} from '../../../common/dto/fields.js';
import { normalizePhone } from '../../../common/utils/phone.js';
import { normalizeLines } from '../service-lines.js';

/** Icon được chọn cho dịch vụ (Bootstrap Icons) */
export const SERVICE_ICONS = {
  'bi-heart-pulse': 'Nhịp tim',
  'bi-gender-male': 'Nam khoa',
  'bi-gender-female': 'Nữ',
  'bi-hand-index-thumb': 'Bàn tay',
  'bi-bandaid': 'Băng / bó',
  'bi-person-arms-up': 'Vận động',
  'bi-flower1': 'Thẩm mỹ',
  'bi-stars': 'Làm đẹp',
  'bi-droplet-half': 'Trị liệu',
  'bi-shield-plus': 'Bảo vệ',
  'bi-hospital': 'Phòng khám',
  'bi-activity': 'Phục hồi',
} as const;
export const SERVICE_ICON_KEYS = Object.keys(SERVICE_ICONS) as [keyof typeof SERVICE_ICONS, ...(keyof typeof SERVICE_ICONS)[]];

const lines = (maxChars: number, maxLines: number) =>
  z
    .string()
    .max(maxChars, `Tối đa ${maxChars} ký tự`)
    .optional()
    .nullable()
    .transform((value) => normalizeLines(value, maxLines));

export const servicePageSchema = z
  .object({
    name: z.string().trim().min(2, 'Nhập tên dịch vụ').max(150),
    slug: slugField,
    menuLabel: optionalText(60),
    icon: z.enum(SERVICE_ICON_KEYS).default('bi-heart-pulse'),
    sortOrder: z.coerce.number().int().min(0).max(10000).default(0),
    isActive: checkbox.default(true),
    showOnHome: checkbox.default(true),
    heroTitle: z.string().trim().min(5, 'Nhập tiêu đề trang (H1)').max(200),
    heroLead: optionalText(600),
    coverImage: imageField,
    coverAlt: optionalText(255),
    hotline: z
      .string()
      .optional()
      .nullable()
      .transform((value, ctx) => {
        if (!value || !value.trim()) return null;
        const phone = normalizePhone(value);
        if (!phone) ctx.addIssue({ code: 'custom', message: 'Số hotline không hợp lệ' });
        return phone;
      }),
    highlights: lines(4000, 12),
    signs: lines(4000, 20),
    steps: lines(4000, 12),
    content: richContent('Nhập nội dung chính của trang dịch vụ'),
    priceItems: lines(4000, 12),
    concerns: lines(2000, 12),
    schemaType: z.enum(['MedicalProcedure', 'MedicalTherapy']).default('MedicalProcedure'),
    seoTitle: optionalText(150),
    seoDescription: optionalText(300),
    focusKeyword: optionalText(100),
    ogImage: imageField,
    noindex: checkbox.default(false),
  })
  .superRefine((page, ctx) => {
    const missingAlt = imagesMissingAlt(page.content);
    if (missingAlt) ctx.addIssue({ code: 'custom', path: ['content'], message: missingAltMessage(missingAlt) });
    if (page.coverImage && !page.coverAlt) ctx.addIssue({ code: 'custom', path: ['coverAlt'], message: 'Nhập mô tả cho ảnh bìa' });
  });
export type ServicePageDto = z.infer<typeof servicePageSchema>;

/** Bật/tắt nhanh trong danh sách */
export const toggleServicePageSchema = z
  .object({ isActive: checkbox.optional(), showOnHome: checkbox.optional() })
  .refine((value) => value.isActive !== undefined || value.showOnHome !== undefined, 'Không có gì để cập nhật');
export type ToggleServicePageDto = z.infer<typeof toggleServicePageSchema>;

export const reorderServicePagesSchema = z.object({ ids: z.array(z.string().uuid()).min(1).max(200) });
