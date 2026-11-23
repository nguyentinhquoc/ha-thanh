/** Bỏ dấu tiếng Việt: "Cắt bao quy đầu" → "Cat bao quy dau" */
export function removeVietnameseTones(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

/** Tạo slug URL: "Cắt bao quy đầu có đau không?" → "cat-bao-quy-dau-co-dau-khong" */
export function slugify(text: string, maxLength = 120): string {
  const slug = removeVietnameseTones(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/[\s-]+/g, '-');
  return slug.slice(0, maxLength).replace(/-+$/, '');
}

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
