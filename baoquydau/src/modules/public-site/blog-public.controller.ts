import { Controller, Get, NotFoundException, Param, Query, Render } from '@nestjs/common';
import { BlogPublicService, type PublicListFilter } from '../blog/services/blog-public.service.js';
import { categoryPath, postPath, tagPath } from '../blog/blog-paths.js';
import { pageUrl, type PageMeta } from '../../common/utils/paginate.js';
import { excerptFrom } from '../../common/utils/sanitize.js';
import { BLOG_SEO } from './pages.js';
import { articleJsonLd, breadcrumbJsonLd, withTableOfContents, type Crumb, type Seo } from './seo.js';

const pageOf = (value?: string) => {
  const page = Number(value ?? 1);
  if (!Number.isInteger(page) || page < 1) throw new NotFoundException();
  return page;
};

/** Trang ngoài phạm vi (vd ?page=99) trả 404 để không bị index trang rỗng */
function assertPage(meta: PageMeta) {
  if (meta.page > meta.totalPages) throw new NotFoundException();
}

/** SEO danh sách có phân trang: canonical trỏ chính trang đó, kèm prev/next */
function listSeo(base: string, meta: PageMeta, seo: { title: string; description: string }, q?: string): Seo {
  const suffix = meta.page > 1 ? ` – Trang ${meta.page}` : '';
  return {
    title: seo.title + suffix,
    description: seo.description,
    canonical: pageUrl(base, {}, meta.page),
    prev: meta.page > 1 ? pageUrl(base, {}, meta.page - 1) : null,
    next: meta.page < meta.totalPages ? pageUrl(base, {}, meta.page + 1) : null,
    robots: q ? 'noindex, follow' : undefined,
  };
}

@Controller('blog')
export class BlogPublicController {
  constructor(private readonly blog: BlogPublicService) {}

  private async sidebar() {
    const [categories, tags] = await Promise.all([this.blog.categoriesWithPosts(), this.blog.popularTags()]);
    return { categories, tags };
  }

  private async listing(base: string, filter: PublicListFilter, heading: string, seo: { title: string; description: string }, crumbs: Crumb[], extra = {}) {
    const [data, sidebar] = await Promise.all([this.blog.list(filter), this.sidebar()]);
    assertPage(data.meta);
    return {
      ...data,
      ...sidebar,
      ...extra,
      heading,
      basePath: base,
      query: { q: filter.q ?? '' },
      navKey: 'blog',
      crumbs,
      seo: listSeo(base, data.meta, seo, filter.q),
      jsonld: [breadcrumbJsonLd(crumbs)],
    };
  }

  @Get()
  @Render('public/blog/index.njk')
  index(@Query('page') page?: string, @Query('q') q?: string) {
    const search = q?.trim().slice(0, 100) || undefined;
    return this.listing(
      '/blog',
      { page: pageOf(page), q: search },
      search ? `Kết quả tìm kiếm: “${search}”` : 'Blog sức khỏe nam giới',
      BLOG_SEO,
      [{ name: 'Trang chủ', url: '/' }, { name: 'Blog', url: '/blog' }],
    );
  }

  @Get('danh-muc/:slug')
  @Render('public/blog/index.njk')
  async category(@Param('slug') slug: string, @Query('page') page?: string) {
    const category = await this.blog.categoryBySlug(slug);
    if (!category) throw new NotFoundException();
    const base = categoryPath(category.slug);
    return this.listing(
      base,
      { page: pageOf(page), categoryId: category.id },
      category.name,
      {
        title: category.seoTitle ?? `${category.name} | Blog Ngoại Hà Thành`,
        description: category.seoDescription ?? category.description ?? `Bài viết chủ đề ${category.name} do bác sĩ Phòng khám Ngoại Hà Thành biên soạn.`,
      },
      [{ name: 'Trang chủ', url: '/' }, { name: 'Blog', url: '/blog' }, { name: category.name, url: base }],
      { intro: category.description, activeCategory: category.slug },
    );
  }

  @Get('the/:slug')
  @Render('public/blog/index.njk')
  async tag(@Param('slug') slug: string, @Query('page') page?: string) {
    const tag = await this.blog.tagBySlug(slug);
    if (!tag) throw new NotFoundException();
    const base = tagPath(tag.slug);
    return this.listing(
      base,
      { page: pageOf(page), tagId: tag.id },
      `Thẻ: ${tag.name}`,
      {
        title: `${tag.name} | Blog Ngoại Hà Thành`,
        description: tag.seoDescription ?? `Các bài viết về ${tag.name} – Phòng khám Ngoại Hà Thành, Ninh Bình.`,
      },
      [{ name: 'Trang chủ', url: '/' }, { name: 'Blog', url: '/blog' }, { name: tag.name, url: base }],
      { activeTag: tag.slug },
    );
  }

  @Get(':slug')
  @Render('public/blog/show.njk')
  async show(@Param('slug') slug: string) {
    const post = await this.blog.bySlug(slug);
    if (!post) throw new NotFoundException();
    const [related, sidebar] = await Promise.all([this.blog.related(post), this.sidebar()]);
    this.blog.incrementView(post.id);
    const { html, toc } = withTableOfContents(post.content);
    const crumbs: Crumb[] = [
      { name: 'Trang chủ', url: '/' },
      { name: 'Blog', url: '/blog' },
      ...(post.category ? [{ name: post.category.name, url: categoryPath(post.category.slug) }] : []),
      { name: post.title, url: postPath(post.slug) },
    ];
    const seo: Seo = {
      title: post.seoTitle ?? `${post.title} | Ngoại Hà Thành`,
      description: post.seoDescription ?? post.excerpt ?? excerptFrom(post.content),
      canonical: post.canonicalUrl ?? postPath(post.slug),
      image: post.ogImage ?? post.coverImage,
      type: 'article',
      robots: post.noindex ? 'noindex, follow' : undefined,
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
    };
    return {
      post,
      html,
      toc: toc.filter((item) => item.level === 2).length >= 2 ? toc : [],
      related,
      ...sidebar,
      navKey: 'blog',
      crumbs,
      seo,
      jsonld: [breadcrumbJsonLd(crumbs), articleJsonLd(post)],
    };
  }
}
