/**
 * Danh sách dịch vụ đang hiển thị, giữ sẵn trong bộ nhớ cho menu, footer, form đặt lịch
 * (mọi trang đều cần → không truy vấn DB mỗi request). ServicePagesService làm mới sau mỗi lần sửa.
 */
export interface NavService {
  id: string;
  name: string;
  slug: string;
  menuLabel: string;
  icon: string;
  heroLead: string | null;
  showOnHome: boolean;
  concerns: string[];
}

let cache: NavService[] = [];

export function getNavServices(): NavService[] {
  return cache;
}

export function setNavServices(list: NavService[]): void {
  cache = list;
}

export function findNavService(slug: string | null | undefined): NavService | undefined {
  return slug ? cache.find((service) => service.slug === slug) : undefined;
}

export const servicePath = (slug: string) => `/dich-vu/${slug}`;
