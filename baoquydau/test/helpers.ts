import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import argon2 from 'argon2';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/bootstrap.js';
import { PrismaService } from '../src/common/prisma/prisma.service.js';
import type { Role } from '../src/generated/prisma/client.js';

export const ORIGIN = 'http://127.0.0.1:3100';
export const PASSWORD = 'MatKhau@123';

export interface TelegramCall {
  method: string;
  body: Record<string, unknown>;
}

/** Hàm tự trả lời Telegram trong test: trả object JSON, ném lỗi (giả lỗi mạng) hoặc undefined (= thành công mặc định) */
export type TelegramResponder = (method: string, body: Record<string, unknown>) => unknown | Promise<unknown>;

/** Thay fetch: chặn mọi lời gọi Telegram, ghi lại để kiểm tra. Gán `.respond` để giả lập lỗi. */
export function stubTelegram(): TelegramCall[] & { respond?: TelegramResponder } {
  const calls: TelegramCall[] & { respond?: TelegramResponder } = [];
  let messageId = 1000;
  const realFetch = globalThis.fetch;
  vi.stubGlobal('fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.startsWith('https://api.telegram.org/')) {
      const method = url.split('/').pop()!;
      const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      calls.push({ method, body });
      const custom = calls.respond ? await calls.respond(method, body) : undefined;
      const payload = custom ?? { ok: true, result: method === 'sendMessage' ? { message_id: ++messageId } : true };
      return new Response(JSON.stringify(payload), { headers: { 'Content-Type': 'application/json' } });
    }
    return realFetch(input, init);
  });
  return calls;
}

export async function createApp() {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ logger: ['error'] });
  configureApp(app);
  await app.init();
  return { app, prisma: app.get(PrismaService) };
}

/** Xoá sạch dữ liệu DB test (bảng con trước, bảng cha sau để không vướng khoá ngoại) */
export async function resetDb(prisma: PrismaService) {
  await prisma.$transaction([
    prisma.auditLog.deleteMany(),
    prisma.telegramOutbox.deleteMany(),
    prisma.visitStatusLog.deleteMany(),
    prisma.payment.deleteMany(),
    prisma.visitItem.deleteMany(),
    prisma.visit.deleteMany(),
    prisma.customer.deleteMany(),
    prisma.service.deleteMany(),
    prisma.postTag.deleteMany(),
    prisma.post.deleteMany(),
    prisma.tag.deleteMany(),
    prisma.category.deleteMany(),
    prisma.slugRedirect.deleteMany(),
    prisma.faq.deleteMany(),
    prisma.servicePage.deleteMany(),
    prisma.dailyCounter.deleteMany(),
    prisma.user.deleteMany(),
  ]);
}

export async function createUser(prisma: PrismaService, role: Role, email: string) {
  return prisma.user.create({ data: { email, fullName: `Test ${role}`, role, passwordHash: await argon2.hash(PASSWORD) } });
}

/** Đăng nhập, trả agent giữ cookie phiên */
export async function login(app: NestExpressApplication, email: string) {
  const agent = request.agent(app.getHttpServer());
  await agent.post('/api/auth/login').set('Origin', ORIGIN).send({ email, password: PASSWORD }).expect(200);
  return agent;
}

/** Chờ các tác vụ chạy nền (flush outbox, refresh tin) hoàn tất */
export const settle = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms));
