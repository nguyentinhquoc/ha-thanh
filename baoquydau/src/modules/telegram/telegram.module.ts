import { Module } from '@nestjs/common';
import { TelegramApiService } from './telegram-api.service.js';
import { OutboxService } from './outbox.service.js';
import { WebhookGuardService } from './webhook-guard.service.js';

@Module({
  providers: [TelegramApiService, OutboxService, WebhookGuardService],
  exports: [TelegramApiService, OutboxService, WebhookGuardService],
})
export class TelegramModule {}
