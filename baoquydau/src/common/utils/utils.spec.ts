import { slugify, removeVietnameseTones } from './slugify.js';
import { normalizePhone, formatPhone } from './phone.js';
import { pageMeta, pageWindow, pageUrl, pageArgs } from './paginate.js';
import { sanitizePostHtml, stripHtml, readingMinutes, excerptFrom, escapeHtml } from './sanitize.js';
import { vnDateKey, vnDayRange, dateOnly, formatDateOnly, parseVnDateTime } from './vn-time.js';
import { formatMoney, parseMoney } from './money.js';

describe('slugify', () => {
  it('bỏ dấu tiếng Việt và chữ đ', () => {
    expect(removeVietnameseTones('Đường Tuệ Tĩnh')).toBe('Duong Tue Tinh');
    expect(slugify('Cắt bao quy đầu có đau không?')).toBe('cat-bao-quy-dau-co-dau-khong');
  });
  it('gộp ký tự đặc biệt và khoảng trắng thừa', () => {
    expect(slugify('  Hẹp -- dài   bao quy đầu!!! (2026)  ')).toBe('hep-dai-bao-quy-dau-2026');
  });
  it('cắt theo độ dài tối đa, không để dấu - ở cuối', () => {
    expect(slugify('abc def ghi', 7)).toBe('abc-def');
  });
});

describe('normalizePhone', () => {
  it.each([
    ['0913176135', '0913176135'],
    ['0913 176 135', '0913176135'],
    ['0913.176.135', '0913176135'],
    ['+84 913 176 135', '0913176135'],
    ['84913176135', '0913176135'],
  ])('%s → %s', (input, expected) => expect(normalizePhone(input)).toBe(expected));

  it.each(['', '12345', '0113176135', '09131761355', 'abc'])('từ chối %s', (input) =>
    expect(normalizePhone(input)).toBeNull(),
  );

  it('định dạng hiển thị', () => expect(formatPhone('0913176135')).toBe('0913 176 135'));
});

describe('paginate', () => {
  it('tính meta', () => {
    expect(pageMeta(2, 10, 25)).toEqual({ page: 2, pageSize: 10, total: 25, totalPages: 3, from: 11, to: 20 });
    expect(pageMeta(1, 10, 0)).toMatchObject({ totalPages: 1, from: 0, to: 0 });
    expect(pageArgs(3, 10)).toEqual({ skip: 20, take: 10 });
  });
  it('rút gọn dãy số trang', () => {
    expect(pageWindow(5, 10)).toEqual([1, '…', 3, 4, 5, 6, 7, '…', 10]);
    expect(pageWindow(1, 3)).toEqual([1, 2, 3]);
  });
  it('giữ tham số lọc, bỏ page=1', () => {
    expect(pageUrl('/blog', { q: 'đau', page: 3, empty: '' }, 1)).toBe('/blog?q=%C4%91au');
    expect(pageUrl('/blog', { q: 'x' }, 2)).toBe('/blog?q=x&page=2');
  });
});

describe('sanitize', () => {
  it('bỏ script và thuộc tính sự kiện', () => {
    const html = sanitizePostHtml('<p onclick="x()">Hi<script>alert(1)</script></p><img src="/a.webp" onerror="x">');
    expect(html).not.toContain('script');
    expect(html).not.toContain('onclick');
    expect(html).not.toContain('onerror');
    expect(html).toContain('loading="lazy"');
  });
  it('link ngoài mở tab mới', () => {
    expect(sanitizePostHtml('<a href="https://x.com">x</a>')).toContain('rel="noopener"');
    expect(sanitizePostHtml('<a href="/blog">x</a>')).not.toContain('target');
  });
  it('chữ thuần, phút đọc, mô tả', () => {
    expect(stripHtml('<p>Xin&nbsp;<b>chào</b></p>')).toBe('Xin chào');
    expect(readingMinutes('<p>' + 'từ '.repeat(660) + '</p>')).toBe(3);
    expect(excerptFrom('<p>' + 'chữ '.repeat(100) + '</p>').length).toBeLessThanOrEqual(160);
    expect(escapeHtml('<b>"a" & b</b>')).toBe('&lt;b&gt;&quot;a&quot; &amp; b&lt;/b&gt;');
  });
});

describe('giờ Việt Nam', () => {
  it('ngày VN của thời điểm UTC tối muộn', () => {
    // 20/11 18:30 UTC = 21/11 01:30 giờ VN
    expect(vnDateKey(new Date('2026-11-20T18:30:00Z'))).toBe('2026-11-21');
  });
  it('khoảng ngày VN ra UTC', () => {
    const range = vnDayRange('2026-11-21');
    expect(range.gte.toISOString()).toBe('2026-11-20T17:00:00.000Z');
    expect(range.lt.toISOString()).toBe('2026-11-21T17:00:00.000Z');
  });
  it('cột ngày không lệch múi giờ', () => {
    expect(formatDateOnly(dateOnly('2026-11-21'))).toBe('21/11/2026');
    expect(parseVnDateTime('2026-11-21T09:30').toISOString()).toBe('2026-11-21T02:30:00.000Z');
  });
});

describe('tiền', () => {
  it('định dạng và đọc lại', () => {
    expect(formatMoney(1500000)).toBe('1.500.000 ₫');
    expect(parseMoney('1.500.000đ')).toBe(1500000);
    expect(parseMoney(undefined)).toBe(0);
  });
});
