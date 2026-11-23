import { Global, Module } from '@nestjs/common';
import { SessionService } from './session.service.js';
import { AdminAuthGuard } from './admin-auth.guard.js';

@Global()
@Module({
  providers: [SessionService, AdminAuthGuard],
  exports: [SessionService, AdminAuthGuard],
})
export class AuthCoreModule {}
