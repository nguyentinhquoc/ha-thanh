/** Thông tin cố định của phòng khám, dùng chung cho mọi trang public và tin Telegram. */
export const SITE = {
  name: 'Phòng khám Ngoại Hà Thành',
  shortName: 'Ngoại Hà Thành',
  slogan: 'Chọn nghề y – Trọn y đức',
  /** Ghi vào Visit.site cho booking từ website này */
  siteKey: 'ha-thanh',
  hotline: '0913176135',
  hotlineText: '0913 176 135',
  hotline2: '0983816626',
  hotline2Text: '098 381 66 26',
  email: 'phongkhamngoaihathanh@gmail.com',
  address: 'Số 52, Đường Tuệ Tĩnh, Phường Nam Thành, TP. Ninh Bình',
  streetAddress: 'Số 52, Đường Tuệ Tĩnh, Phường Nam Thành',
  locality: 'Ninh Bình',
  zalo: 'https://zalo.me/0913176135',
  messenger: 'https://m.me/hathanhphongkhamngoaikhoaninhbinh',
  facebook: 'https://www.facebook.com/hathanhphongkhamngoaikhoaninhbinh',
  logo: '/assets/img/clinic/logo-ht.webp',
  ogImage: '/assets/img/clinic/og-banner.jpg',
  hours: ['Thứ 2 – Thứ 6: 8h00 – 22h00', 'Thứ 7 – Chủ nhật: 8h00 – 21h00'],
  tiktokPixel: 'DBJ9U8RC77UBKGR7MI7G',
} as const;

export interface NavItem {
  key: string;
  label: string;
  href: string;
  children?: NavItem[];
}

/** Dịch vụ có trang con thiết kế riêng (sửa trong code) */
export const CIRCUMCISION_SLUG = 'cat-bao-quy-dau';

/** 4 trang kiến thức – trang con của dịch vụ cắt bao quy đầu */
export const KNOWLEDGE_PAGES = [
  { key: 'dau-hieu', label: 'Dấu hiệu cần cắt', href: `/dich-vu/${CIRCUMCISION_SLUG}/dau-hieu`, legacy: '/dau-hieu-can-cat-bao-quy-dau' },
  { key: 'loi-ich', label: 'Lợi ích khi cắt', href: `/dich-vu/${CIRCUMCISION_SLUG}/loi-ich`, legacy: '/loi-ich-cat-bao-quy-dau' },
  { key: 'quy-trinh', label: 'Quy trình thực hiện', href: `/dich-vu/${CIRCUMCISION_SLUG}/quy-trinh`, legacy: '/quy-trinh-cat-bao-quy-dau' },
  { key: 'cham-soc', label: 'Chăm sóc sau cắt', href: `/dich-vu/${CIRCUMCISION_SLUG}/cham-soc`, legacy: '/cham-soc-sau-cat-bao-quy-dau' },
] as const;

/** Menu chính; mục "Dịch vụ" lấy danh sách con từ DB (navServices trong view) */
export const NAV: NavItem[] = [
  { key: 'home', label: 'Trang chủ', href: '/' },
  { key: 'gioi-thieu', label: 'Giới thiệu', href: '/gioi-thieu' },
  { key: 'dich-vu', label: 'Dịch vụ', href: '/dich-vu' },
  { key: 'chi-phi', label: 'Chi phí', href: '/chi-phi' },
  { key: 'blog', label: 'Blog', href: '/blog' },
  { key: 'hoi-dap', label: 'Hỏi đáp', href: '/hoi-dap' },
  { key: 'lien-he', label: 'Liên hệ', href: '/lien-he' },
];
