import { envSchema } from '../config/env.js';
import { isValidDateKey, isValidDateTimeLocal } from '../common/utils/vn-time.js';
import { stripHtml } from '../common/utils/sanitize.js';
import { cleanTag, sitePath, utmLine } from './tracking/request-meta.js';
import { postSchema } from './blog/dto/blog.dto.js';
import { bookingSchema } from './clinic/dto/clinic.dto.js';
import { reminderText } from './clinic/telegram/visit-messages.js';

const baseEnv = {
  DATABASE_URL: 'mysql://u:p@db:3306/hathanh',
  JWT_SECRET: 'x'.repeat(48),
  APP_URL: 'https://phongkhamngoaihathanh.io.vn',
  TELEGRAM_WEBHOOK_SECRET: 'abcDEF123_secret',
};

describe('cấu hình production', () => {
  const issues = (extra: Record<string, string>) => {
    const result = envSchema.safeParse({ ...baseEnv, NODE_ENV: 'production', ...extra });
    return result.success ? [] : result.error.issues.map((i) => i.path[0]);
  };
  it('cấu hình đúng thì chạy được', () => expect(issues({})).toEqual([]));
  it('chặn APP_URL localhost / http', () => {
    expect(issues({ APP_URL: 'http://localhost:3100' })).toContain('APP_URL');
    expect(issues({ APP_URL: 'http://phongkhamngoaihathanh.io.vn' })).toContain('APP_URL');
  });
  it('chặn secret mẫu trong .env.example', () => {
    expect(issues({ JWT_SECRET: 'change-me-to-a-long-random-string-at-least-32-chars' })).toContain('JWT_SECRET');
    expect(issues({ TELEGRAM_BOT_TOKEN: '123:abc', TELEGRAM_WEBHOOK_SECRET: 'change-me-webhook-secret' })).toContain('TELEGRAM_WEBHOOK_SECRET');
    expect(issues({ TELEGRAM_BOT_TOKEN: '123:abc', TELEGRAM_WEBHOOK_SECRET: 'dev-webhook-secret' })).toContain('TELEGRAM_WEBHOOK_SECRET');
  });
  it('máy dev không bị ràng buộc', () => {
    expect(envSchema.safeParse({ ...baseEnv, APP_URL: 'http://localhost:3100', NODE_ENV: 'development' }).success).toBe(true);
  });
});

describe('ngày có thật trên lịch', () => {
  it.each(['2026-11-21', '2028-02-29'])('nhận %s', (key) => expect(isValidDateKey(key)).toBe(true));
  it.each(['2026-02-31', '2026-13-01', '2026-2-1', '1999-01-01', 'abc'])('từ chối %s', (key) => expect(isValidDateKey(key)).toBe(false));
  it('giờ hẹn', () => {
    expect(isValidDateTimeLocal('2026-11-21T09:30')).toBe(true);
    expect(isValidDateTimeLocal('2026-11-21T24:00')).toBe(false);
    expect(isValidDateTimeLocal('2026-02-30T09:00')).toBe(false);
  });
  it('form đặt lịch từ chối ngày không có thật', () => {
    expect(bookingSchema.safeParse({ ho_ten: 'Nguyễn A', so_dien_thoai: '0912345678', ngay_hen: '2026-02-31' }).success).toBe(false);
  });
});

describe('nội dung tin Telegram do người ngoài gửi', () => {
  it('UTM chỉ giữ chữ, số, khoảng trắng, _ -', () => {
    expect(cleanTag('Tháng 11_ads-2')).toBe('Tháng 11_ads-2');
    expect(cleanTag('https://evil.example/x')).toBe('httpsevilexamplex');
    expect(utmLine('<b>fb</b>', null, 'a'.repeat(80))).toBe(`bfbb / ${'a'.repeat(50)}`);
  });
  it('chỉ giữ đường dẫn trang thuộc chính website', () => {
    expect(sitePath('https://site.vn/chi-phi?utm=1', 'https://site.vn')).toBe('/chi-phi');
    expect(sitePath('https://evil.example/', 'https://site.vn')).toBeNull();
    expect(sitePath('không phải url', 'https://site.vn')).toBeNull();
  });
  it('tin nhắc lịch không vượt giới hạn 4096 ký tự', () => {
    const scheduled = Array.from({ length: 120 }, (_, i) => ({
      code: `HT-${i}`,
      status: 'SCHEDULED' as const,
      scheduledAt: new Date('2026-11-21T02:00:00Z'),
      concern: 'Cắt bao quy đầu – hẹp bao quy đầu',
      customer: { fullName: 'Nguyễn Văn Khách Hàng Dài Tên', phone: '0912345678' },
    }));
    const text = reminderText({ dateLabel: 'Thứ 6, 21/11/2026', scheduled, pendingToday: [], uncalled: 0 });
    expect(text.length).toBeLessThan(4096);
    expect(text).toMatch(/… và \d+ lịch hẹn khác/);
  });
});

describe('bài viết', () => {
  const base = { title: 'Bài thử', content: '<p>Nội dung</p>' };
  it('ảnh trong bài phải có alt', () => {
    const bad = postSchema.safeParse({ ...base, content: '<p>x</p><img src="/uploads/a.webp">' });
    expect(bad.success).toBe(false);
    expect(bad.error!.issues[0].path).toEqual(['content']);
    expect(postSchema.safeParse({ ...base, content: '<img src="/uploads/a.webp" alt="  ">' }).success).toBe(false);
    expect(postSchema.safeParse({ ...base, content: '<img src="/uploads/a.webp" alt="Bác sĩ khám">' }).success).toBe(true);
  });
  it('ảnh bìa phải có mô tả', () => {
    const bad = postSchema.safeParse({ ...base, coverImage: '/uploads/a.webp' });
    expect(bad.error!.issues.map((i) => i.path[0])).toEqual(['coverAlt']);
  });
  it('thẻ cùng slug (có dấu / không dấu) chỉ giữ 1', () => {
    expect(postSchema.parse({ ...base, tags: 'cắt bao quy đầu, cat bao quy dau, Trẻ em' }).tags).toEqual(['cắt bao quy đầu', 'Trẻ em']);
  });
});

describe('chữ thuần từ HTML', () => {
  it('giải mã ký tự đặc biệt cho meta description / JSON-LD', () => {
    expect(stripHtml('<p>A &lt;b&gt; &quot;c&quot; &#39;d&#39; &amp;lt;</p>')).toBe(`A <b> "c" 'd' &lt;`);
  });
});
