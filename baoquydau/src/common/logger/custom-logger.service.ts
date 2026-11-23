import { ConsoleLogger, Injectable } from '@nestjs/common';

@Injectable()
export class CustomLoggerService extends ConsoleLogger {
  /** Ghi log nghiệp vụ ngắn gọn: "created Post 0193…" */
  logBusiness(action: string, entity: string, id?: string, extra?: string) {
    this.log([action, entity, id, extra].filter(Boolean).join(' '), 'Business');
  }
}
