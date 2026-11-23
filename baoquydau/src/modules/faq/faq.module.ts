import { Module } from '@nestjs/common';
import { FaqService } from './services/faq.service.js';
import { FaqApiController, FaqPageController } from './controllers/faq-admin.controller.js';

@Module({
  controllers: [FaqPageController, FaqApiController],
  providers: [FaqService],
  exports: [FaqService],
})
export class FaqModule {}
