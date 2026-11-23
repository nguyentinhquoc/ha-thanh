import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService, type PrismaTx } from '../../../common/prisma/prisma.service.js';
import { CustomLoggerService } from '../../../common/logger/custom-logger.service.js';
import { AuditService } from '../../../common/audit/audit.service.js';
import { handleServiceError } from '../../../common/errors/handle-service-error.js';
import { pageArgs, pageMeta } from '../../../common/utils/paginate.js';
import { slugify } from '../../../common/utils/slugify.js';
import { readingMinutes } from '../../../common/utils/sanitize.js';
import { parseVnDateTime } from '../../../common/utils/vn-time.js';
import type { Actor } from '../../../common/auth/auth.types.js';
import { RedirectService } from '../../../common/redirect/redirect.service.js';
import { postPath } from '../blog-paths.js';
import type { PostDto, PostListQuery } from '../dto/blog.dto.js';

const ADMIN_PAGE_SIZE = 20;

const postInclude = {
  category: { select: { id: true, name: true, slug: true } },
  author: { select: { id: true, fullName: true } },
  tags: { include: { tag: { select: { id: true, name: true, slug: true } } } },
} satisfies Prisma.PostInclude;

@Injectable()
export class PostService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: CustomLoggerService,
    private readonly audit: AuditService,
    private readonly redirects: RedirectService,
  ) {}

  async adminList(query: PostListQuery) {
    const now = new Date();
    const where: Prisma.PostWhereInput = { deletedAt: query.status === 'trash' ? { not: null } : null };
    if (query.status === 'draft') where.status = 'DRAFT';
    if (query.status === 'published') Object.assign(where, { status: 'PUBLISHED', publishedAt: { lte: now } });
    if (query.status === 'scheduled') Object.assign(where, { status: 'PUBLISHED', publishedAt: { gt: now } });
    if (query.q) where.title = { contains: query.q };
    if (query.category) where.categoryId = query.category;
    if (query.tag) where.tags = { some: { tagId: query.tag } };

    const [items, total, counts] = await Promise.all([
      this.prisma.post.findMany({
        where,
        include: postInclude,
        orderBy: [{ updatedAt: 'desc' }],
        ...pageArgs(query.page, ADMIN_PAGE_SIZE),
      }),
      this.prisma.post.count({ where }),
      this.statusCounts(now),
    ]);
    return { items, meta: pageMeta(query.page, ADMIN_PAGE_SIZE, total), counts };
  }

  private async statusCounts(now: Date) {
    const [all, draft, published, scheduled, trash] = await Promise.all([
      this.prisma.post.count({ where: { deletedAt: null } }),
      this.prisma.post.count({ where: { deletedAt: null, status: 'DRAFT' } }),
      this.prisma.post.count({ where: { deletedAt: null, status: 'PUBLISHED', publishedAt: { lte: now } } }),
      this.prisma.post.count({ where: { deletedAt: null, status: 'PUBLISHED', publishedAt: { gt: now } } }),
      this.prisma.post.count({ where: { deletedAt: { not: null } } }),
    ]);
    return { all, draft, published, scheduled, trash };
  }

  async findForEdit(id: string) {
    const post = await this.prisma.post.findUnique({ where: { id }, include: postInclude });
    if (!post) throw new NotFoundException({ success: false, message: 'Không tìm thấy bài viết' });
    return post;
  }

  /** Slug tự sinh từ tiêu đề: trùng thì thêm -2, -3… */
  private async uniqueSlug(base: string, excludeId?: string): Promise<string> {
    const root = base || 'bai-viet';
    for (let i = 1; i < 100; i++) {
      const candidate = i === 1 ? root : `${root}-${i}`;
      const existing = await this.prisma.post.findUnique({ where: { slug: candidate }, select: { id: true } });
      if (!existing || existing.id === excludeId) return candidate;
    }
    return `${root}-${Date.now().toString(36)}`;
  }

  private async syncTags(tx: PrismaTx, postId: string, names: string[]) {
    await tx.postTag.deleteMany({ where: { postId } });
    for (const name of names) {
      const slug = slugify(name, 60);
      if (!slug) continue;
      const tag = await tx.tag.upsert({ where: { slug }, update: {}, create: { name, slug } });
      await tx.postTag.create({ data: { postId, tagId: tag.id } });
    }
  }

  private dataFrom(dto: PostDto) {
    const publishedAt = dto.publishedAt ? parseVnDateTime(dto.publishedAt) : dto.status === 'PUBLISHED' ? new Date() : null;
    return {
      title: dto.title,
      excerpt: dto.excerpt,
      content: dto.content,
      coverImage: dto.coverImage,
      coverAlt: dto.coverAlt,
      status: dto.status,
      publishedAt,
      categoryId: dto.categoryId,
      servicePageId: dto.servicePageId,
      seoTitle: dto.seoTitle,
      seoDescription: dto.seoDescription,
      focusKeyword: dto.focusKeyword,
      canonicalUrl: dto.canonicalUrl,
      ogImage: dto.ogImage,
      noindex: dto.noindex,
      readingMinutes: readingMinutes(dto.content),
    };
  }

  async create(dto: PostDto, actor: Actor) {
    try {
      const slug = dto.slug ?? (await this.uniqueSlug(slugify(dto.title)));
      const post = await this.prisma.$transaction(async (tx) => {
        const created = await tx.post.create({ data: { ...this.dataFrom(dto), slug, authorId: actor.userId } });
        await this.syncTags(tx, created.id, dto.tags);
        await this.redirects.release(tx, postPath(slug));
        return created;
      });
      await this.audit.log(actor, { action: 'create', entity: 'Post', entityId: post.id, diff: { title: post.title, status: post.status } });
      this.logger.logBusiness('created', 'Post', post.id);
      return { success: true, data: { id: post.id, slug: post.slug } };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Tạo bài viết' });
    }
  }

  async update(id: string, dto: PostDto, actor: Actor) {
    try {
      const current = await this.prisma.post.findUniqueOrThrow({ where: { id } });
      const slug = dto.slug ?? current.slug;
      const post = await this.prisma.$transaction(async (tx) => {
        const updated = await tx.post.update({ where: { id }, data: { ...this.dataFrom(dto), slug } });
        await this.syncTags(tx, id, dto.tags);
        if (slug !== current.slug) {
          // Bài đã từng công khai thì giữ đường dẫn cũ bằng chuyển hướng 301
          if (current.status === 'PUBLISHED') await this.redirects.record(tx, postPath(current.slug), postPath(slug));
          else await this.redirects.release(tx, postPath(slug));
        }
        return updated;
      });
      await this.audit.log(actor, {
        action: 'update',
        entity: 'Post',
        entityId: id,
        diff: { title: post.title, status: post.status, slug: slug !== current.slug ? `${current.slug} → ${slug}` : undefined },
      });
      return { success: true, data: { id: post.id, slug: post.slug } };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Cập nhật bài viết' });
    }
  }

  async trash(id: string, actor: Actor) {
    try {
      await this.prisma.post.update({ where: { id }, data: { deletedAt: new Date() } });
      await this.audit.log(actor, { action: 'trash', entity: 'Post', entityId: id });
      return { success: true };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Chuyển bài viết vào thùng rác' });
    }
  }

  async restore(id: string, actor: Actor) {
    try {
      await this.prisma.post.update({ where: { id }, data: { deletedAt: null } });
      await this.audit.log(actor, { action: 'restore', entity: 'Post', entityId: id });
      return { success: true };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Khôi phục bài viết' });
    }
  }

  /** Xoá hẳn – chỉ áp dụng cho bài đã ở thùng rác */
  async destroy(id: string, actor: Actor) {
    try {
      const post = await this.prisma.post.findUniqueOrThrow({ where: { id } });
      if (!post.deletedAt) throw new BadRequestException({ success: false, message: 'Chỉ xoá hẳn được bài đã ở thùng rác' });
      await this.prisma.post.delete({ where: { id } });
      await this.audit.log(actor, { action: 'destroy', entity: 'Post', entityId: id, diff: { title: post.title } });
      return { success: true };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Xoá hẳn bài viết' });
    }
  }
}
