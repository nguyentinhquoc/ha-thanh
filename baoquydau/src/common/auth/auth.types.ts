import type { Request } from 'express';
import type { Role } from '../../generated/prisma/client.js';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
}

export interface AppRequest extends Request {
  user?: AuthUser;
}

/** Người thực hiện thao tác (để ghi nhật ký) */
export interface Actor {
  userId?: string;
  name: string;
  ip?: string;
}

export function actorOf(req: AppRequest): Actor {
  return { userId: req.user?.id, name: req.user?.fullName ?? 'Hệ thống', ip: req.ip };
}

export const SESSION_COOKIE = 'ht_admin';
