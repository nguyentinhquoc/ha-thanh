export const postPath = (slug: string) => `/blog/${slug}`;
export const categoryPath = (slug: string) => `/blog/danh-muc/${slug}`;
export const tagPath = (slug: string) => `/blog/the/${slug}`;

export const BLOG_PAGE_SIZE = 10;

/** Điều kiện bài đang hiển thị công khai */
export function publishedWhere(now = new Date()) {
  return { status: 'PUBLISHED' as const, publishedAt: { lte: now }, deletedAt: null };
}
