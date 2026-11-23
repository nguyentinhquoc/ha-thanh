import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { BadRequestException, Controller, Post, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import sharp, { type OutputInfo } from 'sharp';
import { AdminAuthGuard } from '../../common/auth/admin-auth.guard.js';
import { Roles } from '../../common/auth/roles.decorator.js';
import { PUBLIC_DIR } from '../../common/view/nunjucks.js';
import { slugify } from '../../common/utils/slugify.js';
import { vnNow } from '../../common/utils/vn-time.js';

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_WIDTH = 1600;

/**
 * Upload ảnh cho bài viết (TinyMCE, ảnh bìa, ảnh OG).
 * sharp đọc thử để chắc là ảnh thật, xoay theo EXIF, thu về rộng tối đa 1600px, lưu webp.
 * Trả { location } đúng định dạng TinyMCE cần.
 */
@Controller('api/admin/media')
@UseGuards(AdminAuthGuard)
@Roles('ADMIN', 'EDITOR')
export class MediaController {
  @Post()
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_BYTES, files: 1 } }))
  async upload(@UploadedFile() file?: Express.Multer.File) {
    if (!file) throw new BadRequestException({ success: false, message: 'Chưa chọn ảnh (tối đa 5 MB)' });

    let output: { data: Buffer; info: OutputInfo };
    try {
      output = await sharp(file.buffer, { limitInputPixels: 40_000_000 })
        .rotate()
        .resize({ width: MAX_WIDTH, withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer({ resolveWithObject: true });
    } catch {
      throw new BadRequestException({ success: false, message: 'File không phải ảnh hợp lệ (JPG, PNG, WEBP, GIF)' });
    }

    const now = vnNow();
    const folder = path.join('uploads', now.format('YYYY'), now.format('MM'));
    // multer đọc tên file theo latin1 → đổi lại UTF-8 để giữ đúng tiếng Việt khi tạo slug
    const originalName = Buffer.from(file.originalname, 'latin1').toString('utf8');
    const base = slugify(path.parse(originalName).name, 60) || 'anh';
    const name = `${base}-${randomUUID().slice(0, 8)}.webp`;
    await fs.mkdir(path.join(PUBLIC_DIR, folder), { recursive: true });
    await fs.writeFile(path.join(PUBLIC_DIR, folder, name), output.data);

    const location = `/${folder.split(path.sep).join('/')}/${name}`;
    return { success: true, location, width: output.info.width, height: output.info.height };
  }
}
