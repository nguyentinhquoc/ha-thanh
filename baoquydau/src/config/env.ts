import 'dotenv/config';
import { z } from 'zod';
import { isPublicHttpsUrl } from '../common/utils/url.js';

const optional = z
  .string()
  .optional()
  .transform((value) => (value && value.trim() ? value.trim() : undefined));

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3100),
  APP_URL: z
    .string()
    .url()
    .default('http://localhost:3100')
    .transform((url) => url.replace(/\/+$/, '')),
  DATABASE_URL: z.string().min(1, 'Thiếu DATABASE_URL'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET phải dài ít nhất 32 ký tự'),
  SESSION_HOURS: z.coerce.number().int().positive().default(12),

  TELEGRAM_BOT_TOKEN: optional,
  TELEGRAM_CHAT_IDS: z
    .string()
    .optional()
    .transform((value) =>
      (value ?? '')
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  TELEGRAM_WEBHOOK_SECRET: z
    .string()
    .regex(/^[A-Za-z0-9_-]{1,256}$/, 'TELEGRAM_WEBHOOK_SECRET chỉ gồm A-Z a-z 0-9 _ -')
    .default('dev-webhook-secret'),
  REMINDER_CRON: z.string().default('30 7 * * *'),
  REPORT_CRON: z.string().default('0 21 * * *'),

  TIKTOK_PIXEL_ID: optional,
  TIKTOK_ACCESS_TOKEN: optional,
  TIKTOK_TEST_EVENT_CODE: optional,
}).superRefine((value, ctx) => {
  // Production: không cho chạy với giá trị mẫu trong .env.example (repo công khai) hoặc địa chỉ localhost
  if (value.NODE_ENV !== 'production') return;
  const fail = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
  const placeholder = (text: string) => /change-me|^dev-/i.test(text);
  if (!isPublicHttpsUrl(value.APP_URL)) {
    fail('APP_URL', 'Production cần APP_URL là địa chỉ https thật, vd https://phongkhamngoaihathanh.io.vn');
  }
  if (placeholder(value.JWT_SECRET)) fail('JWT_SECRET', 'Đổi JWT_SECRET thành chuỗi ngẫu nhiên (đang là giá trị mẫu)');
  if (value.TELEGRAM_BOT_TOKEN && placeholder(value.TELEGRAM_WEBHOOK_SECRET)) {
    fail('TELEGRAM_WEBHOOK_SECRET', 'Đổi TELEGRAM_WEBHOOK_SECRET thành chuỗi ngẫu nhiên (đang là giá trị mẫu)');
  }
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`).join('\n');
    throw new Error(`Cấu hình môi trường không hợp lệ:\n${issues}`);
  }
  return parsed.data;
}

export const env = loadEnv();
export const isProd = env.NODE_ENV === 'production';
export const TIMEZONE = 'Asia/Ho_Chi_Minh';
