import { Module } from '@nestjs/common';
import { TelegramModule } from '../telegram/telegram.module.js';
import { TiktokService } from './tiktok.service.js';
import { TrackingController } from './tracking.controller.js';

@Module({
  imports: [TelegramModule],
  controllers: [TrackingController],
  providers: [TiktokService],
  exports: [TiktokService],
})
export class TrackingModule {}
