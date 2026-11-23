import { Controller, Get, Redirect, Render } from '@nestjs/common';
import { FaqService } from '../faq/services/faq.service.js';
import { BlogPublicService } from '../blog/services/blog-public.service.js';
import { ServicePagesService } from '../services/services/service-pages.service.js';
import { KNOWLEDGE_PAGES } from '../../config/site.js';
import { PAGES } from './pages.js';
import { breadcrumbJsonLd, clinicJsonLd, faqJsonLd, type Crumb, type StaticPage } from './seo.js';

export function pageView(page: StaticPage, extra: Record<string, unknown> = {}, jsonld: object[] = [], parents: Crumb[] = []) {
  const crumbs: Crumb[] =
    page.key === 'home' ? [] : [{ name: 'Trang chủ', url: '/' }, ...parents, { name: page.crumb ?? page.h1, url: page.path }];
  return {
    page,
    navKey: page.navKey,
    seo: { ...page.seo, canonical: page.path },
    crumbs,
    jsonld: [...(crumbs.length ? [breadcrumbJsonLd(crumbs)] : []), ...jsonld],
    ...extra,
  };
}

/** Các trang chung của website phòng khám, render phía server cho SEO */
@Controller()
export class PublicPagesController {
  constructor(
    private readonly faqs: FaqService,
    private readonly blog: BlogPublicService,
    private readonly services: ServicePagesService,
  ) {}

  @Get()
  @Render('public/home.njk')
  async home() {
    const [faqs, posts, services] = await Promise.all([this.faqs.featured(), this.blog.latest(3), this.services.listVisible()]);
    return pageView(PAGES.home, { faqs, posts, services: services.filter((s) => s.showOnHome) }, [clinicJsonLd(services)]);
  }

  /** Đường dẫn của landing page tĩnh cũ */
  @Get('index.html')
  @Redirect('/', 301)
  legacyIndex() {
    return undefined;
  }

  @Get('gioi-thieu')
  @Render('public/gioi-thieu.njk')
  async about() {
    return pageView(PAGES['gioi-thieu'], {}, [clinicJsonLd(await this.services.listVisible())]);
  }

  @Get('chi-phi')
  @Render('public/chi-phi.njk')
  async pricing() {
    const services = await this.services.listVisible();
    return pageView(PAGES['chi-phi'], { services: services.filter((s) => s.priceList.length) });
  }

  @Get('hoi-dap')
  @Render('public/hoi-dap.njk')
  async faq() {
    const { all, groups } = await this.faqs.groupedByService();
    return pageView(PAGES['hoi-dap'], { groups, faqs: all }, all.length ? [faqJsonLd(all)] : []);
  }

  @Get('lien-he')
  @Render('public/lien-he.njk')
  async contact() {
    return pageView(PAGES['lien-he'], {}, [clinicJsonLd(await this.services.listVisible())]);
  }

  // 4 trang kiến thức cũ đã thành trang con của dịch vụ cắt bao quy đầu
  @Get(KNOWLEDGE_PAGES[0].legacy)
  @Redirect(KNOWLEDGE_PAGES[0].href, 301)
  legacySigns() {
    return undefined;
  }

  @Get(KNOWLEDGE_PAGES[1].legacy)
  @Redirect(KNOWLEDGE_PAGES[1].href, 301)
  legacyBenefits() {
    return undefined;
  }

  @Get(KNOWLEDGE_PAGES[2].legacy)
  @Redirect(KNOWLEDGE_PAGES[2].href, 301)
  legacyProcess() {
    return undefined;
  }

  @Get(KNOWLEDGE_PAGES[3].legacy)
  @Redirect(KNOWLEDGE_PAGES[3].href, 301)
  legacyAftercare() {
    return undefined;
  }
}
