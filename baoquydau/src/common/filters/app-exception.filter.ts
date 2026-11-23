import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import type { Request, Response } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';
import { CustomLoggerService } from '../logger/custom-logger.service.js';

/**
 * Một chỗ xử lý lỗi cho cả 3 phần:
 *  - /api/*   → JSON { success: false, message, errors }
 *  - /admin/* → 401 về trang đăng nhập, lỗi khác hiện trang lỗi admin
 *  - còn lại  → 404 thử chuyển hướng slug cũ (301), không có thì trang 404 public
 */
@Catch()
@Injectable()
export class AppExceptionFilter implements ExceptionFilter {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: CustomLoggerService,
  ) {}

  async catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request>();
    const res = ctx.getResponse<Response>();
    if (res.headersSent) return;

    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const body = exception instanceof HttpException ? exception.getResponse() : undefined;
    const message =
      typeof body === 'object' && body && 'message' in body
        ? String(Array.isArray((body as { message: unknown }).message) ? (body as { message: string[] }).message[0] : (body as { message: unknown }).message)
        : status === 404
          ? 'Không tìm thấy trang'
          : status === 429
            ? 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút'
            : 'Có lỗi xảy ra, vui lòng thử lại';

    if (status >= 500) {
      this.logger.error(`${req.method} ${req.originalUrl}: ${exception instanceof Error ? exception.stack : String(exception)}`);
    }

    const path = req.path;
    if (path.startsWith('/api/')) {
      // Giữ các trường bổ sung do service gửi kèm (vd duplicateId khi trùng SĐT)
      const { statusCode: _s, error: _e, message: _m, success: _ok, ...extra } =
        typeof body === 'object' && body ? (body as Record<string, unknown>) : {};
      res.status(status).json({ success: false, message, ...extra });
      return;
    }

    if (path === '/admin' || path.startsWith('/admin/')) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      if (status === 401) {
        const next = req.method === 'GET' && path !== '/admin/login' ? `?next=${encodeURIComponent(req.originalUrl)}` : '';
        res.redirect(`/admin/login${next}`);
        return;
      }
      res.status(status).render(res.locals.me ? 'admin/error.njk' : 'admin/error-plain.njk', { status, message, title: `Lỗi ${status}` });
      return;
    }

    if (status === 404 && req.method === 'GET') {
      const redirect = await this.prisma.slugRedirect
        .findUnique({ where: { fromPath: path.replace(/\/+$/, '') || '/' } })
        .catch(() => null);
      if (redirect) {
        res.redirect(301, redirect.toPath);
        return;
      }
    }

    res.status(status).render('public/error.njk', {
      status,
      message: status === 404 ? 'Trang bạn tìm không tồn tại hoặc đã được chuyển đi.' : message,
      seo: { title: status === 404 ? 'Không tìm thấy trang' : 'Có lỗi xảy ra', robots: 'noindex, follow' },
    });
  }
}
