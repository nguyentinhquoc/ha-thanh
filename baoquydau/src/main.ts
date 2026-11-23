import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configureApp } from './bootstrap.js';
import { env } from './config/env.js';
import { CustomLoggerService } from './common/logger/custom-logger.service.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: new CustomLoggerService(),
  });
  configureApp(app);
  await app.listen(env.PORT);
  new CustomLoggerService().log(`Đang chạy tại ${env.APP_URL} (cổng ${env.PORT})`, 'Bootstrap');
}

await bootstrap();
