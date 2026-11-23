import path from 'node:path';
import nunjucks from 'nunjucks';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { env, isProd } from '../../config/env.js';
import { KNOWLEDGE_PAGES, NAV, SITE } from '../../config/site.js';
import { getNavServices } from '../../modules/services/service-nav.store.js';
import { formatDateOnly, formatVn, vnNow } from '../utils/vn-time.js';
import { formatMoney } from '../utils/money.js';
import { formatPhone } from '../utils/phone.js';
import { pageUrl, pageWindow } from '../utils/paginate.js';
import {
  PAYMENT_METHOD,
  ROLE_LABEL,
  STATUS_ORDER,
  STATUS_TRANSITIONS,
  VISIT_SOURCE,
  VISIT_STATUS,
} from '../../modules/clinic/visit-status.js';

export const ROOT_DIR = process.cwd();
export const VIEWS_DIR = path.join(ROOT_DIR, 'views');
export const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

/** Đổi đường dẫn tương đối thành URL tuyệt đối (canonical, og:image, sitemap) */
export function absoluteUrl(url: string | null | undefined): string {
  if (!url) return env.APP_URL;
  if (/^https?:\/\//i.test(url)) return url;
  return env.APP_URL + (url.startsWith('/') ? url : `/${url}`);
}

/** JSON an toàn để nhúng trong <script type="application/ld+json"> */
export function safeJson(value: unknown): string {
  return JSON.stringify(value ?? null)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function createNunjucksEnv(express?: unknown): nunjucks.Environment {
  const njk = nunjucks.configure(VIEWS_DIR, {
    autoescape: true,
    express: express as object | undefined,
    noCache: !isProd,
    throwOnUndefined: false,
    trimBlocks: true,
    lstripBlocks: true,
  });

  njk.addFilter('vnDate', (date: Date | string | null, pattern?: string) => formatVn(date, pattern));
  njk.addFilter('dateOnly', (date: Date | string | null, pattern?: string) => formatDateOnly(date, pattern));
  njk.addFilter('isoDate', (date: Date | string | null) => (date ? new Date(date).toISOString() : ''));
  njk.addFilter('money', (amount: number | null, withUnit = true) => formatMoney(amount, withUnit));
  njk.addFilter('phone', (phone: string | null) => formatPhone(phone));
  njk.addFilter('absUrl', (url: string | null) => absoluteUrl(url));
  njk.addFilter('jsonld', (value: unknown) => new nunjucks.runtime.SafeString(safeJson(value)));
  njk.addFilter('statusLabel', (status: keyof typeof VISIT_STATUS) => VISIT_STATUS[status]?.label ?? status);
  njk.addFilter('statusColor', (status: keyof typeof VISIT_STATUS) => VISIT_STATUS[status]?.color ?? 'secondary');
  njk.addFilter('statusIcon', (status: keyof typeof VISIT_STATUS) => VISIT_STATUS[status]?.icon ?? 'bx-circle');
  njk.addFilter('sourceLabel', (source: keyof typeof VISIT_SOURCE) => VISIT_SOURCE[source] ?? source);
  njk.addFilter('methodLabel', (method: keyof typeof PAYMENT_METHOD) => PAYMENT_METHOD[method] ?? method);
  njk.addFilter('roleLabel', (role: keyof typeof ROLE_LABEL) => ROLE_LABEL[role] ?? role);
  njk.addFilter('pageUrl', (page: number, basePath: string, query: Record<string, unknown>) =>
    pageUrl(basePath, query ?? {}, page),
  );

  njk.addGlobal('site', SITE);
  njk.addGlobal('nav', NAV);
  njk.addGlobal('knowledgePages', KNOWLEDGE_PAGES);
  // Danh sách dịch vụ đang hiển thị (menu, footer, form đặt lịch) – đọc từ bộ nhớ đệm, không truy vấn DB
  njk.addGlobal('navServices', () => getNavServices());
  njk.addGlobal('appUrl', env.APP_URL);
  njk.addGlobal('isProd', isProd);
  njk.addGlobal('assetVersion', isProd ? String(Date.now()).slice(-8) : 'dev');
  njk.addGlobal('currentYear', () => vnNow().year());
  njk.addGlobal('pageWindow', pageWindow);
  njk.addGlobal('VISIT_STATUS', VISIT_STATUS);
  njk.addGlobal('STATUS_ORDER', STATUS_ORDER);
  njk.addGlobal('STATUS_TRANSITIONS', STATUS_TRANSITIONS);
  njk.addGlobal('VISIT_SOURCE', VISIT_SOURCE);
  njk.addGlobal('PAYMENT_METHOD', PAYMENT_METHOD);
  njk.addGlobal('ROLE_LABEL', ROLE_LABEL);
  return njk;
}

export function setupViews(app: NestExpressApplication) {
  createNunjucksEnv(app.getHttpAdapter().getInstance());
  app.setBaseViewsDir(VIEWS_DIR);
  app.setViewEngine('njk');
}
