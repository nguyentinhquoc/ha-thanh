import { z } from 'zod';
import { normalizePhone } from '../../../common/utils/phone.js';
import { parseMoney } from '../../../common/utils/money.js';
import { isValidDateKey, isValidDateTimeLocal } from '../../../common/utils/vn-time.js';
import { STATUS_ORDER } from '../visit-status.js';

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Tối đa ${max} ký tự`)
    .optional()
    .nullable()
    .transform((value) => value || null);

const phone = z
  .string({ message: 'Nhập số điện thoại' })
  .transform((value, ctx) => {
    const normalized = normalizePhone(value);
    if (!normalized) {
      ctx.addIssue({ code: 'custom', message: 'Số điện thoại không hợp lệ' });
      return z.NEVER;
    }
    return normalized;
  });

const birthYear = z.preprocess(
  (value) => (value === '' || value === null || value === undefined ? undefined : Number(value)),
  z.number().int().min(1920, 'Năm sinh không hợp lệ').max(new Date().getFullYear(), 'Năm sinh không hợp lệ').optional(),
);
const fullName = z.string({ message: 'Nhập họ tên' }).trim().min(2, 'Nhập họ tên').max(100);
const money = z.preprocess(parseMoney, z.number().int().min(0, 'Số tiền không hợp lệ').max(1_000_000_000));
const dateKey = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((value) => value || null)
  .refine((value) => value === null || isValidDateKey(value), 'Ngày không hợp lệ');
const dateTimeLocal = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((value) => value || null)
  .refine((value) => value === null || isValidDateTimeLocal(value), 'Thời gian không hợp lệ');

export const visitStatusEnum = z.enum(STATUS_ORDER as [string, ...string[]]).transform((v) => v as (typeof STATUS_ORDER)[number]);
export const visitSourceEnum = z.enum(['WEB', 'WALK_IN', 'PHONE', 'ZALO', 'FACEBOOK', 'TIKTOK', 'OTHER']);
export const paymentMethodEnum = z.enum(['CASH', 'TRANSFER', 'CARD']);

/** Form đặt lịch trên website (giữ tên trường như form cũ) */
export const bookingSchema = z.object({
  ho_ten: fullName,
  so_dien_thoai: phone,
  /** Slug trang dịch vụ khách chọn (form trên trang dịch vụ điền sẵn) */
  dich_vu: z
    .string()
    .trim()
    .max(150)
    .optional()
    .transform((value) => value || null),
  van_de: text(100),
  ngay_hen: dateKey,
  ghi_chu: text(1000),
  /** Ô bẫy bot: người thật không thấy nên luôn để trống */
  website: z.string().optional(),
  trang: text(1000),
  utm_source: text(100),
  utm_medium: text(100),
  utm_campaign: text(100),
  event_id: text(100),
  ttclid: text(500),
  ttp: text(500),
  user_agent: text(500),
});
export type BookingDto = z.infer<typeof bookingSchema>;

const itemInput = z.object({
  serviceId: z.string().uuid(),
  quantity: z.coerce.number().int().min(1).max(20).default(1),
});

/** Lễ tân thêm khách vãng lai / khách gọi điện đặt lịch */
export const walkInSchema = z
  .object({
    fullName,
    phone,
    birthYear,
    address: text(255),
    concern: text(200),
    /** Trang dịch vụ (để báo cáo theo dịch vụ); '' = không chọn */
    servicePageId: z.preprocess((v) => (v === '' ? null : v), z.string().uuid().nullable().optional()),
    source: visitSourceEnum.default('WALK_IN'),
    status: z.enum(['ARRIVED', 'IN_PROGRESS', 'SCHEDULED', 'COMPLETED']).default('ARRIVED'),
    scheduledAt: dateTimeLocal,
    items: z.array(itemInput).max(20).default([]),
    discount: money.default(0),
    paymentAmount: money.default(0),
    paymentMethod: paymentMethodEnum.default('CASH'),
    internalNote: text(2000),
  })
  .refine((data) => data.status !== 'SCHEDULED' || data.scheduledAt, {
    message: 'Chọn giờ hẹn',
    path: ['scheduledAt'],
  });
export type WalkInDto = z.infer<typeof walkInSchema>;

export const updateVisitSchema = z.object({
  concern: text(200),
  customerNote: text(1000),
  internalNote: text(2000),
  requestedDate: dateKey,
  scheduledAt: dateTimeLocal,
  discount: money.default(0),
  source: visitSourceEnum,
  assignedUserId: z
    .string()
    .optional()
    .nullable()
    .transform((value) => value || null)
    .pipe(z.string().uuid().nullable()),
});
export type UpdateVisitDto = z.infer<typeof updateVisitSchema>;

export const changeStatusSchema = z.object({
  status: visitStatusEnum,
  note: text(500),
  scheduledAt: dateTimeLocal,
});
export type ChangeStatusDto = z.infer<typeof changeStatusSchema>;

export const addItemSchema = z
  .object({
    serviceId: z
      .string()
      .optional()
      .nullable()
      .transform((value) => value || null)
      .pipe(z.string().uuid().nullable()),
    name: text(200),
    unitPrice: z.preprocess((value) => (value === '' || value === undefined || value === null ? undefined : parseMoney(value)), z.number().int().min(0).max(1_000_000_000).optional()),
    quantity: z.coerce.number().int().min(1).max(20).default(1),
  })
  .refine((data) => data.serviceId || (data.name && data.unitPrice !== undefined), {
    message: 'Chọn dịch vụ hoặc nhập tên và giá',
    path: ['serviceId'],
  });
export type AddItemDto = z.infer<typeof addItemSchema>;

export const paymentSchema = z.object({
  amount: z.preprocess(parseMoney, z.number().int().min(1000, 'Số tiền tối thiểu 1.000 ₫').max(1_000_000_000)),
  method: paymentMethodEnum,
  paidAt: dateTimeLocal,
  note: text(255),
});
export type PaymentDto = z.infer<typeof paymentSchema>;

export const serviceSchema = z.object({
  name: z.string().trim().min(2, 'Nhập tên dịch vụ').max(200),
  price: money,
  isActive: z.preprocess((value) => value === true || value === 'true' || value === 'on' || value === '1', z.boolean()).default(true),
  sortOrder: z.coerce.number().int().min(0).max(10000).default(0),
});
export type ServiceDto = z.infer<typeof serviceSchema>;

export const updateCustomerSchema = z.object({
  fullName,
  phone,
  birthYear,
  address: text(255),
  note: text(2000),
});
export type UpdateCustomerDto = z.infer<typeof updateCustomerSchema>;

export const mergeCustomerSchema = z.object({ targetId: z.string().uuid('Chọn khách hàng cần gộp vào') });

export const visitListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).catch(1).default(1),
  q: z.string().trim().max(100).optional().catch(undefined),
  status: visitStatusEnum.optional().catch(undefined),
  source: visitSourceEnum.optional().catch(undefined),
  /** id trang dịch vụ khách đặt */
  service: z.string().uuid().optional().catch(undefined),
  dateField: z.enum(['visit', 'created']).catch('visit').default('visit'),
  from: z.string().refine(isValidDateKey).optional().catch(undefined),
  to: z.string().refine(isValidDateKey).optional().catch(undefined),
});
export type VisitListQuery = z.infer<typeof visitListQuerySchema>;

export const rangeQuerySchema = z.object({
  from: z.string().refine(isValidDateKey).optional().catch(undefined),
  to: z.string().refine(isValidDateKey).optional().catch(undefined),
});
export type RangeQuery = z.infer<typeof rangeQuerySchema>;
