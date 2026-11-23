import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { randomBytes } from 'node:crypto';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { isProd } from './config/env.js';
import { PUBLIC_DIR, setupViews } from './common/view/nunjucks.js';
import { originCheck, viewLocals } from './common/middleware/security.middleware.js';

/** Cấu hình dùng chung cho main.ts và test e2e */
export function configureApp(app: NestExpressApplication) {
  app.set('trust proxy', 1); // chạy sau Caddy: lấy đúng IP khách
  app.disable('x-powered-by');

  // Mỗi request 1 nonce ngẫu nhiên: chỉ thẻ <script nonce="…"> do template của mình in ra mới được chạy (không cần 'unsafe-inline')
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.locals.cspNonce = randomBytes(16).toString('base64');
    next();
  });
  const nonce = (_req: unknown, res: unknown) => `'nonce-${(res as Response).locals.cspNonce}'`;

  const directives = {
    'script-src': ["'self'", nonce, 'https://analytics.tiktok.com', 'https://*.tiktok.com'],
    'connect-src': ["'self'", 'https://*.tiktok.com', 'https://*.tiktokw.us'],
    'img-src': ["'self'", 'data:', 'blob:', 'https:'],
    'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
    'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'],
    'frame-src': ['https://www.google.com', 'https://www.youtube.com', 'https://www.youtube-nocookie.com'],
    'upgrade-insecure-requests': isProd ? [] : null,
  };
  const publicHelmet = helmet({ contentSecurityPolicy: { useDefaults: true, directives }, crossOriginEmbedderPolicy: false });
  // JS của template Sneat (bản free) được build dạng dev, chạy bằng eval → chỉ trang /admin được phép unsafe-eval
  const adminHelmet = helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: { ...directives, 'script-src': ["'self'", nonce, "'unsafe-eval'"] },
    },
    crossOriginEmbedderPolicy: false,
  });
  app.use((req: Request, res: Response, next: NextFunction) =>
    req.path === '/admin' || req.path.startsWith('/admin/') ? adminHelmet(req, res, next) : publicHelmet(req, res, next),
  );
  app.use(compression());
  app.use(cookieParser());
  app.use(viewLocals);
  app.use(originCheck);

  app.useStaticAssets(PUBLIC_DIR, {
    index: false,
    redirect: false, // không tự chuyển /admin → /admin/ vì đã có thư mục public/admin
    dotfiles: 'ignore',
    maxAge: isProd ? '7d' : 0,
    setHeaders: (res, filePath) => {
      if (/[\\/]uploads[\\/]/.test(filePath)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    },
  });
  setupViews(app);
  app.enableShutdownHooks();
}
