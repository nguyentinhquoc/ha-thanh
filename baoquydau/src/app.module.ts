import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { CommonModule } from './common/common.module.js';
import { AuthCoreModule } from './common/auth/auth.module.js';
import { AppExceptionFilter } from './common/filters/app-exception.filter.js';
import { UsersModule } from './modules/users/users.module.js';
import { ServicesModule } from './modules/services/services.module.js';
import { FaqModule } from './modules/faq/faq.module.js';
import { BlogModule } from './modules/blog/blog.module.js';
import { MediaModule } from './modules/media/media.module.js';
import { TelegramModule } from './modules/telegram/telegram.module.js';
import { TrackingModule } from './modules/tracking/tracking.module.js';
import { ClinicModule } from './modules/clinic/clinic.module.js';
import { PublicSiteModule } from './modules/public-site/public-site.module.js';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    // Mặc định 120 request / phút / IP; form đặt lịch, đăng nhập… đặt giới hạn riêng chặt hơn
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60000, limit: 120 }]),
    CommonModule,
    AuthCoreModule,
    UsersModule,
    ServicesModule,
    FaqModule,
    BlogModule,
    MediaModule,
    TelegramModule,
    TrackingModule,
    ClinicModule,
    // Để cuối: route /blog/:slug, / ... không che route khác
    PublicSiteModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_FILTER, useClass: AppExceptionFilter },
  ],
})
export class AppModule {}
