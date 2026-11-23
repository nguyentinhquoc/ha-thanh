/**
 * Các trường "mỗi dòng 1 mục" của trang dịch vụ (sửa bằng ô textarea trong admin):
 *   highlights / steps : "Tiêu đề | mô tả"
 *   priceItems         : "Gói | Giá | mô tả"
 *   signs / concerns   : mỗi dòng 1 ý
 */

const splitLines = (text: string | null | undefined): string[] =>
  (text ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^[-•*]\s*/, ''))
    .filter(Boolean);

export interface TitledItem {
  title: string;
  text: string;
}

export interface PriceItem {
  name: string;
  price: string;
  note: string;
}

export function parseLines(text: string | null | undefined, max = 30): string[] {
  return splitLines(text).slice(0, max);
}

export function parseTitled(text: string | null | undefined, max = 12): TitledItem[] {
  return splitLines(text)
    .slice(0, max)
    .map((line) => {
      const [title, ...rest] = line.split('|');
      return { title: title.trim(), text: rest.join('|').trim() };
    })
    .filter((item) => item.title);
}

export function parsePrices(text: string | null | undefined, max = 12): PriceItem[] {
  return splitLines(text)
    .slice(0, max)
    .map((line) => {
      const [name, price, ...note] = line.split('|');
      return { name: name.trim(), price: (price ?? '').trim() || 'Liên hệ', note: note.join('|').trim() };
    })
    .filter((item) => item.name);
}

/** Chuẩn hoá lại chữ nhiều dòng trước khi lưu: bỏ dòng trống, khoảng trắng thừa, giới hạn số dòng */
export function normalizeLines(text: string | null | undefined, max = 30): string | null {
  const lines = splitLines(text)
    .slice(0, max)
    .map((line) =>
      line
        .split('|')
        .map((part) => part.trim())
        .join(' | '),
    );
  return lines.length ? lines.join('\n') : null;
}
