import { z } from 'zod';

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  from: number;
  to: number;
}

export interface Paginated<T> {
  items: T[];
  meta: PageMeta;
}

export const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).catch(1).default(1),
});

export function pageArgs(page: number, pageSize: number) {
  const safePage = Math.max(1, Math.floor(page) || 1);
  return { skip: (safePage - 1) * pageSize, take: pageSize };
}

export function pageMeta(page: number, pageSize: number, total: number): PageMeta {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  return { page, pageSize, total, totalPages, from, to: Math.min(total, page * pageSize) };
}

/** Danh sách số trang hiển thị, có dấu … khi nhiều trang: [1, '…', 4, 5, 6, '…', 20] */
export function pageWindow(page: number, totalPages: number, radius = 2): Array<number | '…'> {
  const pages: Array<number | '…'> = [];
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || Math.abs(p - page) <= radius) pages.push(p);
    else if (pages[pages.length - 1] !== '…') pages.push('…');
  }
  return pages;
}

/** Dựng URL trang khác, giữ nguyên các tham số lọc đang có */
export function pageUrl(basePath: string, query: Record<string, unknown>, page: number): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (key === 'page' || value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  if (page > 1) params.set('page', String(page));
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}
