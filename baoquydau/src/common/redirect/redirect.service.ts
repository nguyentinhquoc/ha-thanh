import { Injectable } from '@nestjs/common';
import type { PrismaTx } from '../prisma/prisma.service.js';

/** Lưu chuyển hướng 301 khi đổi slug, không để chuỗi chuyển hướng nhiều bước hay vòng lặp */
@Injectable()
export class RedirectService {
  async record(tx: PrismaTx, fromPath: string, toPath: string) {
    if (fromPath === toPath) return;
    // Đường dẫn mới đang là đích cũ của 1 chuyển hướng → bỏ chuyển hướng đó (tránh vòng lặp)
    await tx.slugRedirect.deleteMany({ where: { fromPath: toPath } });
    // Các chuyển hướng cũ trỏ về fromPath → trỏ thẳng về đường dẫn mới
    await tx.slugRedirect.updateMany({ where: { toPath: fromPath }, data: { toPath } });
    await tx.slugRedirect.upsert({ where: { fromPath }, update: { toPath }, create: { fromPath, toPath } });
  }

  /** Slug được dùng lại cho nội dung mới → chuyển hướng cũ từ đường dẫn đó không còn đúng */
  async release(tx: PrismaTx, path: string) {
    await tx.slugRedirect.deleteMany({ where: { fromPath: path } });
  }
}
