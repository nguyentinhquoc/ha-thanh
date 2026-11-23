import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../common/prisma/prisma.service.js';
import { pageArgs, pageMeta } from '../../../common/utils/paginate.js';
import { BLOG_PAGE_SIZE, publishedWhere } from '../blog-paths.js';

const cardSelect = {
  id: true,
  title: true,
  slug: true,
  excerpt: true,
  content: false,
  coverImage: true,
  coverAlt: true,
  publishedAt: true,
  updatedAt: true,
  readingMinutes: true,
  category: { select: { name: true, slug: true } },
} satisfies Prisma.PostSelect;

export interface PublicListFilter {
  page: number;
  categoryId?: string;
  tagId?: string;
  q?: string;
}

/** Truy vấn blog cho trang công khai: chỉ bài đã đăng, đã tới giờ đăng, chưa xoá */
@Injectable()
export class BlogPublicService {
  constructor(private readonly prisma: PrismaService) {}

  async list(filter: PublicListFilter) {
    const where: Prisma.PostWhereInput = { ...publishedWhere() };
    if (filter.categoryId) where.categoryId = filter.categoryId;
    if (filter.tagId) where.tags = { some: { tagId: filter.tagId } };
    if (filter.q) {
      where.OR = [
        { title: { contains: filter.q } },
        { excerpt: { contains: filter.q } },
      ];
    }
    const [items, total] = await Promise.all([
      this.prisma.post.findMany({ where, select: cardSelect, orderBy: { publishedAt: 'desc' }, ...pageArgs(filter.page, BLOG_PAGE_SIZE) }),
      this.prisma.post.count({ where }),
    ]);
    return { items, meta: pageMeta(filter.page, BLOG_PAGE_SIZE, total) };
  }

  /** Bài viết gắn với 1 dịch vụ (khối "Bài viết liên quan" trên trang dịch vụ) */
  byService(servicePageId: string, limit = 3) {
    return this.prisma.post.findMany({
      where: { ...publishedWhere(), servicePageId },
      select: cardSelect,
      orderBy: { publishedAt: 'desc' },
      take: limit,
    });
  }

  latest(limit = 3) {
    return this.prisma.post.findMany({ where: publishedWhere(), select: cardSelect, orderBy: { publishedAt: 'desc' }, take: limit });
  }

  bySlug(slug: string) {
    return this.prisma.post.findFirst({
      where: { ...publishedWhere(), slug },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        author: { select: { fullName: true } },
        tags: { include: { tag: { select: { id: true, name: true, slug: true } } } },
        // Dịch vụ liên quan (chỉ khi đang hiển thị): bài viết có khối dẫn về trang dịch vụ
        servicePage: { select: { name: true, slug: true, heroLead: true, isActive: true, deletedAt: true } },
      },
    });
  }

  /** Bài liên quan: cùng thẻ hoặc cùng danh mục, mới nhất trước */
  related(post: { id: string; categoryId: string | null; tags: Array<{ tagId: string }> }, limit = 3) {
    const or: Prisma.PostWhereInput[] = [];
    if (post.tags.length) or.push({ tags: { some: { tagId: { in: post.tags.map((t) => t.tagId) } } } });
    if (post.categoryId) or.push({ categoryId: post.categoryId });
    if (!or.length) return this.latestExcept(post.id, limit);
    return this.prisma.post.findMany({
      where: { ...publishedWhere(), id: { not: post.id }, OR: or },
      select: cardSelect,
      orderBy: { publishedAt: 'desc' },
      take: limit,
    });
  }

  private latestExcept(id: string, limit: number) {
    return this.prisma.post.findMany({
      where: { ...publishedWhere(), id: { not: id } },
      select: cardSelect,
      orderBy: { publishedAt: 'desc' },
      take: limit,
    });
  }

  categoryBySlug(slug: string) {
    return this.prisma.category.findUnique({ where: { slug } });
  }

  tagBySlug(slug: string) {
    return this.prisma.tag.findUnique({ where: { slug } });
  }

  /** Danh mục có bài (sidebar blog) */
  categoriesWithPosts() {
    return this.prisma.category.findMany({
      where: { posts: { some: publishedWhere() } },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { posts: { where: publishedWhere() } } } },
    });
  }

  popularTags(limit = 20) {
    return this.prisma.tag.findMany({
      where: { posts: { some: { post: publishedWhere() } } },
      orderBy: { posts: { _count: 'desc' } },
      take: limit,
    });
  }

  incrementView(id: string) {
    void this.prisma.post.update({ where: { id }, data: { viewCount: { increment: 1 } } }).catch(() => undefined);
  }

  /** Dữ liệu sitemap.xml */
  async sitemap() {
    const where = publishedWhere();
    const [posts, categories, tags] = await Promise.all([
      this.prisma.post.findMany({ where: { ...where, noindex: false }, select: { slug: true, updatedAt: true }, orderBy: { publishedAt: 'desc' } }),
      this.prisma.category.findMany({ where: { posts: { some: where } }, select: { slug: true, updatedAt: true } }),
      this.prisma.tag.findMany({ where: { posts: { some: { post: where } } }, select: { slug: true, updatedAt: true } }),
    ]);
    return { posts, categories, tags };
  }
}
