import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query, Render, Req, UseGuards } from '@nestjs/common';
import { AdminAuthGuard } from '../../../common/auth/admin-auth.guard.js';
import { Roles } from '../../../common/auth/roles.decorator.js';
import { actorOf, type AppRequest } from '../../../common/auth/auth.types.js';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js';
import { ServicePagesService } from '../services/service-pages.service.js';
import { servicePath } from '../service-nav.store.js';
import {
  reorderServicePagesSchema,
  SERVICE_ICONS,
  servicePageSchema,
  toggleServicePageSchema,
  type ServicePageDto,
  type ToggleServicePageDto,
} from '../dto/service-page.dto.js';

@Controller('admin/trang-dich-vu')
@UseGuards(AdminAuthGuard)
@Roles('ADMIN', 'EDITOR')
export class ServicePagesPageController {
  constructor(private readonly pages: ServicePagesService) {}

  @Get()
  @Render('admin/service-pages/index.njk')
  async index(@Query('filter') filter?: string) {
    const trash = filter === 'trash';
    return { ...(await this.pages.adminList(trash)), trash, title: 'Trang dịch vụ' };
  }

  @Get('tao')
  @Render('admin/service-pages/form.njk')
  createForm() {
    return { page: null, icons: SERVICE_ICONS, title: 'Thêm dịch vụ' };
  }

  @Get(':id')
  @Render('admin/service-pages/form.njk')
  async editForm(@Param('id', ParseUUIDPipe) id: string) {
    const page = await this.pages.findForEdit(id);
    return { page, icons: SERVICE_ICONS, publicUrl: servicePath(page.slug), title: `Sửa dịch vụ: ${page.name}` };
  }
}

@Controller('api/admin/service-pages')
@UseGuards(AdminAuthGuard)
@Roles('ADMIN', 'EDITOR')
export class ServicePagesApiController {
  constructor(private readonly pages: ServicePagesService) {}

  @Post()
  create(@Body(new ZodValidationPipe(servicePageSchema)) dto: ServicePageDto, @Req() req: AppRequest) {
    return this.pages.create(dto, actorOf(req));
  }

  @Patch('reorder')
  reorder(@Body(new ZodValidationPipe(reorderServicePagesSchema)) dto: { ids: string[] }, @Req() req: AppRequest) {
    return this.pages.reorder(dto.ids, actorOf(req));
  }

  @Put(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(servicePageSchema)) dto: ServicePageDto, @Req() req: AppRequest) {
    return this.pages.update(id, dto, actorOf(req));
  }

  @Patch(':id')
  toggle(@Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(toggleServicePageSchema)) dto: ToggleServicePageDto, @Req() req: AppRequest) {
    return this.pages.toggle(id, dto, actorOf(req));
  }

  @Delete(':id')
  trash(@Param('id', ParseUUIDPipe) id: string, @Req() req: AppRequest) {
    return this.pages.trash(id, actorOf(req));
  }

  @Patch(':id/restore')
  restore(@Param('id', ParseUUIDPipe) id: string, @Req() req: AppRequest) {
    return this.pages.restore(id, actorOf(req));
  }

  @Delete(':id/permanent')
  destroy(@Param('id', ParseUUIDPipe) id: string, @Req() req: AppRequest) {
    return this.pages.destroy(id, actorOf(req));
  }
}
