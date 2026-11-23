/** Địa chỉ https công khai (không phải localhost): yêu cầu của Telegram webhook, nút link và cấu hình production */
export function isPublicHttpsUrl(url: string): boolean {
  return url.startsWith('https://') && !/localhost|127\.0\.0\.1/.test(url);
}
