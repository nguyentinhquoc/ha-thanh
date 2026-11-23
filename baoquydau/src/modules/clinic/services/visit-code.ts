import type { PrismaTx } from '../../../common/prisma/prisma.service.js';
import { vnNow } from '../../../common/utils/vn-time.js';

/**
 * Mã lượt khám theo ngày Việt Nam: HT-261120-001, HT-261120-002…
 * Tăng bộ đếm bằng 1 câu INSERT … ON DUPLICATE KEY UPDATE (nguyên tử trên MySQL); dòng đếm bị khoá
 * tới khi transaction kết thúc nên 2 booking cùng lúc không thể nhận trùng số.
 * Phải gọi trong prisma.$transaction(async (tx) => …).
 */
export async function nextVisitCode(tx: PrismaTx, at: Date = new Date()): Promise<string> {
  const day = vnNow(at).format('YYMMDD');
  await tx.$executeRaw`INSERT INTO \`DailyCounter\` (date, seq) VALUES (${day}, 1) ON DUPLICATE KEY UPDATE seq = seq + 1`;
  const counter = await tx.dailyCounter.findUniqueOrThrow({ where: { date: day } });
  return `HT-${day}-${String(counter.seq).padStart(3, '0')}`;
}
