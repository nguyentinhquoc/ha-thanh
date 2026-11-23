import { Module } from '@nestjs/common';
import { PostService } from './services/post.service.js';
import { TaxonomyService } from './services/taxonomy.service.js';
import { BlogPublicService } from './services/blog-public.service.js';
import { BlogApiController, BlogPageController } from './controllers/blog-admin.controller.js';

@Module({
  controllers: [BlogPageController, BlogApiController],
  providers: [PostService, TaxonomyService, BlogPublicService],
  exports: [BlogPublicService],
})
export class BlogModule {}
