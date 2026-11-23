/**
 * Chuẩn hoá số điện thoại Việt Nam về dạng 0xxxxxxxxx (10 số).
 * Nhận "+84 913 176 135", "84913176135", "0913.176.135"... Trả null nếu không hợp lệ.
 */
export function normalizePhone(input: string | null | undefined): string | null {
  if (!input) return null;
  let digits = input.replace(/[^\d+]/g, '');
  if (digits.startsWith('+84')) digits = '0' + digits.slice(3);
  else if (digits.startsWith('84') && digits.length === 11) digits = '0' + digits.slice(2);
  digits = digits.replace(/\D/g, '');
  return /^0[35789]\d{8}$/.test(digits) ? digits : null;
}

/** Hiển thị dễ đọc: 0913176135 → "0913 176 135" */
export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return '';
  return /^\d{10}$/.test(phone) ? `${phone.slice(0, 4)} ${phone.slice(4, 7)} ${phone.slice(7)}` : phone;
}
