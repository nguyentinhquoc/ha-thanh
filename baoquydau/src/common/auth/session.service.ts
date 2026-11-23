import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { CookieOptions, Response } from 'express';
import { env, isProd } from '../../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SESSION_COOKIE, type AuthUser } from './auth.types.js';

interface SessionPayload {
  sub: string;
  tv: number;
}

/** Phiên đăng nhập admin: JWT trong cookie httpOnly, kiểm tra lại tài khoản mỗi request */
@Injectable()
export class SessionService {
  private readonly jwt = new JwtService({ secret: env.JWT_SECRET });

  constructor(private readonly prisma: PrismaService) {}

  private cookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: isProd,
      sameSite: 'strict',
      path: '/',
      maxAge: env.SESSION_HOURS * 3600 * 1000,
    };
  }

  async issue(res: Response, user: { id: string; tokenVersion: number }) {
    const token = await this.jwt.signAsync({ sub: user.id, tv: user.tokenVersion } satisfies SessionPayload, {
      expiresIn: `${env.SESSION_HOURS}h`,
    });
    res.cookie(SESSION_COOKIE, token, this.cookieOptions());
  }

  clear(res: Response) {
    res.clearCookie(SESSION_COOKIE, { ...this.cookieOptions(), maxAge: undefined });
  }

  /** Trả người dùng nếu cookie hợp lệ, tài khoản còn hoạt động và chưa bị đổi mật khẩu/khoá */
  async verify(token: string | undefined): Promise<AuthUser | null> {
    if (!token) return null;
    try {
      const payload = await this.jwt.verifyAsync<SessionPayload>(token);
      const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
      if (!user || !user.isActive || user.tokenVersion !== payload.tv) return null;
      return { id: user.id, email: user.email, fullName: user.fullName, role: user.role };
    } catch {
      return null;
    }
  }
}
