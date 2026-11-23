import { Global, Module } from '@nestjs/common';
import { ServicePagesService } from './services/service-pages.service.js';
import { ServicePagesApiController, ServicePagesPageController } from './controllers/service-pages-admin.controller.js';

/** Trang dịch vụ (CMS). Global: FAQ, blog, đặt lịch, trang public đều cần danh sách dịch vụ */
@Global()
@Module({
  controllers: [ServicePagesPageController, ServicePagesApiController],
  providers: [ServicePagesService],
  exports: [ServicePagesService],
})
export class ServicesModule {}
