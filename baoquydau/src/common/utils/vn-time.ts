import dayjs, { type Dayjs } from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import { TIMEZONE } from '../../config/env.js';

dayjs.extend(utc);
dayjs.extend(timezone);

export { dayjs };

/** Thời điểm hiện tại theo giờ Việt Nam */
export function vnNow(date?: Date | string | number): Dayjs {
  return date === undefined ? dayjs().tz(TIMEZONE) : dayjs(date).tz(TIMEZONE);
}

/** "YYYY-MM-DD" theo giờ Việt Nam */
export function vnDateKey(date: Date | string | number = new Date()): string {
  return vnNow(date).format('YYYY-MM-DD');
}

/** Cột kiểu @db.Date lưu ngày ở 00:00 UTC: "2026-11-20" → Date(2026-11-20T00:00:00Z) */
export function dateOnly(key: string): Date {
  return new Date(`${key}T00:00:00.000Z`);
}

/** Ngày Việt Nam của một thời điểm, ở dạng dùng cho cột @db.Date */
export function vnDateOnly(date: Date | string | number = new Date()): Date {
  return dateOnly(vnDateKey(date));
}

/** Khoảng [bắt đầu, kết thúc) của các ngày Việt Nam, ra thời điểm UTC để lọc cột DateTime */
export function vnDayRange(fromKey: string, toKey: string = fromKey): { gte: Date; lt: Date } {
  return {
    gte: dayjs.tz(fromKey, TIMEZONE).startOf('day').toDate(),
    lt: dayjs.tz(toKey, TIMEZONE).add(1, 'day').startOf('day').toDate(),
  };
}

/** "2026-11-20T09:30" (ô datetime-local, hiểu là giờ Việt Nam) → Date */
export function parseVnDateTime(value: string): Date {
  return dayjs.tz(value, TIMEZONE).toDate();
}

/** Định dạng hiển thị theo giờ Việt Nam */
export function formatVn(date: Date | string | null | undefined, pattern = 'DD/MM/YYYY HH:mm'): string {
  if (!date) return '';
  return vnNow(date).format(pattern);
}

/** Cột @db.Date (00:00 UTC) → "DD/MM/YYYY" mà không lệch múi giờ */
export function formatDateOnly(date: Date | string | null | undefined, pattern = 'DD/MM/YYYY'): string {
  if (!date) return '';
  return dayjs.utc(date).format(pattern);
}

export const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** "YYYY-MM-DD" có thật trên lịch, năm 2000–2100 (loại 2026-02-31, 2026-13-01) */
export function isValidDateKey(key: string): boolean {
  if (!DATE_KEY_PATTERN.test(key)) return false;
  const year = Number(key.slice(0, 4));
  const date = new Date(`${key}T00:00:00.000Z`);
  return year >= 2000 && year <= 2100 && !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === key;
}

/** "YYYY-MM-DDTHH:mm" (ô datetime-local) có thật */
export function isValidDateTimeLocal(value: string): boolean {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::\d{2})?$/.exec(value);
  return Boolean(match) && isValidDateKey(match![1]) && Number(match![2]) < 24 && Number(match![3]) < 60;
}
