import { normalizeLines, parseLines, parsePrices, parseTitled } from './service-lines.js';
import { servicePageSchema } from './dto/service-page.dto.js';
import { serviceJsonLd } from '../public-site/seo.js';

describe('các ô "mỗi dòng 1 mục" của trang dịch vụ', () => {
  it('bỏ dòng trống, gạch đầu dòng, khoảng trắng; giới hạn số dòng', () => {
    expect(parseLines('  - Tê bì ngón tay \r\n\n• Đau về đêm\n*  Yếu tay')).toEqual(['Tê bì ngón tay', 'Đau về đêm', 'Yếu tay']);
    expect(parseLines('a\nb\nc', 2)).toEqual(['a', 'b']);
    expect(parseLines(null)).toEqual([]);
  });

  it('tách "Tiêu đề | mô tả", cho phép không có mô tả, giữ dấu | trong mô tả', () => {
    expect(parseTitled('Khám | Bác sĩ hỏi bệnh\nTư vấn\n | không tiêu đề\nA | b | c')).toEqual([
      { title: 'Khám', text: 'Bác sĩ hỏi bệnh' },
      { title: 'Tư vấn', text: '' },
      { title: 'A', text: 'b | c' },
    ]);
  });

  it('bảng giá: giá trống thành "Liên hệ"', () => {
    expect(parsePrices('Người lớn | 1.500.000đ | Gồm thuốc\nTrẻ em\nTái khám |  | Theo lịch')).toEqual([
      { name: 'Người lớn', price: '1.500.000đ', note: 'Gồm thuốc' },
      { name: 'Trẻ em', price: 'Liên hệ', note: '' },
      { name: 'Tái khám', price: 'Liên hệ', note: 'Theo lịch' },
    ]);
  });

  it('chuẩn hoá trước khi lưu: rỗng thành null', () => {
    expect(normalizeLines('  A|b  \n\n- C ')).toBe('A | b\nC');
    expect(normalizeLines('  \n ')).toBeNull();
  });
});

describe('validate trang dịch vụ', () => {
  const base = { name: 'Bó bột', heroTitle: 'Bó bột tại Ninh Bình', content: '<h2>A</h2><p>Nội dung</p>' };

  it('slug tự để trống, mặc định hiển thị, hotline chuẩn hoá', () => {
    const dto = servicePageSchema.parse({ ...base, hotline: '+84 983 816 626', signs: 'a\n\nb' });
    expect(dto.slug).toBeUndefined();
    expect(dto).toMatchObject({ isActive: true, showOnHome: true, icon: 'bi-heart-pulse', hotline: '0983816626', signs: 'a\nb' });
  });

  it('ảnh bìa phải có alt, ảnh trong nội dung phải có alt', () => {
    const cover = servicePageSchema.safeParse({ ...base, coverImage: '/uploads/a.webp' });
    expect(cover.success).toBe(false);
    const content = servicePageSchema.safeParse({ ...base, content: '<p><img src="/uploads/a.webp"></p>' });
    expect(content.success).toBe(false);
  });

  it('JSON-LD dùng đúng loại dịch vụ và trỏ về phòng khám', () => {
    const ld = serviceJsonLd({
      name: 'Massage trị liệu',
      slug: 'massage-tri-lieu',
      schemaType: 'MedicalTherapy',
      description: 'Giảm đau',
      image: null,
      updatedAt: new Date('2026-11-21T00:00:00Z'),
    });
    expect(ld['@type']).toBe('MedicalWebPage');
    expect(ld.about['@type']).toBe('MedicalTherapy');
    expect(JSON.stringify(ld)).toContain('/dich-vu/massage-tri-lieu');
  });
});
