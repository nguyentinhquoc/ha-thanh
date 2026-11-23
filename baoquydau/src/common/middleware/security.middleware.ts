import type { NextFunction, Request, Response } from 'express';
import { env } from '../../config/env.js';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const appHost = new URL(env.APP_URL).host;

/**
 * Chống CSRF cho API admin: request ghi phải đến từ chính site (header Origin/Referer cùng host).
 * Cookie phiên đã là SameSite=Strict, đây là lớp bảo vệ thứ hai.
 */
export function originCheck(req: Request, res: Response, next: NextFunction) {
  const guarded = req.path.startsWith('/api/admin/') || req.path.startsWith('/api/auth/');
  if (!guarded || !UNSAFE_METHODS.has(req.method)) return next();

  const source = req.get('origin') ?? req.get('referer');
  let host: string | null = null;
  try {
    host = source ? new URL(source).host : null;
  } catch {
    host = null;
  }
  if (host && (host === appHost || host === req.get('host'))) return next();
  res.status(403).json({ success: false, message: 'Yêu cầu không hợp lệ (sai nguồn gửi)' });
}

/** Biến dùng chung cho mọi view + chặn index trang admin */
export function viewLocals(req: Request, res: Response, next: NextFunction) {
  res.locals.currentPath = req.path;
  if (req.path === '/admin' || req.path.startsWith('/admin/')) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Cache-Control', 'no-store');
  }
  next();
}
