import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '../../generated/prisma/client.js';
import { SessionService } from './session.service.js';
import { ROLES_KEY } from './roles.decorator.js';
import { SESSION_COOKIE, type AppRequest } from './auth.types.js';

/**
 * Bắt buộc đăng nhập admin + đúng vai trò.
 * Trang HTML bị chặn sẽ được AppExceptionFilter chuyển về trang đăng nhập / trang 403.
 */
@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(
    private readonly sessions: SessionService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AppRequest>();
    const user = await this.sessions.verify(req.cookies?.[SESSION_COOKIE]);
    if (!user) throw new UnauthorizedException({ success: false, message: 'Phiên đăng nhập đã hết hạn' });
    req.user = user;
    // Mọi view admin đều có biến `me` (sidebar, navbar, ẩn/hiện theo quyền)
    context.switchToHttp().getResponse<{ locals: Record<string, unknown> }>().locals.me = user;

    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (roles?.length && !roles.includes(user.role)) {
      throw new ForbiddenException({ success: false, message: 'Tài khoản của bạn không có quyền thực hiện thao tác này' });
    }
    return true;
  }
}
