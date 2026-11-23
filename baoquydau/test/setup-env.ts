/**
 * Chạy trước mỗi file e2e: trỏ app sang DB test (DATABASE_URL_TEST) và bật Telegram giả
 * (fetch tới api.telegram.org bị chặn lại trong test, không gửi tin thật).
 */
import { config } from 'dotenv';

config();
const testUrl = process.env.DATABASE_URL_TEST;
if (!testUrl) throw new Error('Cần DATABASE_URL_TEST trong .env để chạy e2e (DB này bị xoá sạch mỗi lần chạy)');
if (testUrl === process.env.DATABASE_URL) throw new Error('DATABASE_URL_TEST phải khác DATABASE_URL');

process.env.DATABASE_URL = testUrl;
process.env.NODE_ENV = 'test';
process.env.APP_URL = 'http://127.0.0.1:3100';
process.env.TELEGRAM_BOT_TOKEN = 'test-token';
process.env.TELEGRAM_CHAT_IDS = '-100111';
process.env.TELEGRAM_WEBHOOK_SECRET = 'e2e-secret';
process.env.TIKTOK_ACCESS_TOKEN = '';
