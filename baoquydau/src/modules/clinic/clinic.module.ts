import { Module } from '@nestjs/common';
import { TelegramModule } from '../telegram/telegram.module.js';
import { TrackingModule } from '../tracking/tracking.module.js';
import { CustomerService } from './services/customer.service.js';
import { CatalogService } from './services/catalog.service.js';
import { VisitService } from './services/visit.service.js';
import { ReportService } from './services/report.service.js';
import { DashboardService } from './services/dashboard.service.js';
import { VisitTelegramService } from './telegram/visit-telegram.service.js';
import { ClinicNotifyService } from './telegram/clinic-notify.service.js';
import { TelegramWebhookController } from './telegram/telegram-webhook.controller.js';
import { BookingController } from './controllers/booking.controller.js';
import { ClinicPagesController } from './controllers/clinic-pages.controller.js';
import { ClinicApiController } from './controllers/clinic-api.controller.js';
import { SettingsController } from './controllers/settings.controller.js';

@Module({
  imports: [TelegramModule, TrackingModule],
  controllers: [BookingController, ClinicPagesController, ClinicApiController, SettingsController, TelegramWebhookController],
  providers: [CustomerService, CatalogService, VisitService, ReportService, DashboardService, VisitTelegramService, ClinicNotifyService],
  exports: [VisitService, CatalogService],
})
export class ClinicModule {}
