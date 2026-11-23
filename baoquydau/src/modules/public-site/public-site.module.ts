import { Module } from '@nestjs/common';
import { FaqModule } from '../faq/faq.module.js';
import { BlogModule } from '../blog/blog.module.js';
import { PublicPagesController } from './public-pages.controller.js';
import { BlogPublicController } from './blog-public.controller.js';
import { SeoFilesController } from './seo-files.controller.js';
import { ServicesPublicController } from './services-public.controller.js';

@Module({
  imports: [FaqModule, BlogModule],
  controllers: [SeoFilesController, BlogPublicController, ServicesPublicController, PublicPagesController],
})
export class PublicSiteModule {}
