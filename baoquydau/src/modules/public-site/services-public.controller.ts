import { Controller, Get, NotFoundException, Param, Render, Res } from '@nestjs/common';
import type { Response } from 'express';
import { FaqService } from '../faq/services/faq.service.js';
import { BlogPublicService } from '../blog/services/blog-public.service.js';
import { ServicePagesService } from '../services/services/service-pages.service.js';
import { getNavServices, servicePath } from '../services/service-nav.store.js';
import { CIRCUMCISION_SLUG, KNOWLEDGE_PAGES, SITE } from '../../config/site.js';
import { excerptFrom } from '../../common/utils/sanitize.js';
import { formatPhone } from '../../common/utils/phone.js';
import { CIRCUMCISION_SUBPAGES, PAGES } from './pages.js';
import { pageView } from './public-pages.controller.js';
import { breadcrumbJsonLd, faqJsonLd, serviceJsonLd, withTableOfContents, type Crumb, type Seo } from './seo.js';

const SERVICES_CRUMB: Crumb = { name: 'Dịch vụ', url: '/dich-vu' };

@Controller('dich-vu')
export class ServicesPublicController {
  constructor(
    private readonly services: ServicePagesService,
    private readonly faqs: FaqService,
    private readonly blog: BlogPublicService,
  ) {}

  @Get()
  @Render('public/services/index.njk')
  async index() {
    return pageView(PAGES['dich-vu'], { services: await this.services.listVisible() });
  }

  /** Trang con thiết kế riêng của cắt bao quy đầu: /dich-vu/cat-bao-quy-dau/dau-hieu … */
  @Get(`${CIRCUMCISION_SLUG}/:sub`)
  async circumcisionSubpage(@Param('sub') sub: string, @Res() res: Response) {
    const page = CIRCUMCISION_SUBPAGES.find((p) => p.key === sub);
    const service = page && (await this.services.bySlug(CIRCUMCISION_SLUG));
    if (!page || !service) throw new NotFoundException();
    const faqs = await this.faqs.forService(service.id, 6);
    // Mỗi trang con 1 template riêng → render thủ công
    res.render(
      page.template,
      pageView(page, { faqs, service, bookingService: bookingOf(service) }, [], [SERVICES_CRUMB, { name: service.name, url: servicePath(service.slug) }]),
    );
  }

  @Get(':slug')
  @Render('public/services/show.njk')
  async show(@Param('slug') slug: string) {
    const service = await this.services.bySlug(slug);
    if (!service) throw new NotFoundException();
    const [faqs, related] = await Promise.all([this.faqs.forService(service.id), this.blog.byService(service.id, 3)]);
    const { html, toc } = withTableOfContents(service.content);
    const path = servicePath(service.slug);
    const description = service.seoDescription ?? service.heroLead ?? excerptFrom(service.content);
    const crumbs: Crumb[] = [{ name: 'Trang chủ', url: '/' }, SERVICES_CRUMB, { name: service.name, url: path }];
    const seo: Seo = {
      title: service.seoTitle ?? `${service.name} Ninh Bình | ${SITE.shortName}`,
      description,
      canonical: path,
      image: service.ogImage ?? service.coverImage,
      robots: service.noindex ? 'noindex, follow' : undefined,
      modifiedTime: service.updatedAt,
    };
    const hotline = service.hotline ?? SITE.hotline;
    return {
      service,
      html,
      toc: toc.filter((item) => item.level === 2).length >= 3 ? toc.filter((item) => item.level === 2) : [],
      faqs,
      related,
      subpages: service.slug === CIRCUMCISION_SLUG ? KNOWLEDGE_PAGES : [],
      otherServices: getNavServices().filter((s) => s.slug !== service.slug),
      hotline,
      hotlineText: formatPhone(hotline),
      bookingService: bookingOf(service),
      navKey: 'dich-vu',
      crumbs,
      seo,
      jsonld: [
        breadcrumbJsonLd(crumbs),
        serviceJsonLd({ ...service, description, image: service.ogImage ?? service.coverImage }),
        ...(faqs.length ? [faqJsonLd(faqs)] : []),
      ],
    };
  }
}

/** Form đặt lịch trên trang dịch vụ: chọn sẵn dịch vụ + các vấn đề riêng của dịch vụ */
function bookingOf(service: { slug: string; name: string; concernList: string[] }) {
  return { slug: service.slug, name: service.name, concerns: service.concernList };
}
