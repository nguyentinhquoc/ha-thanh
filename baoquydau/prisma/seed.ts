/**
 * Dữ liệu ban đầu: tài khoản quản trị (lấy từ SEED_ADMIN_* trong .env), bảng giá thu tiền, danh mục blog,
 * 8 câu hỏi thường gặp của landing page cũ và 6 trang dịch vụ (prisma/seed-data/services.ts).
 * Chạy lại nhiều lần không bị trùng: npm run db:seed
 */
import 'dotenv/config';
import argon2 from 'argon2';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { createDbAdapter } from '../src/common/prisma/db-adapter.js';
import { CIRCUMCISION_FAQ_QUESTIONS, CIRCUMCISION_FEATURED, SERVICE_PAGES } from './seed-data/services.js';

const prisma = new PrismaClient({ adapter: createDbAdapter(process.env.DATABASE_URL!, 2) });

const SERVICES = [
  { name: 'Khám & tư vấn', price: 0 },
  { name: 'Cắt bao quy đầu – trẻ em', price: 0 },
  { name: 'Cắt bao quy đầu – người lớn', price: 0 },
  { name: 'Cắt bao quy đầu – trường hợp đặc biệt', price: 0 },
  { name: 'Tái khám / thay băng', price: 0 },
  { name: 'Điều trị hội chứng ống cổ tay', price: 0 },
  { name: 'Bó bột', price: 0 },
  { name: 'Găm bi', price: 0 },
  { name: 'Thẩm mỹ vùng kín', price: 0 },
  { name: 'Massage trị liệu (1 buổi)', price: 0 },
];

const CATEGORIES = [
  { name: 'Kiến thức bao quy đầu', slug: 'kien-thuc-bao-quy-dau', description: 'Hẹp, dài, viêm bao quy đầu: dấu hiệu, nguyên nhân và hướng xử trí.' },
  { name: 'Chăm sóc sau thủ thuật', slug: 'cham-soc-sau-thu-thuat', description: 'Hướng dẫn vệ sinh, dùng thuốc, kiêng cữ sau cắt bao quy đầu.' },
  { name: 'Sức khỏe nam giới', slug: 'suc-khoe-nam-gioi', description: 'Kiến thức nam khoa và chăm sóc sức khỏe cho nam giới.' },
  { name: 'Cơ xương khớp & chấn thương', slug: 'co-xuong-khop', description: 'Hội chứng ống cổ tay, gãy xương, bong gân, đau cổ vai gáy và phục hồi vận động.' },
  { name: 'Sức khỏe phụ nữ', slug: 'suc-khoe-phu-nu', description: 'Chăm sóc và thẩm mỹ vùng kín, sức khỏe sau sinh.' },
];

const FAQS = [
  ['Cắt bao quy đầu có đau không?', 'Thủ thuật được gây tê tại chỗ nên trong lúc làm bạn hầu như không cảm thấy đau. Sau khi hết thuốc tê có thể hơi đau nhẹ, được kiểm soát bằng thuốc giảm đau theo chỉ định của bác sĩ.'],
  ['Thủ thuật mất bao lâu, có phải nằm viện không?', 'Thủ thuật thường diễn ra trong khoảng 30–60 phút, không cần nằm viện. Bạn có thể về nhà trong ngày sau khi bác sĩ kiểm tra.'],
  ['Bao lâu thì vết thương lành?', 'Thường sau khoảng 1–2 tuần vết thương khô và ổn định; thời gian lành hoàn toàn khoảng 4–6 tuần tùy cơ địa và cách chăm sóc.'],
  ['Bao lâu thì có thể quan hệ trở lại?', 'Nên kiêng quan hệ và thủ dâm khoảng 4–6 tuần, hoặc theo thời gian bác sĩ dặn khi tái khám.'],
  ['Cắt bao quy đầu có ảnh hưởng chức năng sinh lý không?', 'Khi được thực hiện đúng kỹ thuật, thủ thuật không ảnh hưởng đến khả năng cương dương hay sinh sản. Nhiều trường hợp còn cải thiện chất lượng sinh hoạt vợ chồng.'],
  ['Độ tuổi nào nên cắt bao quy đầu?', 'Tùy tình trạng cụ thể. Với trẻ nhỏ, hẹp bao quy đầu sinh lý có thể tự cải thiện theo tuổi; bác sĩ sẽ thăm khám để quyết định thời điểm phù hợp.'],
  ['Chi phí cắt bao quy đầu là bao nhiêu?', 'Chi phí phụ thuộc tình trạng thực tế và phương pháp phù hợp. Bác sĩ sẽ báo giá rõ ràng sau khi thăm khám; bạn có thể gọi 0913 176 135 để được tư vấn trước.'],
  ['Thông tin của tôi có được bảo mật không?', 'Có. Mọi thông tin cá nhân và tình trạng sức khỏe của bạn đều được phòng khám giữ kín.'],
];

async function main() {
  const email = (process.env.SEED_ADMIN_EMAIL ?? '').trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD ?? '';
  if (!email || password.length < 8) throw new Error('Cần SEED_ADMIN_EMAIL và SEED_ADMIN_PASSWORD (≥ 8 ký tự) trong .env');
  if (/change-me/i.test(password)) throw new Error('SEED_ADMIN_PASSWORD đang là giá trị mẫu trong .env.example, hãy đổi mật khẩu khác');

  const existing = await prisma.user.findUnique({ where: { email } });
  if (!existing) {
    await prisma.user.create({
      data: { email, fullName: process.env.SEED_ADMIN_NAME || 'Quản trị', role: 'ADMIN', passwordHash: await argon2.hash(password) },
    });
    console.log(`✔ Tạo tài khoản quản trị ${email}`);
  } else {
    console.log(`• Tài khoản ${email} đã có, giữ nguyên mật khẩu`);
  }

  if ((await prisma.service.count()) === 0) {
    await prisma.service.createMany({ data: SERVICES.map((s, i) => ({ ...s, sortOrder: i + 1 })) });
    console.log(`✔ Thêm ${SERVICES.length} mục thu tiền (giá 0 ₫ – vào "Bảng giá thu tiền" để cập nhật)`);
  }

  for (const [index, category] of CATEGORIES.entries()) {
    await prisma.category.upsert({ where: { slug: category.slug }, update: {}, create: { ...category, sortOrder: index + 1 } });
  }
  console.log(`✔ Danh mục blog: ${CATEGORIES.map((c) => c.name).join(', ')}`);

  if ((await prisma.faq.count()) === 0) {
    await prisma.faq.createMany({
      data: FAQS.map(([question, answer], i) => ({ question, answer: `<p>${answer}</p>`, isFeatured: true, sortOrder: i + 1 })),
    });
    console.log(`✔ Thêm ${FAQS.length} câu hỏi thường gặp`);
  }

  await seedServicePages();
}

/** Tạo trang dịch vụ còn thiếu (theo slug) kèm FAQ của nó; không ghi đè trang đã có / đã sửa trong admin */
async function seedServicePages() {
  const created: string[] = [];
  for (const [index, { faqs, ...page }] of SERVICE_PAGES.entries()) {
    if (await prisma.servicePage.findUnique({ where: { slug: page.slug }, select: { id: true } })) continue;
    const row = await prisma.servicePage.create({ data: { ...page, sortOrder: (index + 1) * 10 } });
    if (faqs.length) {
      await prisma.faq.createMany({
        data: faqs.map(([question, answer], i) => ({
          question,
          answer: `<p>${answer}</p>`,
          servicePageId: row.id,
          // Câu đầu của mỗi dịch vụ lên trang chủ (trang chủ giờ là trang chung của phòng khám)
          isFeatured: i === 0,
          sortOrder: 100 + index * 10 + i,
        })),
      });
    }
    created.push(page.name);

    // Lần đầu có trang cắt bao quy đầu: chuyển các câu hỏi mẫu của landing cũ sang dịch vụ này,
    // chỉ giữ vài câu nổi bật để trang chủ có câu hỏi của nhiều dịch vụ
    if (page.slug === 'cat-bao-quy-dau') {
      const moved = await prisma.faq.updateMany({
        where: { question: { in: CIRCUMCISION_FAQ_QUESTIONS }, servicePageId: null },
        data: { servicePageId: row.id },
      });
      await prisma.faq.updateMany({
        where: { servicePageId: row.id, question: { notIn: CIRCUMCISION_FEATURED } },
        data: { isFeatured: false },
      });
      if (moved.count) console.log(`✔ Gán ${moved.count} câu hỏi mẫu cho dịch vụ ${page.name}`);
    }
  }
  console.log(created.length ? `✔ Thêm trang dịch vụ: ${created.join(', ')}` : '• Trang dịch vụ đã có đủ, giữ nguyên');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
