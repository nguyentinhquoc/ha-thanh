import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../common/prisma/prisma.service.js';
import { CustomLoggerService } from '../../../common/logger/custom-logger.service.js';
import { AuditService } from '../../../common/audit/audit.service.js';
import { handleServiceError } from '../../../common/errors/handle-service-error.js';
import { slugify } from '../../../common/utils/slugify.js';
import type { Actor } from '../../../common/auth/auth.types.js';
import { RedirectService } from '../../../common/redirect/redirect.service.js';
import { categoryPath, tagPath } from '../blog-paths.js';
import type { TaxonomyDto } from '../dto/blog.dto.js';

const activePosts = { where: { deletedAt: null } } as const;

/** Danh mục và thẻ bài viết */
@Injectable()
export class TaxonomyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: CustomLoggerService,
    private readonly audit: AuditService,
    private readonly redirects: RedirectService,
  ) {}

  // ─────────── Danh mục ───────────

  listCategories() {
    return this.prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { posts: activePosts } } },
    });
  }

  async createCategory(dto: TaxonomyDto, actor: Actor) {
    try {
      const slug = dto.slug ?? slugify(dto.name);
      const category = await this.prisma.$transaction(async (tx) => {
        const created = await tx.category.create({
          data: { name: dto.name, slug, description: dto.description, seoTitle: dto.seoTitle, seoDescription: dto.seoDescription, sortOrder: dto.sortOrder },
        });
        await this.redirects.release(tx, categoryPath(slug));
        return created;
      });
      await this.audit.log(actor, { action: 'create', entity: 'Category', entityId: category.id, diff: { name: category.name } });
      return { success: true, data: category };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Tạo danh mục' });
    }
  }

  async updateCategory(id: string, dto: TaxonomyDto, actor: Actor) {
    try {
      const current = await this.prisma.category.findUniqueOrThrow({ where: { id } });
      const slug = dto.slug ?? current.slug;
      const category = await this.prisma.$transaction(async (tx) => {
        const updated = await tx.category.update({
          where: { id },
          data: { name: dto.name, slug, description: dto.description, seoTitle: dto.seoTitle, seoDescription: dto.seoDescription, sortOrder: dto.sortOrder },
        });
        if (slug !== current.slug) await this.redirects.record(tx, categoryPath(current.slug), categoryPath(slug));
        return updated;
      });
      await this.audit.log(actor, { action: 'update', entity: 'Category', entityId: id, diff: { name: dto.name, slug } });
      return { success: true, data: category };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Cập nhật danh mục' });
    }
  }

  async deleteCategory(id: string, actor: Actor) {
    try {
      const inUse = await this.prisma.post.count({ where: { categoryId: id, deletedAt: null } });
      if (inUse > 0) {
        throw new BadRequestException({ success: false, message: `Danh mục đang có ${inUse} bài viết, hãy chuyển bài sang danh mục khác trước` });
      }
      const category = await this.prisma.category.delete({ where: { id } });
      await this.audit.log(actor, { action: 'delete', entity: 'Category', entityId: id, diff: { name: category.name } });
      return { success: true };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Xoá danh mục' });
    }
  }

  // ─────────── Thẻ ───────────

  listTags(q?: string) {
    return this.prisma.tag.findMany({
      where: q ? { name: { contains: q } } : undefined,
      orderBy: { name: 'asc' },
      include: { _count: { select: { posts: { where: { post: { deletedAt: null } } } } } },
    });
  }

  async createTag(dto: TaxonomyDto, actor: Actor) {
    try {
      const slug = dto.slug ?? slugify(dto.name, 60);
      const tag = await this.prisma.$transaction(async (tx) => {
        const created = await tx.tag.create({ data: { name: dto.name, slug, seoDescription: dto.seoDescription } });
        await this.redirects.release(tx, tagPath(slug));
        return created;
      });
      await this.audit.log(actor, { action: 'create', entity: 'Tag', entityId: tag.id, diff: { name: tag.name } });
      return { success: true, data: tag };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Tạo thẻ' });
    }
  }

  async updateTag(id: string, dto: TaxonomyDto, actor: Actor) {
    try {
      const current = await this.prisma.tag.findUniqueOrThrow({ where: { id } });
      const slug = dto.slug ?? current.slug;
      const tag = await this.prisma.$transaction(async (tx) => {
        const updated = await tx.tag.update({ where: { id }, data: { name: dto.name, slug, seoDescription: dto.seoDescription } });
        if (slug !== current.slug) await this.redirects.record(tx, tagPath(current.slug), tagPath(slug));
        return updated;
      });
      await this.audit.log(actor, { action: 'update', entity: 'Tag', entityId: id, diff: { name: dto.name, slug } });
      return { success: true, data: tag };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Cập nhật thẻ' });
    }
  }

  async deleteTag(id: string, actor: Actor) {
    try {
      const tag = await this.prisma.tag.delete({ where: { id } });
      await this.audit.log(actor, { action: 'delete', entity: 'Tag', entityId: id, diff: { name: tag.name } });
      return { success: true };
    } catch (error) {
      return handleServiceError(error, this.logger, { operation: 'Xoá thẻ' });
    }
  }
}
