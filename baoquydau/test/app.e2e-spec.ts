import request from 'supertest';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type TestAgent from 'supertest/lib/agent.js';
import type { PrismaService } from '../src/common/prisma/prisma.service.js';
import { ReportService } from '../src/modules/clinic/services/report.service.js';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { OutboxService } from '../src/modules/telegram/outbox.service.js';
import { PUBLIC_DIR } from '../src/common/view/nunjucks.js';
import { ServicePagesService } from '../src/modules/services/services/service-pages.service.js';
import { createApp, createUser, login, ORIGIN, resetDb, settle, stubTelegram, type TelegramCall } from './helpers.js';

let app: NestExpressApplication;
let prisma: PrismaService;
let telegram: TelegramCall[];
let admin: TestAgent;
let editor: TestAgent;
let receptionist: TestAgent;

const http = () => request(app.getHttpServer());
/** Menu dịch vụ được cache trong bộ nhớ: nạp lại sau khi sửa DB trực tiếp */
const refreshNav = () => app.get(ServicePagesService).refreshNav();
/** Tạo trang dịch vụ thẳng trong DB (dữ liệu tối thiểu) */
async function createServicePage(name: string, slug: string) {
  const page = await prisma.servicePage.create({ data: { name, slug, heroTitle: `${name} tại Ninh Bình`, content: '<p>Nội dung</p>' } });
  await refreshNav();
  return page;
}

beforeAll(async () => {
  telegram = stubTelegram();
  ({ app, prisma } = await createApp());
  await resetDb(prisma);
  await refreshNav();
  await createUser(prisma, 'ADMIN', 'admin@test.vn');
  await createUser(prisma, 'EDITOR', 'editor@test.vn');
  await createUser(prisma, 'RECEPTIONIST', 'letan@test.vn');
  admin = await login(app, 'admin@test.vn');
  editor = await login(app, 'editor@test.vn');
  receptionist = await login(app, 'letan@test.vn');
});

afterAll(async () => {
  await settle();
  await app.close();
  vi.unstubAllGlobals();
});

describe('Trang public', () => {
  it.each(['/', '/gioi-thieu', '/dich-vu', '/chi-phi', '/hoi-dap', '/lien-he', '/blog'])('%s trả 200, có canonical và đúng 1 h1', async (path) => {
    const res = await http().get(path).expect(200);
    expect(res.text).toContain('<link rel="canonical"');
    expect(res.text.match(/<h1[\s>]/g)).toHaveLength(1);
  });

  it('trang không tồn tại trả 404 có giao diện', async () => {
    const res = await http().get('/khong-co-trang-nay').expect(404);
    expect(res.text).toContain('Không tìm thấy trang');
  });

  it('môi trường không phải production thì robots chặn index', async () => {
    const res = await http().get('/robots.txt').expect(200);
    expect(res.text).toContain('Disallow: /');
  });
});

describe('Đặt lịch từ website → lượt khám + Telegram', () => {
  it('dữ liệu sai trả lỗi theo từng trường', async () => {
    const res = await http().post('/api/bookings').send({ ho_ten: 'A', so_dien_thoai: '123' }).expect(400);
    expect(Object.keys(res.body.errors).sort()).toEqual(['ho_ten', 'so_dien_thoai']);
  });

  it('ô bẫy bot có dữ liệu: trả thành công giả, không lưu', async () => {
    await http().post('/api/bookings').send({ ho_ten: 'Bot Spam', so_dien_thoai: '0911111111', website: 'http://spam' }).expect(200);
    expect(await prisma.visit.count()).toBe(0);
  });

  it('booking hợp lệ: tạo khách + lượt khám NEW + gửi tin có nút bấm', async () => {
    const res = await http()
      .post('/api/bookings')
      .send({
        ho_ten: 'Nguyễn Văn Test',
        so_dien_thoai: '+84 912 345 678',
        van_de: 'Hẹp bao quy đầu',
        ngay_hen: '2026-12-01',
        ghi_chu: 'Gọi sau 17h',
        trang: 'https://example.vn/?utm_source=tiktok&utm_medium=cpc',
      })
      .expect(200);
    expect(res.body.data.code).toMatch(/^HT-\d{6}-001$/);

    const visit = await prisma.visit.findFirstOrThrow({ include: { customer: true } });
    expect(visit).toMatchObject({ status: 'NEW', source: 'WEB', utmSource: 'tiktok', utmMedium: 'cpc' });
    expect(visit.customer.phone).toBe('0912345678');

    await settle();
    const sent = telegram.filter((c) => c.method === 'sendMessage');
    expect(sent).toHaveLength(1);
    expect(sent[0].body.chat_id).toBe('-100111');
    expect(String(sent[0].body.text)).toContain('Nguyễn Văn Test');
    expect(JSON.stringify(sent[0].body.reply_markup)).toContain(`v:${visit.id}:CONTACTED`);
    const outbox = await prisma.telegramOutbox.findFirstOrThrow({ where: { visitId: visit.id } });
    expect(outbox).toMatchObject({ status: 'SENT', attempts: 1 });
  });

  it('khách cũ đặt lại (chọn dịch vụ): cùng hồ sơ, ghi dịch vụ, tin báo "Khách cũ" + tên dịch vụ', async () => {
    const service = await createServicePage('Bó bột e2e', 'bo-bot-e2e');
    const res = await http().post('/api/bookings').send({ ho_ten: 'Nguyễn Văn Test', so_dien_thoai: '0912345678', dich_vu: 'bo-bot-e2e' }).expect(200);
    expect(await prisma.customer.count()).toBe(1);
    expect(await prisma.visit.count()).toBe(2);
    const visit = await prisma.visit.findUniqueOrThrow({ where: { code: res.body.data.code } });
    // Không chọn vấn đề → vấn đề = tên dịch vụ
    expect(visit).toMatchObject({ servicePageId: service.id, concern: 'Bó bột e2e' });
    await settle();
    const text = String(telegram.filter((c) => c.method === 'sendMessage').at(-1)!.body.text);
    expect(text).toContain('Khách cũ');
    expect(text).toContain('Bó bột e2e');
  });

  it('ngày muốn khám không có thật trên lịch bị từ chối', async () => {
    const res = await http().post('/api/bookings').send({ ho_ten: 'Khách A', so_dien_thoai: '0912000111', ngay_hen: '2026-02-31' }).expect(400);
    expect(res.body.errors.ngay_hen).toBeDefined();
  });

  it('quá 5 lượt gửi form / phút / IP thì bị chặn (429)', async () => {
    // 5 request ở các test trên đã dùng hết hạn mức của IP này
    const res = await http().post('/api/bookings').send({ ho_ten: 'Khách B', so_dien_thoai: '0912000222' }).expect(429);
    expect(res.body.success).toBe(false);
    expect(await prisma.customer.count({ where: { phone: '0912000222' } })).toBe(0);
  });
});

describe('Bấm Gọi/Zalo → tin Telegram', () => {
  it('chỉ hiện số/link thật của phòng khám, bỏ link lạ, chặn lặp trong 60 giây', async () => {
    telegram.length = 0;
    const payload = {
      type: 'phone',
      href: 'tel:0999999999',
      page: 'https://evil.example/lua-dao',
      utm_source: 'https://evil.example',
    };
    await http().post('/api/track/contact').type('form').send(payload).expect(204);
    await settle();
    const sent = telegram.filter((c) => c.method === 'sendMessage');
    expect(sent).toHaveLength(1);
    const text = String(sent[0].body.text);
    expect(text).toContain('Số: 0913 176 135');
    expect(text).not.toContain('0999999999');
    expect(text).not.toMatch(/evil\.example/);

    await http().post('/api/track/contact').type('form').send(payload).expect(204);
    await settle();
    expect(telegram.filter((c) => c.method === 'sendMessage')).toHaveLength(1);
  });
});

describe('Outbox Telegram: gửi lại / dừng đúng loại lỗi', () => {
  const later = () => new Date(Date.now() + 3600_000); // worker nền không tự lấy dòng này
  const outbox = () => app.get(OutboxService);
  const row = (data: Partial<{ method: string; targetMessageId: number; attempts: number; text: string; kind: string }> = {}) =>
    prisma.telegramOutbox.create({ data: { kind: 'test', chatId: '-100111', text: 'Tin thử', nextAttemptAt: later(), ...data } });

  afterEach(() => {
    (telegram as ReturnType<typeof stubTelegram>).respond = undefined;
  });

  it('lỗi dữ liệu (400) dừng ngay, không gửi lại', async () => {
    (telegram as ReturnType<typeof stubTelegram>).respond = () => ({ ok: false, error_code: 400, description: 'Bad Request: chat not found' });
    const r = await row();
    await outbox().deliver(r);
    expect(await prisma.telegramOutbox.findUniqueOrThrow({ where: { id: r.id } })).toMatchObject({ status: 'FAILED', attempts: 1 });
  });

  it('Telegram báo quá tải (429): chờ đúng retry_after rồi gửi lại', async () => {
    (telegram as ReturnType<typeof stubTelegram>).respond = () => ({
      ok: false,
      error_code: 429,
      description: 'Too Many Requests: retry after 7',
      parameters: { retry_after: 7 },
    });
    const r = await row();
    const before = Date.now();
    await outbox().deliver(r);
    const saved = await prisma.telegramOutbox.findUniqueOrThrow({ where: { id: r.id } });
    expect(saved.status).toBe('PENDING');
    expect(saved.nextAttemptAt.getTime() - before).toBeGreaterThanOrEqual(7500);
    expect(saved.nextAttemptAt.getTime() - before).toBeLessThan(15000);
  });

  it('lỗi mạng tới lần thứ 6 thì dừng', async () => {
    (telegram as ReturnType<typeof stubTelegram>).respond = () => {
      throw new Error('ECONNRESET');
    };
    const r = await row({ attempts: 5 });
    await outbox().deliver(r);
    expect(await prisma.telegramOutbox.findUniqueOrThrow({ where: { id: r.id } })).toMatchObject({ status: 'FAILED', attempts: 6 });
  });

  it('sửa tin mà nội dung không đổi: coi như xong', async () => {
    (telegram as ReturnType<typeof stubTelegram>).respond = () => ({ ok: false, error_code: 400, description: 'Bad Request: message is not modified' });
    const r = await row({ method: 'editMessageText', targetMessageId: 7001 });
    await outbox().deliver(r);
    expect((await prisma.telegramOutbox.findUniqueOrThrow({ where: { id: r.id } })).status).toBe('SENT');
  });

  it('bản sửa cũ không đè lên bản sửa mới hơn', async () => {
    const older = await row({ method: 'editMessageText', targetMessageId: 7002, text: 'cũ' });
    await settle(20);
    await row({ method: 'editMessageText', targetMessageId: 7002, text: 'mới' });
    telegram.length = 0;
    await outbox().deliver(older);
    expect(telegram).toHaveLength(0);
    expect((await prisma.telegramOutbox.findUniqueOrThrow({ where: { id: older.id } })).status).toBe('SENT');
  });

  it('nội dung đổi đúng lúc tin gốc đang gửi: tự sửa lại tin cho khớp', async () => {
    const r = await row({ kind: 'booking', text: 'Trạng thái: Mới' });
    (telegram as ReturnType<typeof stubTelegram>).respond = async (method) => {
      if (method !== 'sendMessage') return undefined;
      await prisma.telegramOutbox.update({ where: { id: r.id }, data: { text: 'Trạng thái: Đã gọi' } });
      return { ok: true, result: { message_id: 7003 } };
    };
    await outbox().deliver(r);
    await settle();
    const edit = await prisma.telegramOutbox.findFirstOrThrow({ where: { method: 'editMessageText', targetMessageId: 7003 } });
    expect(edit.text).toBe('Trạng thái: Đã gọi');
  });
});

describe('Webhook Telegram (nút bấm trong nhóm)', () => {
  const callback = (data: string, chatId = -100111) => ({
    callback_query: { id: 'cb1', from: { id: 42, username: 'lantest' }, data, message: { message_id: 1001, chat: { id: chatId } } },
  });

  it('sai secret bị từ chối', async () => {
    await http().post('/api/telegram/webhook').set('X-Telegram-Bot-Api-Secret-Token', 'sai').send({}).expect(403);
  });

  it('bấm "Đã gọi": đổi trạng thái, ghi người bấm, sửa lại tin gốc', async () => {
    const visit = await prisma.visit.findFirstOrThrow({ orderBy: { createdAt: 'asc' } });
    telegram.length = 0;
    await http()
      .post('/api/telegram/webhook')
      .set('X-Telegram-Bot-Api-Secret-Token', 'e2e-secret')
      .send(callback(`v:${visit.id}:CONTACTED`))
      .expect(200);
    await settle();
    const updated = await prisma.visit.findUniqueOrThrow({ where: { id: visit.id }, include: { statusLogs: true } });
    expect(updated.status).toBe('CONTACTED');
    expect(updated.statusLogs.map((l) => l.actor)).toContain('Telegram @lantest');
    expect(telegram.map((c) => c.method)).toEqual(expect.arrayContaining(['answerCallbackQuery', 'editMessageText']));
    const edit = telegram.find((c) => c.method === 'editMessageText')!;
    expect(edit.body.message_id).toBe(1001);
    expect(String(edit.body.text)).toContain('Đã tư vấn – Telegram @lantest');
  });

  it('bước không hợp lệ hoặc nhóm lạ: không đổi trạng thái', async () => {
    const visit = await prisma.visit.findFirstOrThrow({ orderBy: { createdAt: 'asc' } });
    await http().post('/api/telegram/webhook').set('X-Telegram-Bot-Api-Secret-Token', 'e2e-secret').send(callback(`v:${visit.id}:NEW`)).expect(200);
    await http().post('/api/telegram/webhook').set('X-Telegram-Bot-Api-Secret-Token', 'e2e-secret').send(callback(`v:${visit.id}:CANCELLED`, -999)).expect(200);
    expect((await prisma.visit.findUniqueOrThrow({ where: { id: visit.id } })).status).toBe('CONTACTED');
  });
});

describe('Bảo vệ API admin', () => {
  it('chưa đăng nhập: API 401, trang admin chuyển về đăng nhập', async () => {
    await http().get('/api/admin/services').expect(401);
    const res = await http().get('/admin/lich-hen').expect(302);
    expect(res.headers.location).toBe('/admin/login?next=%2Fadmin%2Flich-hen');
  });

  it('request ghi không có Origin hợp lệ bị chặn (CSRF)', async () => {
    await admin.post('/api/admin/faqs').send({ question: 'Câu hỏi thử', answer: 'Trả lời thử' }).expect(403);
    await admin.post('/api/admin/faqs').set('Origin', 'https://evil.example').send({ question: 'Câu hỏi thử', answer: 'Trả lời thử' }).expect(403);
  });

  it('phân quyền theo vai trò', async () => {
    await receptionist.post('/api/admin/posts').set('Origin', ORIGIN).send({ title: 'x', content: 'y' }).expect(403);
    await editor.get('/api/admin/services').expect(403);
    await editor.get('/admin/lich-hen').expect(403);
    await receptionist.get('/admin/bao-cao').expect(403);
    // Mở danh sách không kèm bộ lọc → mặc định lượt khám hôm nay
    const list = await receptionist.get('/admin/lich-hen').expect(302);
    expect(list.headers.location).toMatch(/^\/admin\/lich-hen\?dateField=visit&from=\d{4}-\d{2}-\d{2}&to=\d{4}-\d{2}-\d{2}$/);
    await receptionist.get(list.headers.location).expect(200);
    await receptionist.get('/admin/lich-hen?all=1').expect(200);
    await admin.get('/admin/bao-cao').expect(200);
  });
});

describe('Khách vãng lai, thu tiền, báo cáo', () => {
  it('lễ tân thêm khách vãng lai có dịch vụ, giảm giá và thu tiền', async () => {
    const service = await prisma.service.create({ data: { name: 'Cắt bao quy đầu – người lớn', price: 2500000 } });
    const res = await receptionist
      .post('/api/admin/visits')
      .set('Origin', ORIGIN)
      .send({
        fullName: 'Lê Văn Vãng Lai',
        phone: '0987 654 321',
        items: [{ serviceId: service.id, quantity: 1 }],
        discount: '200.000',
        paymentAmount: '1.000.000',
        paymentMethod: 'CASH',
      })
      .expect(201);
    const visitId = res.body.data.id;
    const visit = await prisma.visit.findUniqueOrThrow({ where: { id: visitId }, include: { items: true, payments: true } });
    expect(visit).toMatchObject({ status: 'ARRIVED', source: 'WALK_IN', discount: 200000 });
    expect(visit.items[0]).toMatchObject({ name: service.name, unitPrice: 2500000 });
    expect(visit.payments[0].amount).toBe(1000000);

    await receptionist.post(`/api/admin/visits/${visitId}/payments`).set('Origin', ORIGIN).send({ amount: '1.300.000', method: 'TRANSFER' }).expect(201);
    await receptionist.post(`/api/admin/visits/${visitId}/status`).set('Origin', ORIGIN).send({ status: 'COMPLETED' }).expect(201);
    const done = await prisma.visit.findUniqueOrThrow({ where: { id: visitId } });
    expect(done.completedAt).not.toBeNull();

    const report = await admin.get('/admin/bao-cao').expect(200);
    expect(report.text).toContain('2.300.000 ₫');
  });

  it('doanh thu tính theo ngày Việt Nam: phiếu thu 00:30 giờ VN thuộc ngày mới', async () => {
    const visit = await prisma.visit.findFirstOrThrow({ where: { source: 'WALK_IN' } });
    // 20/11 17:30 UTC = 21/11 00:30 giờ VN; 20/11 16:30 UTC = 20/11 23:30 giờ VN
    await prisma.payment.create({ data: { visitId: visit.id, amount: 111000, method: 'CASH', paidAt: new Date('2020-11-20T17:30:00Z') } });
    await prisma.payment.create({ data: { visitId: visit.id, amount: 222000, method: 'CARD', paidAt: new Date('2020-11-20T16:30:00Z') } });
    const reports = app.get(ReportService);
    const days = await reports.revenueByDay({ from: '2020-11-20', to: '2020-11-21' });
    expect(days).toEqual([
      { day: '2020-11-20', total: 222000 },
      { day: '2020-11-21', total: 111000 },
    ]);
    const methods = await reports.revenueByMethod({ from: '2020-11-21', to: '2020-11-21' });
    expect(methods).toEqual([{ method: 'CASH', label: 'Tiền mặt', total: 111000, count: 1 }]);
  });

  it('danh sách khách hàng hiện tổng tiền đã chi', async () => {
    const res = await receptionist.get('/admin/khach-hang?q=0987654321').expect(200);
    expect(res.text).toContain('Lê Văn Vãng Lai');
    // 1.000.000 + 1.300.000 (thu trong test trước) + 111.000 + 222.000
    expect(res.text).toContain('2.633.000 ₫');
  });

  it('chuyển trạng thái sai luật bị từ chối', async () => {
    const visit = await prisma.visit.findFirstOrThrow({ where: { status: 'COMPLETED' } });
    const res = await receptionist.post(`/api/admin/visits/${visit.id}/status`).set('Origin', ORIGIN).send({ status: 'NEW' }).expect(400);
    expect(res.body.message).toContain('Không thể chuyển');
  });

  it('2 người đổi trạng thái cùng lúc: chỉ 1 người thành công', async () => {
    const created = await receptionist
      .post('/api/admin/visits')
      .set('Origin', ORIGIN)
      .send({ fullName: 'Khách Hẹn Song Song', phone: '0933000111', status: 'SCHEDULED', scheduledAt: '2026-12-01T09:00' })
      .expect(201);
    const id = created.body.data.id;
    // Từ "Đã hẹn": Không đến và Đã đến đều hợp lệ, nhưng sau "Không đến" thì không thể "Đã đến"
    const results = await Promise.all([
      receptionist.post(`/api/admin/visits/${id}/status`).set('Origin', ORIGIN).send({ status: 'NO_SHOW' }),
      admin.post(`/api/admin/visits/${id}/status`).set('Origin', ORIGIN).send({ status: 'ARRIVED' }),
    ]);
    expect(results.map((r) => r.status).filter((s) => s === 201)).toHaveLength(1);
    expect(results.map((r) => r.status).filter((s) => s === 400 || s === 409)).toHaveLength(1);
    expect(await prisma.visitStatusLog.count({ where: { visitId: id } })).toBe(2);
  });

  it('khách đến sớm hơn ngày hẹn: sửa thông tin không kéo lượt khám về ngày hẹn', async () => {
    const created = await receptionist
      .post('/api/admin/visits')
      .set('Origin', ORIGIN)
      .send({ fullName: 'Khách Đến Sớm', phone: '0933000222', status: 'SCHEDULED', scheduledAt: '2099-12-31T09:00' })
      .expect(201);
    const id = created.body.data.id;
    await receptionist.post(`/api/admin/visits/${id}/status`).set('Origin', ORIGIN).send({ status: 'ARRIVED' }).expect(201);
    const arrived = await prisma.visit.findUniqueOrThrow({ where: { id } });
    await receptionist
      .patch(`/api/admin/visits/${id}`)
      .set('Origin', ORIGIN)
      .send({ source: 'WALK_IN', scheduledAt: '2099-12-31T09:00', internalNote: 'Đến sớm' })
      .expect(200);
    const edited = await prisma.visit.findUniqueOrThrow({ where: { id } });
    expect(edited.visitDate).toEqual(arrived.visitDate);
    expect(edited.visitDate.getUTCFullYear()).not.toBe(2099);
  });
});

describe('Upload ảnh bài viết', () => {
  it('chuyển ảnh sang webp, giữ tên tiếng Việt trong slug; file không phải ảnh bị từ chối', async () => {
    const png = await sharp({ create: { width: 40, height: 30, channels: 3, background: '#1565c0' } }).png().toBuffer();
    const res = await editor.post('/api/admin/media').set('Origin', ORIGIN).attach('file', png, 'Ảnh đội ngũ.png').expect(201);
    expect(res.body.location).toMatch(/^\/uploads\/\d{4}\/\d{2}\/anh-doi-ngu-[0-9a-f]{8}\.webp$/);
    const file = path.join(PUBLIC_DIR, res.body.location);
    expect(fs.existsSync(file)).toBe(true);
    fs.rmSync(file);

    await editor.post('/api/admin/media').set('Origin', ORIGIN).attach('file', Buffer.from('không phải ảnh'), 'gia.png').expect(400);
    await receptionist.post('/api/admin/media').set('Origin', ORIGIN).attach('file', png, 'x.png').expect(403);
  });

  it('đường dẫn /index.html của landing cũ chuyển về trang chủ', async () => {
    const res = await http().get('/index.html').expect(301);
    expect(res.headers.location).toBe('/');
  });
});

describe('FAQ nổi bật → trang chủ', () => {
  it('bật/tắt nổi bật thay đổi FAQ trên trang chủ, trang /hoi-dap luôn có', async () => {
    const created = await editor
      .post('/api/admin/faqs')
      .set('Origin', ORIGIN)
      .send({ question: 'Câu hỏi nổi bật e2e?', answer: 'Trả lời e2e', isFeatured: true })
      .expect(201);
    expect((await http().get('/').expect(200)).text).toContain('Câu hỏi nổi bật e2e?');

    await editor.patch(`/api/admin/faqs/${created.body.data.id}`).set('Origin', ORIGIN).send({ isFeatured: false }).expect(200);
    expect((await http().get('/').expect(200)).text).not.toContain('Câu hỏi nổi bật e2e?');
    const faqPage = await http().get('/hoi-dap').expect(200);
    expect(faqPage.text).toContain('Câu hỏi nổi bật e2e?');
    expect(faqPage.text).toContain('"@type":"FAQPage"');
  });

  it('dịch vụ: câu hỏi hiện ở trang dịch vụ đó và trang con, không ở dịch vụ khác; id lạ bị từ chối', async () => {
    const circumcision = await createServicePage('Cắt bao quy đầu', 'cat-bao-quy-dau');
    await editor
      .post('/api/admin/faqs')
      .set('Origin', ORIGIN)
      .send({ question: 'Câu hỏi về quy trình e2e?', answer: 'Trả lời quy trình', servicePageId: circumcision.id })
      .expect(201);
    expect((await http().get('/dich-vu/cat-bao-quy-dau').expect(200)).text).toContain('Câu hỏi về quy trình e2e?');
    expect((await http().get('/dich-vu/cat-bao-quy-dau/quy-trinh').expect(200)).text).toContain('Câu hỏi về quy trình e2e?');
    expect((await http().get('/dich-vu/bo-bot-e2e').expect(200)).text).not.toContain('Câu hỏi về quy trình e2e?');
    const bad = await editor.post('/api/admin/faqs').set('Origin', ORIGIN).send({ question: 'Câu hỏi lạ?', answer: 'Trả lời', servicePageId: 'khong-co' }).expect(400);
    expect(bad.body.errors.servicePageId).toBeDefined();
  });

  it('câu hỏi của dịch vụ đang tắt không hiện ở /hoi-dap', async () => {
    const hidden = await prisma.servicePage.create({ data: { name: 'Dịch vụ tắt', slug: 'dich-vu-tat', heroTitle: 'Dịch vụ tắt', content: '<p>x</p>', isActive: false } });
    await prisma.faq.create({ data: { question: 'Câu hỏi dịch vụ tắt e2e?', answer: '<p>x</p>', servicePageId: hidden.id, isFeatured: true } });
    expect((await http().get('/hoi-dap').expect(200)).text).not.toContain('Câu hỏi dịch vụ tắt e2e?');
    expect((await http().get('/').expect(200)).text).not.toContain('Câu hỏi dịch vụ tắt e2e?');
    await prisma.servicePage.delete({ where: { id: hidden.id } });
    await prisma.faq.deleteMany({ where: { question: 'Câu hỏi dịch vụ tắt e2e?' } });
  });

  it('thùng rác: ẩn khỏi website, khôi phục được, chỉ xoá hẳn khi đã ở thùng rác', async () => {
    const faq = await prisma.faq.findFirstOrThrow({ where: { question: 'Câu hỏi về quy trình e2e?' } });
    await editor.delete(`/api/admin/faqs/${faq.id}/permanent`).set('Origin', ORIGIN).expect(400);

    await editor.delete(`/api/admin/faqs/${faq.id}`).set('Origin', ORIGIN).expect(200);
    expect((await http().get('/hoi-dap').expect(200)).text).not.toContain('Câu hỏi về quy trình e2e?');
    expect((await editor.get('/admin/hoi-dap?filter=trash').expect(200)).text).toContain('Câu hỏi về quy trình e2e?');

    await editor.patch(`/api/admin/faqs/${faq.id}/restore`).set('Origin', ORIGIN).expect(200);
    expect((await http().get('/hoi-dap').expect(200)).text).toContain('Câu hỏi về quy trình e2e?');

    await editor.delete(`/api/admin/faqs/${faq.id}`).set('Origin', ORIGIN).expect(200);
    await editor.delete(`/api/admin/faqs/${faq.id}/permanent`).set('Origin', ORIGIN).expect(200);
    expect(await prisma.faq.count({ where: { id: faq.id } })).toBe(0);
  });
});

describe('Blog: đăng bài, SEO, phân trang, đổi slug', () => {
  const post = (extra: Record<string, unknown>) =>
    editor.post('/api/admin/posts').set('Origin', ORIGIN).send({ content: '<h2>Mục 1</h2><p>Nội dung bài viết</p>', ...extra });

  it('bài đã đăng hiện ở /blog, có SEO và sitemap; nháp và hẹn giờ thì chưa', async () => {
    const category = await prisma.category.create({ data: { name: 'Kiến thức', slug: 'kien-thuc' } });
    await post({ title: 'Bài đã đăng', status: 'PUBLISHED', categoryId: category.id, tags: 'trẻ em', seoTitle: 'SEO title riêng', seoDescription: 'Mô tả SEO riêng' }).expect(201);
    await post({ title: 'Bài nháp', status: 'DRAFT' }).expect(201);
    await post({ title: 'Bài hẹn giờ', status: 'PUBLISHED', publishedAt: '2099-01-01T08:00' }).expect(201);

    const list = await http().get('/blog').expect(200);
    expect(list.text).toContain('Bài đã đăng');
    expect(list.text).not.toContain('Bài nháp');
    expect(list.text).not.toContain('Bài hẹn giờ');

    const detail = await http().get('/blog/bai-da-dang').expect(200);
    expect(detail.text).toContain('<title>SEO title riêng</title>');
    expect(detail.text).toContain('<meta name="description" content="Mô tả SEO riêng">');
    expect(detail.text).toContain('"@type":"BlogPosting"');
    await http().get('/blog/bai-nhap').expect(404);
    await http().get('/blog/bai-hen-gio').expect(404);
    await http().get('/blog/danh-muc/kien-thuc').expect(200);
    await http().get('/blog/the/tre-em').expect(200);

    const sitemap = await http().get('/sitemap.xml').expect(200);
    expect(sitemap.text).toContain('/blog/bai-da-dang</loc>');
    expect(sitemap.text).not.toContain('bai-nhap');
  });

  it('trùng slug tự sinh thì thêm hậu tố; slug nhập tay bị trùng báo lỗi', async () => {
    const res = await post({ title: 'Bài đã đăng', status: 'DRAFT' }).expect(201);
    expect(res.body.data.slug).toBe('bai-da-dang-2');
    const dup = await post({ title: 'Khác', slug: 'bai-da-dang', status: 'DRAFT' }).expect(409);
    expect(dup.body.errors.slug).toBeDefined();
  });

  it('đổi slug bài đã đăng: đường dẫn cũ chuyển hướng 301', async () => {
    const current = await prisma.post.findUniqueOrThrow({ where: { slug: 'bai-da-dang' } });
    await editor
      .put(`/api/admin/posts/${current.id}`)
      .set('Origin', ORIGIN)
      .send({ title: current.title, content: current.content, status: 'PUBLISHED', slug: 'bai-da-dang-moi' })
      .expect(200);
    const res = await http().get('/blog/bai-da-dang').expect(301);
    expect(res.headers.location).toBe('/blog/bai-da-dang-moi');
    await http().get('/blog/bai-da-dang-moi').expect(200);
  });

  it('phân trang 10 bài/trang: có rel prev/next, trang vượt quá trả 404', async () => {
    for (let i = 1; i <= 10; i++) await post({ title: `Bài phân trang ${i}`, status: 'PUBLISHED' }).expect(201);
    const page1 = await http().get('/blog').expect(200);
    expect(page1.text).toContain('rel="next" href="http://127.0.0.1:3100/blog?page=2"');
    const page2 = await http().get('/blog?page=2').expect(200);
    expect(page2.text).toContain('<link rel="canonical" href="http://127.0.0.1:3100/blog?page=2">');
    expect(page2.text).toContain('rel="prev" href="http://127.0.0.1:3100/blog"');
    await http().get('/blog?page=3').expect(404);
    await http().get('/blog?page=abc').expect(404);
  });

  it('xoá vào thùng rác thì ẩn khỏi blog', async () => {
    const target = await prisma.post.findUniqueOrThrow({ where: { slug: 'bai-da-dang-moi' } });
    await editor.delete(`/api/admin/posts/${target.id}`).set('Origin', ORIGIN).expect(200);
    await http().get('/blog/bai-da-dang-moi').expect(404);
  });
});

describe('Trang dịch vụ', () => {
  const payload = {
    name: 'Massage e2e',
    heroTitle: 'Massage trị liệu e2e tại Ninh Bình',
    heroLead: 'Giảm đau mỏi cổ vai gáy, thắt lưng',
    content: '<h2>Mục A</h2><p>a</p><h2>Mục B</h2><p>b</p><h2>Mục C</h2><p>c</p>',
    highlights: 'Bác sĩ khám trước |  Đánh giá trước khi trị liệu\n\n- Liệu trình riêng',
    signs: 'Đau mỏi cổ vai gáy\nĐau thắt lưng kéo dài',
    steps: 'Khám | Bác sĩ hỏi bệnh\nTrị liệu | Massage giãn cơ',
    priceItems: 'Massage cổ vai gáy | 300.000đ | 60 phút\nGói 10 buổi',
    concerns: 'Đau cổ vai gáy\nĐau lưng',
    schemaType: 'MedicalTherapy',
    icon: 'bi-person-arms-up',
  };
  const update = (id: string, extra: Record<string, unknown>) =>
    editor.put(`/api/admin/service-pages/${id}`).set('Origin', ORIGIN).send({ ...payload, ...extra });

  it('thêm dịch vụ: trang có 1 H1, canonical, JSON-LD, các khối; hiện trên menu, /chi-phi, sitemap', async () => {
    const res = await editor.post('/api/admin/service-pages').set('Origin', ORIGIN).send(payload).expect(201);
    expect(res.body.data.slug).toBe('massage-e2e');
    const saved = await prisma.servicePage.findUniqueOrThrow({ where: { slug: 'massage-e2e' } });
    // Ô "mỗi dòng 1 mục" được chuẩn hoá: bỏ dòng trống, gạch đầu dòng, khoảng trắng thừa quanh |
    expect(saved.highlights).toBe('Bác sĩ khám trước | Đánh giá trước khi trị liệu\nLiệu trình riêng');

    const page = await http().get('/dich-vu/massage-e2e').expect(200);
    expect(page.text.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(page.text).toContain('Massage trị liệu e2e tại Ninh Bình</h1>');
    expect(page.text).toContain('<link rel="canonical" href="http://127.0.0.1:3100/dich-vu/massage-e2e">');
    expect(page.text).toContain('"@type":"MedicalTherapy"');
    expect(page.text).toContain('"@type":"BreadcrumbList"');
    expect(page.text).toContain('class="post-toc"');
    expect(page.text).toContain('Đau thắt lưng kéo dài');
    expect(page.text).toContain('300.000đ');
    expect(page.text).toContain('name="dich_vu" value="massage-e2e"');
    expect(page.text).toContain('<option value="Đau lưng">');

    expect((await http().get('/').expect(200)).text).toContain('href="/dich-vu/massage-e2e"');
    expect((await http().get('/dich-vu').expect(200)).text).toContain('href="/dich-vu/massage-e2e"');
    const pricing = await http().get('/chi-phi').expect(200);
    expect(pricing.text).toContain('Massage cổ vai gáy');
    expect(pricing.text).toContain('Gói 10 buổi');
    expect((await http().get('/sitemap.xml').expect(200)).text).toContain('/dich-vu/massage-e2e</loc>');
  });

  it('FAQ của dịch vụ hiện ở trang dịch vụ (FAQPage); /hoi-dap chia nhóm theo dịch vụ', async () => {
    const service = await prisma.servicePage.findUniqueOrThrow({ where: { slug: 'massage-e2e' } });
    await editor
      .post('/api/admin/faqs')
      .set('Origin', ORIGIN)
      .send({ question: 'Massage bao lâu một buổi e2e?', answer: 'Khoảng 60 phút', servicePageId: service.id })
      .expect(201);
    const page = await http().get('/dich-vu/massage-e2e').expect(200);
    expect(page.text).toContain('Massage bao lâu một buổi e2e?');
    expect(page.text).toContain('"@type":"FAQPage"');
    expect((await http().get('/hoi-dap').expect(200)).text).toContain('id="faq-massage-e2e"');
  });

  it('đổi slug: đường dẫn cũ chuyển hướng 301; tắt hiển thị: 404 và biến khỏi menu, sitemap', async () => {
    const service = await prisma.servicePage.findUniqueOrThrow({ where: { slug: 'massage-e2e' } });
    await update(service.id, { slug: 'massage-tri-lieu-e2e' }).expect(200);
    const moved = await http().get('/dich-vu/massage-e2e').expect(301);
    expect(moved.headers.location).toBe('/dich-vu/massage-tri-lieu-e2e');
    await http().get('/dich-vu/massage-tri-lieu-e2e').expect(200);

    await editor.patch(`/api/admin/service-pages/${service.id}`).set('Origin', ORIGIN).send({ isActive: false }).expect(200);
    await http().get('/dich-vu/massage-tri-lieu-e2e').expect(404);
    expect((await http().get('/').expect(200)).text).not.toContain('href="/dich-vu/massage-tri-lieu-e2e"');
    expect((await http().get('/sitemap.xml').expect(200)).text).not.toContain('massage-tri-lieu-e2e');

    await editor.patch(`/api/admin/service-pages/${service.id}`).set('Origin', ORIGIN).send({ isActive: true }).expect(200);
    await http().get('/dich-vu/massage-tri-lieu-e2e').expect(200);
  });

  it('đường dẫn kiến thức cũ chuyển hướng 301 sang trang con của cắt bao quy đầu', async () => {
    const res = await http().get('/dau-hieu-can-cat-bao-quy-dau').expect(301);
    expect(res.headers.location).toBe('/dich-vu/cat-bao-quy-dau/dau-hieu');
    const page = await http().get('/dich-vu/cat-bao-quy-dau/dau-hieu').expect(200);
    expect(page.text.match(/<h1[\s>]/g)).toHaveLength(1);
    await http().get('/dich-vu/cat-bao-quy-dau/khong-co').expect(404);
  });

  it('nội dung sai bị từ chối: thiếu H1, ảnh không có alt, icon lạ, hotline sai', async () => {
    const bad = await editor
      .post('/api/admin/service-pages')
      .set('Origin', ORIGIN)
      .send({ ...payload, name: 'Lỗi e2e', heroTitle: '', icon: 'bi-x', hotline: '123' })
      .expect(400);
    expect(Object.keys(bad.body.errors)).toEqual(expect.arrayContaining(['heroTitle', 'icon', 'hotline']));
    const noAlt = await editor
      .post('/api/admin/service-pages')
      .set('Origin', ORIGIN)
      .send({ ...payload, name: 'Lỗi e2e', content: '<p><img src="/uploads/a.webp"></p>' })
      .expect(400);
    expect(noAlt.body.errors.content).toBeDefined();
    expect(await prisma.servicePage.count({ where: { name: 'Lỗi e2e' } })).toBe(0);
  });

  it('thùng rác: ẩn khỏi website, khôi phục được, chỉ xoá hẳn khi đã ở thùng rác; lễ tân không được sửa', async () => {
    const service = await prisma.servicePage.findUniqueOrThrow({ where: { slug: 'massage-tri-lieu-e2e' } });
    await receptionist.post('/api/admin/service-pages').set('Origin', ORIGIN).send(payload).expect(403);
    await editor.delete(`/api/admin/service-pages/${service.id}/permanent`).set('Origin', ORIGIN).expect(400);

    await editor.delete(`/api/admin/service-pages/${service.id}`).set('Origin', ORIGIN).expect(200);
    await http().get('/dich-vu/massage-tri-lieu-e2e').expect(404);
    expect((await editor.get('/admin/trang-dich-vu?filter=trash').expect(200)).text).toContain('Massage e2e');

    await editor.patch(`/api/admin/service-pages/${service.id}/restore`).set('Origin', ORIGIN).expect(200);
    await http().get('/dich-vu/massage-tri-lieu-e2e').expect(200);

    await editor.delete(`/api/admin/service-pages/${service.id}`).set('Origin', ORIGIN).expect(200);
    await editor.delete(`/api/admin/service-pages/${service.id}/permanent`).set('Origin', ORIGIN).expect(200);
    expect(await prisma.servicePage.count({ where: { id: service.id } })).toBe(0);
    // FAQ của dịch vụ được giữ lại, thành câu hỏi chung
    expect(await prisma.faq.findFirstOrThrow({ where: { question: 'Massage bao lâu một buổi e2e?' } })).toMatchObject({ servicePageId: null });
  });

  it('admin: danh sách, form sửa và lọc lượt khám theo dịch vụ', async () => {
    const service = await prisma.servicePage.findUniqueOrThrow({ where: { slug: 'bo-bot-e2e' } });
    expect((await editor.get('/admin/trang-dich-vu').expect(200)).text).toContain('Bó bột e2e');
    expect((await editor.get(`/admin/trang-dich-vu/${service.id}`).expect(200)).text).toContain('id="serviceForm"');
    const visits = await admin.get(`/admin/lich-hen?all=1&service=${service.id}`).expect(200);
    expect(visits.text).toContain('Nguyễn Văn Test');
  });
});
