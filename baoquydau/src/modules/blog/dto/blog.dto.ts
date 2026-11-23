import { z } from 'zod';
import { slugify } from '../../../common/utils/slugify.js';
import { checkbox, imageField, imagesMissingAlt, missingAltMessage, optionalText, richContent, slugField } from '../../../common/dto/fields.js';
import { isValidDateTimeLocal } from '../../../common/utils/vn-time.js';

export const postSchema = z.object({
  title: z.string().trim().min(3, 'Tiêu đề tối thiểu 3 ký tự').max(200, 'Tiêu đề tối đa 200 ký tự'),
  slug: slugField,
  excerpt: optionalText(500),
  content: richContent('Nhập nội dung bài viết'),
  coverImage: imageField,
  coverAlt: optionalText(200),
  status: z.enum(['DRAFT', 'PUBLISHED']).default('DRAFT'),
  /** "YYYY-MM-DDTHH:mm" theo giờ Việt Nam (ô datetime-local) */
  publishedAt: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((value) => value || null)
    .refine((value) => value === null || isValidDateTimeLocal(value), 'Ngày đăng không hợp lệ'),
  categoryId: z
    .string()
    .optional()
    .nullable()
    .transform((value) => value || null)
    .pipe(z.string().uuid('Danh mục không hợp lệ').nullable()),
  /** Dịch vụ liên quan (trang dịch vụ hiện bài này, bài hiện nút dẫn về dịch vụ) */
  servicePageId: z
    .string()
    .optional()
    .nullable()
    .transform((value) => value || null)
    .pipe(z.string().uuid('Dịch vụ không hợp lệ').nullable()),
  tags: z
    .union([z.array(z.string()), z.string()])
    .optional()
    .transform((value) => {
      const list = Array.isArray(value) ? value : (value ?? '').split(',');
      const names = list.map((name) => name.trim().replace(/\s+/g, ' ')).filter((name) => name.length >= 2 && name.length <= 60);
      // Gộp theo slug ("cắt bao quy đầu" = "cat bao quy dau"), giữ cách viết nhập trước
      const bySlug = new Map<string, string>();
      for (const name of names) {
        const slug = slugify(name, 60);
        if (slug && !bySlug.has(slug)) bySlug.set(slug, name);
      }
      return [...bySlug.values()].slice(0, 15);
    }),
  seoTitle: optionalText(120),
  seoDescription: optionalText(300),
  focusKeyword: optionalText(100),
  canonicalUrl: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((value) => value || null)
    .refine((value) => value === null || /^https?:\/\/\S+$/.test(value), 'Canonical phải là URL đầy đủ (https://...)')
    .refine((value) => value === null || value.length <= 500, 'Canonical tối đa 500 ký tự'),
  ogImage: imageField,
  noindex: checkbox.default(false),
}).superRefine((post, ctx) => {
  // Ảnh phải có mô tả (alt): tốt cho SEO và người dùng trình đọc màn hình
  const missingAlt = imagesMissingAlt(post.content);
  if (missingAlt) ctx.addIssue({ code: 'custom', path: ['content'], message: missingAltMessage(missingAlt) });
  if (post.coverImage && !post.coverAlt) {
    ctx.addIssue({ code: 'custom', path: ['coverAlt'], message: 'Nhập mô tả cho ảnh bìa' });
  }
});
export type PostDto = z.infer<typeof postSchema>;

export const taxonomySchema = z.object({
  name: z.string().trim().min(2, 'Tên tối thiểu 2 ký tự').max(100),
  slug: slugField,
  description: optionalText(1000),
  seoTitle: optionalText(120),
  seoDescription: optionalText(300),
  sortOrder: z.coerce.number().int().min(0).max(10000).optional().default(0),
});
export type TaxonomyDto = z.infer<typeof taxonomySchema>;

export const postListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).catch(1).default(1),
  q: z.string().trim().max(100).optional().catch(undefined),
  status: z.enum(['draft', 'published', 'scheduled', 'trash']).optional().catch(undefined),
  category: z.string().uuid().optional().catch(undefined),
  tag: z.string().uuid().optional().catch(undefined),
});
export type PostListQuery = z.infer<typeof postListQuerySchema>;
