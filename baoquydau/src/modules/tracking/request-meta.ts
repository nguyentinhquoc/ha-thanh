import type { Request } from 'express';

/** "Điện thoại" / "Máy tính" theo User-Agent */
export function deviceOf(userAgent: string | undefined): string {
  return /Mobi|Android|iPhone|iPad/i.test(userAgent ?? '') ? 'Điện thoại' : 'Máy tính';
}

/** Chỉ giữ chữ, số, khoảng trắng, _ - (tối đa 50 ký tự): giá trị UTM do người ngoài gửi lên, không cho chèn link / tên miền */
export function cleanTag(value?: string | null): string {
  return (value ?? '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 50);
}

/** Gộp "utm_source / utm_medium / utm_campaign" thành 1 dòng (đã lọc ký tự) */
export function utmLine(source?: string | null, medium?: string | null, campaign?: string | null): string {
  return [source, medium, campaign].map(cleanTag).filter(Boolean).join(' / ');
}

/** Đường dẫn trang nếu URL thuộc chính website, ngược lại null (không đưa link lạ vào nhóm Telegram) */
export function sitePath(url: string | null | undefined, appUrl: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.origin === new URL(appUrl).origin ? parsed.pathname.slice(0, 200) : null;
  } catch {
    return null;
  }
}

/** Lấy utm_* từ URL trang khách đang xem nếu form không gửi riêng */
export function utmFromUrl(url: string | undefined): { utmSource?: string; utmMedium?: string; utmCampaign?: string } {
  if (!url) return {};
  try {
    const params = new URL(url).searchParams;
    return {
      utmSource: params.get('utm_source') ?? undefined,
      utmMedium: params.get('utm_medium') ?? undefined,
      utmCampaign: params.get('utm_campaign') ?? undefined,
    };
  } catch {
    return {};
  }
}

export function requestIp(req: Request): string | undefined {
  return req.ip?.replace(/^::ffff:/, '');
}
