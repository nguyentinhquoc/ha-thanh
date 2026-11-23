import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Role } from '../../generated/prisma/client.js';
import type { AppRequest, AuthUser } from './auth.types.js';

export const ROLES_KEY = 'roles';

/** Giới hạn vai trò được vào (không gắn = mọi tài khoản đã đăng nhập) */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser | undefined => ctx.switchToHttp().getRequest<AppRequest>().user,
);
