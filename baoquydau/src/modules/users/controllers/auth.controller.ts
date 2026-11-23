import { Body, Controller, Get, HttpCode, Post, Query, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { SessionService } from '../../../common/auth/session.service.js';
import { SESSION_COOKIE, type AppRequest } from '../../../common/auth/auth.types.js';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js';
import { UsersService, homeFor } from '../services/users.service.js';
import { loginSchema, type LoginDto } from '../dto/user.dto.js';

/** Chỉ cho phép quay lại đường dẫn nội bộ trong /admin (chống open redirect) */
function safeNext(next: string | undefined): string | undefined {
  return next && /^\/admin(\/[\w\-/?=&%.]*)?$/.test(next) && !next.startsWith('//') ? next : undefined;
}

@Controller()
export class AuthController {
  constructor(
    private readonly users: UsersService,
    private readonly sessions: SessionService,
  ) {}

  @Get('admin/login')
  async loginPage(@Req() req: AppRequest, @Res() res: Response, @Query('next') next?: string) {
    const user = await this.sessions.verify(req.cookies?.[SESSION_COOKIE]);
    if (user) return res.redirect(safeNext(next) ?? homeFor(user.role));
    return res.render('admin/login.njk', { next: safeNext(next) ?? '' });
  }

  @Post('api/auth/login')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async login(@Body(new ZodValidationPipe(loginSchema)) dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const user = await this.users.login(dto);
    await this.sessions.issue(res, user);
    return { success: true, data: { redirect: safeNext(dto.next) ?? homeFor(user.role) } };
  }

  @Post('api/auth/logout')
  @HttpCode(200)
  logout(@Res({ passthrough: true }) res: Response) {
    this.sessions.clear(res);
    return { success: true, data: { redirect: '/admin/login' } };
  }
}

