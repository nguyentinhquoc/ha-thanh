import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { AdminAuthGuard } from '../../../common/auth/admin-auth.guard.js';
import { Roles } from '../../../common/auth/roles.decorator.js';
import { actorOf, type AppRequest } from '../../../common/auth/auth.types.js';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js';
import { VisitService } from '../services/visit.service.js';
import { CustomerService } from '../services/customer.service.js';
import { CatalogService } from '../services/catalog.service.js';
import {
  addItemSchema,
  changeStatusSchema,
  mergeCustomerSchema,
  paymentSchema,
  serviceSchema,
  updateCustomerSchema,
  updateVisitSchema,
  walkInSchema,
  type AddItemDto,
  type ChangeStatusDto,
  type PaymentDto,
  type ServiceDto,
  type UpdateCustomerDto,
  type UpdateVisitDto,
  type WalkInDto,
} from '../dto/clinic.dto.js';

@Controller('api/admin')
@UseGuards(AdminAuthGuard)
@Roles('ADMIN', 'RECEPTIONIST')
export class ClinicApiController {
  constructor(
    private readonly visits: VisitService,
    private readonly customers: CustomerService,
    private readonly catalog: CatalogService,
  ) {}

  // ─── Lượt khám ───

  @Post('visits')
  createWalkIn(@Body(new ZodValidationPipe(walkInSchema)) dto: WalkInDto, @Req() req: AppRequest) {
    return this.visits.createWalkIn(dto, actorOf(req));
  }

  @Patch('visits/:id')
  updateVisit(@Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(updateVisitSchema)) dto: UpdateVisitDto, @Req() req: AppRequest) {
    return this.visits.update(id, dto, actorOf(req));
  }

  @Post('visits/:id/status')
  changeStatus(@Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(changeStatusSchema)) dto: ChangeStatusDto, @Req() req: AppRequest) {
    return this.visits.changeStatus(id, dto.status, actorOf(req), { note: dto.note, scheduledAt: dto.scheduledAt });
  }

  @Post('visits/:id/items')
  addItem(@Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(addItemSchema)) dto: AddItemDto, @Req() req: AppRequest) {
    return this.visits.addItem(id, dto, actorOf(req));
  }

  @Delete('visits/:id/items/:itemId')
  removeItem(@Param('id', ParseUUIDPipe) id: string, @Param('itemId', ParseUUIDPipe) itemId: string, @Req() req: AppRequest) {
    return this.visits.removeItem(id, itemId, actorOf(req));
  }

  @Post('visits/:id/payments')
  addPayment(@Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(paymentSchema)) dto: PaymentDto, @Req() req: AppRequest) {
    return this.visits.addPayment(id, dto, actorOf(req));
  }

  @Delete('payments/:id')
  @Roles('ADMIN')
  removePayment(@Param('id', ParseUUIDPipe) id: string, @Req() req: AppRequest) {
    return this.visits.removePayment(id, actorOf(req));
  }

  @Delete('visits/:id')
  @Roles('ADMIN')
  removeVisit(@Param('id', ParseUUIDPipe) id: string, @Req() req: AppRequest) {
    return this.visits.remove(id, actorOf(req));
  }

  // ─── Khách hàng ───

  @Get('customers/lookup')
  lookup(@Query('phone') phone = '') {
    return this.customers.lookup(phone);
  }

  @Put('customers/:id')
  updateCustomer(@Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(updateCustomerSchema)) dto: UpdateCustomerDto, @Req() req: AppRequest) {
    return this.customers.update(id, dto, actorOf(req));
  }

  @Post('customers/:id/merge')
  @Roles('ADMIN')
  merge(@Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(mergeCustomerSchema)) dto: { targetId: string }, @Req() req: AppRequest) {
    return this.customers.merge(id, dto.targetId, actorOf(req));
  }

  // ─── Dịch vụ & bảng giá ───

  /** Dịch vụ đang dùng (ô chọn dịch vụ trong form khách vãng lai / lượt khám) */
  @Get('services')
  async activeServices() {
    const services = await this.catalog.list(true);
    return { success: true, data: services.map((s) => ({ id: s.id, name: s.name, price: s.price })) };
  }

  @Post('services')
  @Roles('ADMIN')
  createService(@Body(new ZodValidationPipe(serviceSchema)) dto: ServiceDto, @Req() req: AppRequest) {
    return this.catalog.create(dto, actorOf(req));
  }

  @Put('services/:id')
  @Roles('ADMIN')
  updateService(@Param('id', ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(serviceSchema)) dto: ServiceDto, @Req() req: AppRequest) {
    return this.catalog.update(id, dto, actorOf(req));
  }

  @Delete('services/:id')
  @Roles('ADMIN')
  removeService(@Param('id', ParseUUIDPipe) id: string, @Req() req: AppRequest) {
    return this.catalog.remove(id, actorOf(req));
  }
}
