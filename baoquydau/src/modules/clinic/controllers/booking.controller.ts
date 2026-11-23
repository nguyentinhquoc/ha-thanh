import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { ZodValidationPipe } from '../../../common/pipes/zod-validation.pipe.js';
import { CustomLoggerService } from '../../../common/logger/custom-logger.service.js';
import { requestIp } from '../../tracking/request-meta.js';
import { VisitService } from '../services/visit.service.js';
import { bookingSchema, type BookingDto } from '../dto/clinic.dto.js';

/** Form đặt lịch trên website (thay cho Google Apps Script + Google Sheet) */
@Controller('api/bookings')
export class BookingController {
  constructor(
    private readonly visits: VisitService,
    private readonly logger: CustomLoggerService,
  ) {}

  @Post()
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  async create(@Body(new ZodValidationPipe(bookingSchema)) dto: BookingDto, @Req() req: Request) {
    // Bot điền ô ẩn "website": trả thành công giả để bot không thử lại, không lưu gì
    if (dto.website) {
      this.logger.warn(`Bỏ qua booking nghi là bot (ô bẫy có dữ liệu) – SĐT ${dto.so_dien_thoai}, IP ${requestIp(req)}`, 'Booking');
      return { success: true, data: { code: null } };
    }
    return this.visits.createFromWeb(dto, { ip: requestIp(req), userAgent: req.get('user-agent') });
  }
}
