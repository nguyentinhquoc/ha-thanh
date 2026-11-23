import { backoffMs, MAX_ATTEMPTS } from './telegram/outbox.service.js';
import { withTableOfContents, faqJsonLd } from './public-site/seo.js';
import { answerToHtml } from './faq/dto/faq.dto.js';
import { postSchema } from './blog/dto/blog.dto.js';
import { bookingSchema } from './clinic/dto/clinic.dto.js';

describe('outbox Telegram', () => {
  it('chờ tăng dần, tôn trọng retry_after của Telegram', () => {
    expect(backoffMs(1)).toBe(10000);
    expect(backoffMs(2)).toBe(30000);
    expect(backoffMs(3)).toBe(90000);
    expect(backoffMs(2, 7)).toBe(8000);
    expect(MAX_ATTEMPTS).toBe(6);
  });
});

describe('mục lục bài viết', () => {
  it('gắn id cho h2/h3, không trùng, giữ id có sẵn', () => {
    const { html, toc } = withTableOfContents('<h2>Giới thiệu</h2><p>x</p><h3>Chi tiết</h3><h2>Giới thiệu</h2><h2 id="san">Có sẵn</h2>');
    expect(toc.map((t) => t.id)).toEqual(['gioi-thieu', 'chi-tiet', 'gioi-thieu-2', 'san']);
    expect(html).toContain('<h2 id="gioi-thieu">Giới thiệu</h2>');
    expect(html).toContain('<h2 id="gioi-thieu-2">');
    expect(html).toContain('<h2 id="san">Có sẵn</h2>');
  });
});

describe('FAQ', () => {
  it('chữ thường tự chia đoạn và escape', () => {
    expect(answerToHtml('Dòng 1\nDòng 2\n\nĐoạn <2>')).toBe('<p>Dòng 1<br>Dòng 2</p><p>Đoạn &lt;2&gt;</p>');
  });
  it('HTML cơ bản được giữ, thẻ nguy hiểm bị bỏ', () => {
    expect(answerToHtml('<p><strong>Có</strong><script>x()</script></p>')).toBe('<p><strong>Có</strong></p>');
  });
  it('JSON-LD FAQPage dùng chữ thuần', () => {
    const data = faqJsonLd([{ question: 'Đau không?', answer: '<p>Không <b>đau</b></p>' }]);
    expect(data.mainEntity[0].acceptedAnswer.text).toBe('Không đau');
  });
});

describe('validate bài viết', () => {
  const base = { title: 'Bài thử nghiệm', content: '<p>Nội dung</p>' };
  it('slug sai định dạng bị từ chối', () => {
    expect(postSchema.safeParse({ ...base, slug: 'Có Dấu' }).success).toBe(false);
    expect(postSchema.safeParse({ ...base, slug: 'khong-dau-123' }).success).toBe(true);
  });
  it('thẻ: tách dấu phẩy, bỏ trùng (giữ cách viết nhập trước), bỏ thẻ quá ngắn', () => {
    const parsed = postSchema.parse({ ...base, tags: 'Trẻ em, trẻ em,  hẹp bao quy đầu ,x' });
    expect(parsed.tags).toEqual(['Trẻ em', 'hẹp bao quy đầu']);
  });
  it('nội dung được sanitize khi parse', () => {
    expect(postSchema.parse({ ...base, content: '<p>a</p><script>b</script>' }).content).toBe('<p>a</p>');
  });
});

describe('validate form đặt lịch', () => {
  it('chuẩn hoá SĐT, báo lỗi tiếng Việt', () => {
    expect(bookingSchema.parse({ ho_ten: 'Nguyễn A', so_dien_thoai: '+84 913 176 135' }).so_dien_thoai).toBe('0913176135');
    const bad = bookingSchema.safeParse({ ho_ten: 'A', so_dien_thoai: '123', ngay_hen: '21/11/2026' });
    expect(bad.success).toBe(false);
    expect(bad.error!.issues.map((i) => i.path[0]).sort()).toEqual(['ho_ten', 'ngay_hen', 'so_dien_thoai']);
  });
});
