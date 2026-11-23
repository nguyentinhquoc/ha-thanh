import { Controller, Get, Header } from '@nestjs/common';
import { BlogPublicService } from '../blog/services/blog-public.service.js';
import { categoryPath, postPath, tagPath } from '../blog/blog-paths.js';
import { absoluteUrl } from '../../common/view/nunjucks.js';
import { escapeHtml } from '../../common/utils/sanitize.js';
import { isProd } from '../../config/env.js';
import { CIRCUMCISION_SUBPAGES, PAGES } from './pages.js';
import { ServicePagesService } from '../services/services/service-pages.service.js';
import { servicePath } from '../services/service-nav.store.js';

const PRIORITY: Record<string, string> = { home: '1.0', 'dich-vu': '0.9', 'lien-he': '0.9', 'chi-phi': '0.9' };

@Controller()
export class SeoFilesController {
  constructor(
    private readonly blog: BlogPublicService,
    private readonly services: ServicePagesService,
  ) {}

  @Get('sitemap.xml')
  @Header('Content-Type', 'application/xml; charset=utf-8')
  @Header('Cache-Control', 'public, max-age=3600')
  async sitemap() {
    const [{ posts, categories, tags }, services] = await Promise.all([this.blog.sitemap(), this.services.listVisible()]);
    const latest = posts[0]?.updatedAt;
    const entries: Array<{ loc: string; lastmod?: Date; priority: string }> = [
      ...Object.values(PAGES).map((page) => ({ loc: page.path, priority: PRIORITY[page.key] ?? '0.8' })),
      ...services.filter((s) => !s.noindex).map((s) => ({ loc: servicePath(s.slug), lastmod: s.updatedAt, priority: '0.9' })),
      ...(services.some((s) => s.slug === 'cat-bao-quy-dau') ? CIRCUMCISION_SUBPAGES.map((page) => ({ loc: page.path, priority: '0.7' })) : []),
      { loc: '/blog', lastmod: latest, priority: '0.8' },
      ...posts.map((p) => ({ loc: postPath(p.slug), lastmod: p.updatedAt, priority: '0.7' })),
      ...categories.map((c) => ({ loc: categoryPath(c.slug), lastmod: c.updatedAt, priority: '0.5' })),
      ...tags.map((t) => ({ loc: tagPath(t.slug), lastmod: t.updatedAt, priority: '0.3' })),
    ];
    const urls = entries
      .map(
        (e) =>
          `  <url><loc>${escapeHtml(absoluteUrl(e.loc))}</loc>${e.lastmod ? `<lastmod>${e.lastmod.toISOString()}</lastmod>` : ''}<priority>${e.priority}</priority></url>`,
      )
      .join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  }

  @Get('robots.txt')
  @Header('Content-Type', 'text/plain; charset=utf-8')
  robots() {
    // Môi trường dev/staging: chặn toàn bộ để không bị index nhầm
    if (!isProd) return 'User-agent: *\nDisallow: /\n';
    return ['User-agent: *', 'Disallow: /admin', 'Disallow: /api/', 'Disallow: /blog?q=', '', `Sitemap: ${absoluteUrl('/sitemap.xml')}`, ''].join('\n');
  }
}
