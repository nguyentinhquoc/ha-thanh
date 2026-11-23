import { Injectable } from '@nestjs/common';
import { env } from '../../config/env.js';

export class TelegramApiError extends Error {
  constructor(
    message: string,
    readonly code: number,
    /** Giây phải chờ (Telegram báo 429) */
    readonly retryAfter?: number,
  ) {
    super(message);
  }

  /** Lỗi do dữ liệu (400/403): gửi lại cũng vô ích */
  get permanent(): boolean {
    return this.code === 400 || this.code === 403 || this.code === 404;
  }
}

interface TelegramResponse<T> {
  ok: boolean;
  result?: T;
  description?: string;
  error_code?: number;
  parameters?: { retry_after?: number };
}

/** Gọi Bot API. Token chỉ nằm ở server (biến môi trường), không bao giờ gửi xuống trình duyệt. */
@Injectable()
export class TelegramApiService {
  get enabled(): boolean {
    return Boolean(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_IDS.length);
  }

  get chatIds(): string[] {
    return env.TELEGRAM_CHAT_IDS;
  }

  async call<T = unknown>(method: string, payload: Record<string, unknown>): Promise<T> {
    if (!env.TELEGRAM_BOT_TOKEN) throw new TelegramApiError('Chưa cấu hình TELEGRAM_BOT_TOKEN', 0);
    let response: Response;
    try {
      response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10000),
      });
    } catch (error) {
      throw new TelegramApiError(`Không kết nối được Telegram: ${String(error)}`, 0);
    }
    const data = (await response.json().catch(() => ({ ok: false }))) as TelegramResponse<T>;
    if (!data.ok) {
      throw new TelegramApiError(
        data.description ?? `HTTP ${response.status}`,
        data.error_code ?? response.status,
        data.parameters?.retry_after,
      );
    }
    return data.result as T;
  }
}
