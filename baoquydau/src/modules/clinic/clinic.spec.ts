import { canTransition, STATUS_ORDER, STATUS_TRANSITIONS, visitTotals } from './visit-status.js';
import {
  adminLinkAllowed,
  bookingKeyboard,
  bookingText,
  callbackData,
  parseCallbackData,
  reportText,
  type BookingMessageVisit,
} from './telegram/visit-messages.js';
import { computeVisitDate } from './services/visit.service.js';
import { dayKeys, normalizeRange } from './services/report.service.js';
import { dateOnly } from '../../common/utils/vn-time.js';

describe('bảng chuyển trạng thái', () => {
  it('không có bước nào chuyển sang chính nó, mọi bước đều là trạng thái hợp lệ', () => {
    for (const from of STATUS_ORDER) {
      expect(STATUS_TRANSITIONS[from]).not.toContain(from);
      for (const to of STATUS_TRANSITIONS[from]) expect(STATUS_ORDER).toContain(to);
    }
  });
  it('luồng chuẩn của khách web', () => {
    expect(canTransition('NEW', 'CONTACTED')).toBe(true);
    expect(canTransition('CONTACTED', 'SCHEDULED')).toBe(true);
    expect(canTransition('SCHEDULED', 'ARRIVED')).toBe(true);
    expect(canTransition('ARRIVED', 'COMPLETED')).toBe(true);
  });
  it('chặn bước vô lý', () => {
    expect(canTransition('NEW', 'COMPLETED')).toBe(false);
    expect(canTransition('CANCELLED', 'COMPLETED')).toBe(false);
    expect(canTransition('COMPLETED', 'NEW')).toBe(false);
  });
});

describe('tính tiền lượt khám', () => {
  it('tổng = dịch vụ − giảm giá, còn nợ không âm', () => {
    const totals = visitTotals({
      discount: 200000,
      items: [{ unitPrice: 2500000, quantity: 1 }, { unitPrice: 100000, quantity: 2 }],
      payments: [{ amount: 1000000 }],
    });
    expect(totals).toEqual({ subtotal: 2700000, total: 2500000, paid: 1000000, due: 1500000 });
  });
  it('giảm giá lớn hơn tổng và trả thừa', () => {
    expect(visitTotals({ discount: 500, items: [{ unitPrice: 100, quantity: 1 }], payments: [{ amount: 50 }] })).toEqual({
      subtotal: 100,
      total: 0,
      paid: 50,
      due: 0,
    });
  });
});

describe('ngày của lượt khám', () => {
  it('khách đã đến thì thuộc ngày đến, kể cả khi có giờ hẹn ngày khác', () => {
    // Hẹn thứ 7 (22/11) nhưng đến sớm thứ 6 (21/11 09:00 giờ VN)
    expect(
      computeVisitDate({ arrivedAt: new Date('2026-11-21T02:00:00Z'), scheduledAt: new Date('2026-11-22T02:00:00Z') }),
    ).toEqual(dateOnly('2026-11-21'));
  });
  it('chưa đến thì ưu tiên giờ hẹn (theo ngày Việt Nam)', () => {
    // 21/11 18:00 UTC = 22/11 01:00 giờ VN
    expect(computeVisitDate({ scheduledAt: new Date('2026-11-21T18:00:00Z'), requestedDate: dateOnly('2026-11-25') })).toEqual(
      dateOnly('2026-11-22'),
    );
  });
  it('không có giờ hẹn thì dùng ngày khách muốn khám, cuối cùng là ngày tạo', () => {
    expect(computeVisitDate({ requestedDate: dateOnly('2026-11-25') })).toEqual(dateOnly('2026-11-25'));
    expect(computeVisitDate({ createdAt: new Date('2026-11-20T03:00:00Z') })).toEqual(dateOnly('2026-11-20'));
  });
});

describe('khoảng ngày báo cáo', () => {
  it('liệt kê đủ ngày, đảo khi from > to', () => {
    expect(dayKeys('2026-11-29', '2026-12-02')).toEqual(['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02']);
    expect(normalizeRange('2026-11-10', '2026-11-01')).toEqual({ from: '2026-11-01', to: '2026-11-10' });
  });
});

const visit: BookingMessageVisit = {
  id: '0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b',
  code: 'HT-261120-001',
  status: 'NEW',
  source: 'WEB',
  concern: 'Hẹp bao quy đầu',
  requestedDate: dateOnly('2026-11-21'),
  scheduledAt: null,
  customerNote: 'Gọi sau <17h> & đừng nhắn',
  utmSource: 'tiktok',
  utmMedium: 'cpc',
  utmCampaign: null,
  device: 'Điện thoại',
  createdAt: new Date('2026-11-20T03:00:00Z'),
  customer: { fullName: 'Nguyễn <b>Văn</b> A', phone: '0913176135' },
  statusLogs: [{ fromStatus: null, toStatus: 'NEW', actor: 'Website', createdAt: new Date('2026-11-20T03:00:00Z') }],
};

describe('tin Telegram booking', () => {
  it('escape HTML dữ liệu khách nhập', () => {
    const text = bookingText(visit);
    expect(text).toContain('Nguyễn &lt;b&gt;Văn&lt;/b&gt; A');
    expect(text).toContain('Gọi sau &lt;17h&gt; &amp; đừng nhắn');
    expect(text).toContain('<code>0913176135</code>');
    expect(text).toContain('Muốn khám: 21/11/2026');
    expect(text).toContain('Nguồn: tiktok / cpc');
    expect(text).not.toContain('Khách cũ');
  });
  it('báo khách cũ và lịch sử trạng thái', () => {
    const text = bookingText(
      {
        ...visit,
        status: 'CONTACTED',
        statusLogs: [...visit.statusLogs, { fromStatus: 'NEW', toStatus: 'CONTACTED', actor: 'Lan', createdAt: new Date('2026-11-20T03:32:00Z') }],
      },
      2,
    );
    expect(text).toContain('Khách cũ – đã đặt/khám 2 lần');
    expect(text).toMatch(/10:32 20\/11 ✅ Đã tư vấn – Lan/);
  });
  it('nút bấm chỉ gồm bước hợp lệ, callback_data ≤ 64 byte', () => {
    const keyboard = bookingKeyboard({ id: visit.id, status: 'NEW' });
    const buttons = keyboard.inline_keyboard.flat();
    expect(buttons.map((b) => b.text)).toEqual(['✅ Đã gọi', '📵 Không nghe', '📅 Đã hẹn', '❌ Huỷ']);
    for (const b of buttons) if (b.callback_data) expect(Buffer.byteLength(b.callback_data)).toBeLessThanOrEqual(64);
    expect(bookingKeyboard({ id: visit.id, status: 'COMPLETED' }).inline_keyboard.flat().filter((b) => b.callback_data)).toHaveLength(0);
  });
  it('đọc lại callback_data, từ chối dữ liệu lạ', () => {
    expect(parseCallbackData(callbackData(visit.id, 'SCHEDULED'))).toEqual({ visitId: visit.id, status: 'SCHEDULED' });
    expect(parseCallbackData('v:abc:NEW')).toBeNull();
    expect(parseCallbackData(`v:${visit.id}:HACKED`)).toBeNull();
    expect(parseCallbackData(undefined)).toBeNull();
  });
  it('chỉ thêm nút mở admin khi site chạy https công khai', () => {
    expect(adminLinkAllowed('http://localhost:3100')).toBe(false);
    expect(adminLinkAllowed('https://phongkhamngoaihathanh.io.vn')).toBe(true);
  });
  it('báo cáo cuối ngày', () => {
    const text = reportText({
      dateLabel: '20/11/2026',
      webBookings: 5,
      webBookingsYesterday: 3,
      walkIns: 2,
      completed: 4,
      cancelled: 1,
      noShow: 0,
      uncalled: 2,
      revenue: 6500000,
      revenueYesterday: 4000000,
      revenueByMethod: [{ method: 'CASH', total: 4500000 }, { method: 'TRANSFER', total: 2000000 }],
      topServices: [{ name: 'Cắt bao quy đầu – người lớn', count: 2 }],
    });
    expect(text).toContain('Booking web mới: <b>5</b> (hôm qua 3)');
    expect(text).toContain('Doanh thu: <b>6.500.000 ₫</b> (hôm qua 4.000.000 ₫)');
    expect(text).toContain('Tiền mặt: 4.500.000 ₫');
  });
});
