import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service.js';
import { CustomLoggerService } from './logger/custom-logger.service.js';
import { AuditService } from './audit/audit.service.js';
import { RedirectService } from './redirect/redirect.service.js';

@Global()
@Module({
  providers: [PrismaService, CustomLoggerService, AuditService, RedirectService],
  exports: [PrismaService, CustomLoggerService, AuditService, RedirectService],
})
export class CommonModule {}
