import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Render, Req, UseGuards } from '@nestjs/common';
import { AdminAuthGuard } from '../../../common/auth/admin-auth.guard.js';
import { Roles } from '../../../common/auth/roles.decorator.js';
import { actorOf, type AppRequest } from '../../../common/auth/auth.types.js';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js';
import { FaqService, HOME_FAQ_LIMIT, SERVICE_FAQ_LIMIT } from '../services/faq.service.js';
import { ServicePagesService } from '../../services/services/service-pages.service.js';
import {
  createFaqSchema,
  reorderFaqSchema,
  updateFaqSchema,
  type CreateFaqDto,
  type ReorderFaqDto,
  type UpdateFaqDto,
} from '../dto/faq.dto.js';

@Controller('admin/hoi-dap')
@UseGuards(AdminAuthGuard)
@Roles('ADMIN', 'EDITOR')
export class FaqPageController {
  constructor(
    private readonly faqs: FaqService,
    private readonly services: ServicePagesService,
  ) {}

  @Get()
  @Render('admin/faqs/index.njk')
  async index(@Query('page') page?: string, @Query('q') q?: string, @Query('filter') filter?: string, @Query('service') service?: string) {
    const safeFilter = filter === 'featured' || filter === 'hidden' || filter === 'trash' ? filter : '';
    const serviceOptions = await this.services.options();
    const safeService = service === 'none' || serviceOptions.some((s) => s.id === service) ? service! : '';
    const data = await this.faqs.adminList({
      page: Math.max(1, parseInt(page ?? '1', 10) || 1),
      q: q?.trim() || undefined,
      filter: safeFilter,
      service: safeService,
    });
    return {
      ...data,
      query: { q: q ?? '', filter: safeFilter, service: safeService },
      serviceOptions,
      homeLimit: HOME_FAQ_LIMIT,
      serviceLimit: SERVICE_FAQ_LIMIT,
      title: 'Hỏi đáp (FAQ)',
    };
  }
}

@Controller('api/admin/faqs')
@UseGuards(AdminAuthGuard)
@Roles('ADMIN', 'EDITOR')
export class FaqApiController {
  constructor(private readonly faqs: FaqService) {}

  @Post()
  create(@Body(new ZodValidationPipe(createFaqSchema)) dto: CreateFaqDto, @Req() req: AppRequest) {
    return this.faqs.create(dto, actorOf(req));
  }

  @Patch('reorder')
  reorder(@Body(new ZodValidationPipe(reorderFaqSchema)) dto: ReorderFaqDto, @Req() req: AppRequest) {
    return this.faqs.reorder(dto.ids, actorOf(req));
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateFaqSchema)) dto: UpdateFaqDto,
    @Req() req: AppRequest,
  ) {
    return this.faqs.update(id, dto, actorOf(req));
  }

  @Delete(':id')
  trash(@Param('id', ParseUUIDPipe) id: string, @Req() req: AppRequest) {
    return this.faqs.trash(id, actorOf(req));
  }

  @Patch(':id/restore')
  restore(@Param('id', ParseUUIDPipe) id: string, @Req() req: AppRequest) {
    return this.faqs.restore(id, actorOf(req));
  }

  @Delete(':id/permanent')
  destroy(@Param('id', ParseUUIDPipe) id: string, @Req() req: AppRequest) {
    return this.faqs.destroy(id, actorOf(req));
  }
}
