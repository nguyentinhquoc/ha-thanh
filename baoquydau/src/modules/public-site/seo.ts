import { SITE } from '../../config/site.js';
import { absoluteUrl } from '../../common/view/nunjucks.js';
import { stripHtml } from '../../common/utils/sanitize.js';
import { slugify } from '../../common/utils/slugify.js';

export interface Seo {
  title: string;
  description?: string;
  /** Đường dẫn (tương đối hoặc tuyệt đối); layout đổi sang URL tuyệt đối */
  canonical?: string;
  image?: string | null;
  type?: 'website' | 'article';
  robots?: string;
  prev?: string | null;
  next?: string | null;
  publishedTime?: Date | null;
  modifiedTime?: Date | null;
}

export interface Crumb {
  name: string;
  url: string;
}

export interface StaticPage {
  key: string;
  path: string;
  template: string;
  navKey: string;
  h1: string;
  /** Nhãn ngắn cho breadcrumb (mặc định = h1) */
  crumb?: string;
  lead?: string;
  seo: Seo;
}

/** Phòng khám (kèm danh sách dịch vụ nếu có, dùng ở trang chủ / giới thiệu / liên hệ) */
export function clinicJsonLd(services: Array<{ name: string; slug: string; schemaType?: string }> = []) {
  return {
    '@context': 'https://schema.org',
    '@type': 'MedicalClinic',
    '@id': `${absoluteUrl('/')}#clinic`,
    name: SITE.name,
    slogan: SITE.slogan,
    url: absoluteUrl('/'),
    logo: absoluteUrl(SITE.logo),
    image: absoluteUrl(SITE.ogImage),
    telephone: '+84' + SITE.hotline.slice(1),
    email: SITE.email,
    medicalSpecialty: ['Urologic', 'Surgical'],
    address: {
      '@type': 'PostalAddress',
      streetAddress: SITE.streetAddress,
      addressLocality: SITE.locality,
      addressCountry: 'VN',
    },
    openingHoursSpecification: [
      { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '08:00', closes: '22:00' },
      { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Saturday', 'Sunday'], opens: '08:00', closes: '21:00' },
    ],
    sameAs: [SITE.facebook],
    ...(services.length
      ? {
          availableService: services.map((service) => ({
            '@type': service.schemaType ?? 'MedicalProcedure',
            name: service.name,
            url: absoluteUrl(`/dich-vu/${service.slug}`),
          })),
        }
      : {}),
  };
}

/** Trang dịch vụ: MedicalWebPage nói về 1 thủ thuật / liệu pháp, do phòng khám cung cấp */
export function serviceJsonLd(service: {
  name: string;
  slug: string;
  schemaType: string;
  description: string;
  image: string | null;
  updatedAt: Date;
}) {
  const url = absoluteUrl(`/dich-vu/${service.slug}`);
  return {
    '@context': 'https://schema.org',
    '@type': 'MedicalWebPage',
    '@id': `${url}#page`,
    url,
    name: service.name,
    description: service.description,
    inLanguage: 'vi',
    dateModified: service.updatedAt.toISOString(),
    image: absoluteUrl(service.image ?? SITE.ogImage),
    about: { '@type': service.schemaType, name: service.name, description: service.description },
    publisher: { '@type': 'MedicalClinic', '@id': `${absoluteUrl('/')}#clinic`, name: SITE.name, telephone: '+84' + SITE.hotline.slice(1) },
  };
}

export function breadcrumbJsonLd(crumbs: Crumb[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.url),
    })),
  };
}

export function faqJsonLd(faqs: Array<{ question: string; answer: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: { '@type': 'Answer', text: stripHtml(faq.answer) },
    })),
  };
}

export function articleJsonLd(post: {
  title: string;
  seoDescription: string | null;
  excerpt: string | null;
  slug: string;
  coverImage: string | null;
  ogImage: string | null;
  publishedAt: Date | null;
  updatedAt: Date;
  author: { fullName: string } | null;
  category: { name: string } | null;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title.slice(0, 110),
    description: post.seoDescription ?? post.excerpt ?? undefined,
    image: absoluteUrl(post.ogImage ?? post.coverImage ?? SITE.ogImage),
    datePublished: post.publishedAt?.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    articleSection: post.category?.name,
    mainEntityOfPage: absoluteUrl(`/blog/${post.slug}`),
    author: post.author ? { '@type': 'Person', name: post.author.fullName } : { '@type': 'Organization', name: SITE.name },
    publisher: { '@type': 'Organization', name: SITE.name, logo: { '@type': 'ImageObject', url: absoluteUrl(SITE.logo) } },
  };
}

/**
 * Gắn id cho các thẻ h2/h3 trong bài để làm mục lục (TOC) và link neo.
 * HTML đầu vào đã được sanitize khi lưu.
 */
export function withTableOfContents(html: string): { html: string; toc: Array<{ id: string; text: string; level: number }> } {
  const toc: Array<{ id: string; text: string; level: number }> = [];
  const used = new Set<string>();
  const output = html.replace(/<h([23])([^>]*)>([\s\S]*?)<\/h\1>/gi, (match, level: string, attrs: string, inner: string) => {
    const text = stripHtml(inner);
    if (!text) return match;
    const existing = /\sid="([^"]+)"/i.exec(attrs)?.[1];
    let id = existing ?? (slugify(text, 60) || `muc-${toc.length + 1}`);
    if (!existing) {
      let n = 2;
      const base = id;
      while (used.has(id)) id = `${base}-${n++}`;
    }
    used.add(id);
    toc.push({ id, text, level: Number(level) });
    return existing ? match : `<h${level}${attrs} id="${id}">${inner}</h${level}>`;
  });
  return { html: output, toc };
}
