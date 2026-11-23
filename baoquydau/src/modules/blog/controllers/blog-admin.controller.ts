import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Render,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AdminAuthGuard } from '../../../common/auth/admin-auth.guard.js';
import { Roles } from '../../../common/auth/roles.decorator.js';
import { actorOf, type AppRequest } from '../../../common/auth/auth.types.js';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js';
import { formatVn } from '../../../common/utils/vn-time.js';
import { PostService } from '../services/post.service.js';
import { TaxonomyService } from '../services/taxonomy.service.js';
import { ServicePagesService } from '../../services/services/service-pages.service.js';
import { postPath } from '../blog-paths.js';
import {
  postListQuerySchema,
  postSchema,
  taxonomySchema,
  type PostDto,
  type PostListQuery,
  type TaxonomyDto,
} from '../dto/blog.dto.js';

@Controller('admin')
@UseGuards(AdminAuthGuard)
@Roles('ADMIN', 'EDITOR')
export class BlogPageController {
  constructor(
    private readonly posts: PostService,
    private readonly taxonomy: TaxonomyService,
    private readonly servicePages: ServicePagesService,
  ) {}

  @Get('bai-viet')
  @Render('admin/posts/index.njk')
  async list(@Query(new ZodValidationPipe(postListQuerySchema)) query: PostListQuery) {
    const [data, categories, tags] = await Promise.all([
      this.posts.adminList(query),
      this.taxonomy.listCategories(),
      this.taxonomy.listTags(),
    ]);
    return { ...data, categories, tags, query, now: new Date(), title: 'Bài viết' };
  }

  @Get('bai-viet/tao')
  @Render('admin/posts/form.njk')
  async createForm() {
    const [categories, serviceOptions] = await Promise.all([this.taxonomy.listCategories(), this.servicePages.options()]);
    return { post: null, categories, serviceOptions, tagNames: '', publishedAtInput: '', title: 'Viết bài mới' };
  }

  @Get('bai-viet/:id')
  @Render('admin/posts/form.njk')
  async editForm(@Param('id', ParseUUIDPipe) id: string) {
    const [post, categories, serviceOptions] = await Promise.all([
      this.posts.findForEdit(id),
      this.taxonomy.listCategories(),
      this.servicePages.options(),
    ]);
    return {
      post,
      categories,
      serviceOptions,
      tagNames: post.tags.map((t) => t.tag.name).join(', '),
      publishedAtInput: post.publishedAt ? formatVn(post.publishedAt, 'YYYY-MM-DDTHH:mm') : '',
      publicUrl: postPath(post.slug),
      title: 'Sửa bài viết',
    };
  }

  @Get('danh-muc')
  @Render('admin/posts/categories.njk')
  async categories() {
    return { items: await this.taxonomy.listCategories(), title: 'Danh mục bài viết' };
  }

  @Get('the')
  @Render('admin/posts/tags.njk')
  async tags(@Query('q') q?: string) {
    return { items: await this.taxonomy.listTags(q?.trim() || undefined), query: { q: q ?? '' }, title: 'Thẻ bài viết' };
  }
}

@Controller('api/admin')
@UseGuards(AdminAuthGuard)
@Roles('ADMIN', 'EDITOR')
export class BlogApiController {
  constructor(
    private readonly posts: PostService,
    private readonly taxonomy: TaxonomyService,
  ) {}

  @Post('posts')
  createPost(@Body(new ZodValidationPipe(postSchema)) dto: PostDto, @Req() req: AppRequest) {
    return this.posts.create(dto, actorOf(req));
  }

  @Put('posts/:id')
  updatePost(@Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(postSchema)) dto: PostDto, @Req() req: AppRequest) {
    return this.posts.update(id, dto, actorOf(req));
  }

  @Delete('posts/:id')
  trashPost(@Param('id', ParseUUIDPipe) id: string, @Req() req: AppRequest) {
    return this.posts.trash(id, actorOf(req));
  }

  @Patch('posts/:id/restore')
  restorePost(@Param('id', ParseUUIDPipe) id: string, @Req() req: AppRequest) {
    return this.posts.restore(id, actorOf(req));
  }

  @Delete('posts/:id/permanent')
  destroyPost(@Param('id', ParseUUIDPipe) id: string, @Req() req: AppRequest) {
    return this.posts.destroy(id, actorOf(req));
  }

  @Post('categories')
  createCategory(@Body(new ZodValidationPipe(taxonomySchema)) dto: TaxonomyDto, @Req() req: AppRequest) {
    return this.taxonomy.createCategory(dto, actorOf(req));
  }

  @Put('categories/:id')
  updateCategory(@Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(taxonomySchema)) dto: TaxonomyDto, @Req() req: AppRequest) {
    return this.taxonomy.updateCategory(id, dto, actorOf(req));
  }

  @Delete('categories/:id')
  deleteCategory(@Param('id', ParseUUIDPipe) id: string, @Req() req: AppRequest) {
    return this.taxonomy.deleteCategory(id, actorOf(req));
  }

  @Get('tags')
  async searchTags(@Query('q') q?: string) {
    const tags = await this.taxonomy.listTags(q?.trim() || undefined);
    return { success: true, data: tags.slice(0, 20).map((tag) => ({ id: tag.id, name: tag.name })) };
  }

  @Post('tags')
  createTag(@Body(new ZodValidationPipe(taxonomySchema)) dto: TaxonomyDto, @Req() req: AppRequest) {
    return this.taxonomy.createTag(dto, actorOf(req));
  }

  @Put('tags/:id')
  updateTag(@Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(taxonomySchema)) dto: TaxonomyDto, @Req() req: AppRequest) {
    return this.taxonomy.updateTag(id, dto, actorOf(req));
  }

  @Delete('tags/:id')
  deleteTag(@Param('id', ParseUUIDPipe) id: string, @Req() req: AppRequest) {
    return this.taxonomy.deleteTag(id, actorOf(req));
  }
}
