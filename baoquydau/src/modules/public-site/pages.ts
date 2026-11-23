import { CIRCUMCISION_SLUG, KNOWLEDGE_PAGES, SITE } from '../../config/site.js';
import type { StaticPage } from './seo.js';

const brand = 'Ngoại Hà Thành';

/** Các trang cố định của website phòng khám */
export const PAGES: Record<string, StaticPage> = {
  home: {
    key: 'home',
    path: '/',
    template: 'public/home.njk',
    navKey: 'home',
    h1: 'Phòng khám Ngoại Hà Thành – Ninh Bình',
    seo: {
      title: `${SITE.name} – Ninh Bình`,
      description:
        'Phòng khám Ngoại Hà Thành, 52 Tuệ Tĩnh, TP. Ninh Bình: cắt bao quy đầu, điều trị hội chứng ống cổ tay, bó bột, găm bi, thẩm mỹ cô bé, massage trị liệu. Bác sĩ chuyên khoa, tư vấn kín đáo. Hotline 0913 176 135.',
    },
  },
  'gioi-thieu': {
    key: 'gioi-thieu',
    path: '/gioi-thieu',
    template: 'public/gioi-thieu.njk',
    navKey: 'gioi-thieu',
    h1: 'Giới thiệu Phòng khám Ngoại Hà Thành',
    crumb: 'Giới thiệu',
    lead: 'Bác sĩ chuyên khoa nhiều năm công tác tại bệnh viện công lớn, quy trình chuẩn y khoa, tư vấn riêng tư.',
    seo: {
      title: `Giới thiệu ${SITE.name} – Ninh Bình`,
      description:
        'Phòng khám Ngoại Hà Thành tại 52 Tuệ Tĩnh, Ninh Bình: đội ngũ bác sĩ chuyên khoa ngoại, cơ sở vật chất hiện đại, cam kết an toàn và bảo mật thông tin người bệnh.',
    },
  },
  'dich-vu': {
    key: 'dich-vu',
    path: '/dich-vu',
    template: 'public/services/index.njk',
    navKey: 'dich-vu',
    h1: 'Dịch vụ tại Phòng khám Ngoại Hà Thành',
    crumb: 'Dịch vụ',
    lead: 'Ngoại khoa, nam khoa, chấn thương – chỉnh hình, thẩm mỹ và trị liệu phục hồi. Bác sĩ trực tiếp thăm khám, tư vấn riêng tư.',
    seo: {
      title: `Dịch vụ khám chữa bệnh | ${SITE.name} Ninh Bình`,
      description:
        'Các dịch vụ tại Phòng khám Ngoại Hà Thành Ninh Bình: cắt bao quy đầu, hội chứng ống cổ tay, bó bột gãy xương, găm bi, thẩm mỹ vùng kín, massage trị liệu. Đặt lịch: 0913 176 135.',
    },
  },
  'chi-phi': {
    key: 'chi-phi',
    path: '/chi-phi',
    template: 'public/chi-phi.njk',
    navKey: 'chi-phi',
    h1: 'Bảng giá dịch vụ tại Phòng khám Ngoại Hà Thành',
    crumb: 'Chi phí',
    lead: 'Bác sĩ thăm khám và báo giá rõ ràng trước khi thực hiện – không phát sinh ngoài báo giá.',
    seo: {
      title: `Bảng giá dịch vụ Ninh Bình | ${brand}`,
      description:
        'Chi phí cắt bao quy đầu, điều trị hội chứng ống cổ tay, bó bột, găm bi, thẩm mỹ vùng kín, massage trị liệu tại Phòng khám Ngoại Hà Thành Ninh Bình. Báo giá rõ ràng sau thăm khám.',
    },
  },
  'hoi-dap': {
    key: 'hoi-dap',
    path: '/hoi-dap',
    template: 'public/hoi-dap.njk',
    navKey: 'hoi-dap',
    h1: 'Hỏi đáp cùng bác sĩ',
    crumb: 'Hỏi đáp',
    lead: 'Những câu hỏi người bệnh hay hỏi bác sĩ, chia theo từng dịch vụ. Gọi 0913 176 135 để được giải đáp riêng tư.',
    seo: {
      title: `Hỏi đáp cùng bác sĩ | ${brand} Ninh Bình`,
      description:
        'Giải đáp thắc mắc về cắt bao quy đầu, hội chứng ống cổ tay, bó bột, găm bi, thẩm mỹ vùng kín và massage trị liệu từ bác sĩ Phòng khám Ngoại Hà Thành.',
    },
  },
  'lien-he': {
    key: 'lien-he',
    path: '/lien-he',
    template: 'public/lien-he.njk',
    navKey: 'lien-he',
    h1: 'Đặt lịch khám – Liên hệ',
    crumb: 'Liên hệ',
    lead: 'Để lại thông tin, phòng khám sẽ gọi lại tư vấn trong giờ làm việc.',
    seo: {
      title: `Đặt lịch khám – Liên hệ ${SITE.name}`,
      description:
        'Đặt lịch khám tại Phòng khám Ngoại Hà Thành: số 52 Tuệ Tĩnh, Nam Thành, Ninh Bình. Hotline 0913 176 135 – 098 381 66 26. Mở cửa 8h–22h, cả cuối tuần.',
    },
  },
};

/** 4 trang con thiết kế riêng của dịch vụ cắt bao quy đầu (nội dung trong views/public/services/cat-bao-quy-dau/) */
const SUBPAGE_META: Record<(typeof KNOWLEDGE_PAGES)[number]['key'], Omit<StaticPage, 'key' | 'path' | 'template' | 'navKey'>> = {
  'dau-hieu': {
    h1: 'Dấu hiệu cần cắt bao quy đầu',
    crumb: 'Dấu hiệu cần cắt',
    lead: 'Hẹp, dài hay viêm bao quy đầu tái phát? Nhận biết sớm để được bác sĩ tư vấn đúng thời điểm.',
    seo: {
      title: `Dấu hiệu cần cắt bao quy đầu | ${brand}`,
      description:
        'Các dấu hiệu hẹp bao quy đầu, dài bao quy đầu, viêm bao quy đầu tái phát ở người lớn và trẻ em – khi nào nên đi khám và cắt bao quy đầu.',
    },
  },
  'loi-ich': {
    h1: 'Cắt bao quy đầu có lợi ích gì?',
    crumb: 'Lợi ích khi cắt',
    lead: 'Vệ sinh dễ dàng hơn, giảm nguy cơ viêm nhiễm và cải thiện chất lượng sinh hoạt.',
    seo: {
      title: `Lợi ích của cắt bao quy đầu | ${brand}`,
      description:
        'Cắt bao quy đầu giúp vệ sinh dễ dàng, giảm viêm nhiễm, phòng ngừa bệnh lây qua đường tình dục và cải thiện đời sống vợ chồng. Tìm hiểu lợi ích cùng bác sĩ.',
    },
  },
  'quy-trinh': {
    h1: 'Cắt bao quy đầu diễn ra như thế nào?',
    crumb: 'Quy trình thực hiện',
    lead: 'Thăm khám – tư vấn – thủ thuật gây tê tại chỗ – theo dõi và tái khám, về trong ngày.',
    seo: {
      title: `Quy trình cắt bao quy đầu an toàn | ${brand}`,
      description:
        'Quy trình cắt bao quy đầu 4 bước tại Phòng khám Ngoại Hà Thành: thăm khám và tư vấn, chuẩn bị theo chỉ định, thủ thuật gây tê tại chỗ trong phòng vô khuẩn, chăm sóc và tái khám.',
    },
  },
  'cham-soc': {
    h1: 'Hướng dẫn chăm sóc sau cắt bao quy đầu',
    crumb: 'Chăm sóc sau cắt',
    lead: 'Vệ sinh, dùng thuốc, kiêng cữ đúng cách để vết thương mau lành.',
    seo: {
      title: `Chăm sóc sau cắt bao quy đầu | ${brand}`,
      description:
        'Hướng dẫn chăm sóc sau cắt bao quy đầu: vệ sinh vết thương, thay băng, ăn uống, kiêng quan hệ và các dấu hiệu cần quay lại phòng khám ngay.',
    },
  },
};

export const CIRCUMCISION_SUBPAGES: StaticPage[] = KNOWLEDGE_PAGES.map((page) => ({
  key: page.key,
  path: page.href,
  template: `public/services/${CIRCUMCISION_SLUG}/${page.key}.njk`,
  navKey: 'dich-vu',
  ...SUBPAGE_META[page.key],
}));

export const BLOG_SEO = {
  title: `Blog sức khỏe | ${SITE.name}`,
  description:
    'Kiến thức sức khỏe nam khoa, chấn thương – chỉnh hình, thẩm mỹ và phục hồi chức năng do bác sĩ Phòng khám Ngoại Hà Thành Ninh Bình biên soạn.',
};
