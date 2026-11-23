import type { VisitStatus } from '../../../generated/prisma/client.js';
import { env } from '../../../config/env.js';
import { SITE } from '../../../config/site.js';
import { escapeHtml as h } from '../../../common/utils/sanitize.js';
import { formatDateOnly, formatVn } from '../../../common/utils/vn-time.js';
import { formatMoney } from '../../../common/utils/money.js';
import { canTransition, PAYMENT_METHOD, VISIT_SOURCE, VISIT_STATUS } from '../visit-status.js';
import { utmLine } from '../../tracking/request-meta.js';
import { isPublicHttpsUrl } from '../../../common/utils/url.js';

export interface BookingMessageVisit {
  id: string;
  code: string;
  status: VisitStatus;
  source: keyof typeof VISIT_SOURCE;
  concern: string | null;
  requestedDate: Date | null;
  scheduledAt: Date | null;
  customerNote: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  device: string | null;
  createdAt: Date;
  customer: { fullName: string; phone: string };
  /** Dịch vụ khách đặt (tên hiện ở tiêu đề tin) */
  servicePage?: { name: string } | null;
  statusLogs: Array<{ fromStatus: VisitStatus | null; toStatus: VisitStatus; actor: string; createdAt: Date }>;
}

const STATUS_EMOJI: Record<VisitStatus, string> = {
  NEW: '🔔',
  NO_ANSWER: '📵',
  CONTACTED: '✅',
  SCHEDULED: '📅',
  ARRIVED: '🚪',
  IN_PROGRESS: '🩺',
  COMPLETED: '🎉',
  NO_SHOW: '🙈',
  CANCELLED: '❌',
};

/** Nút bấm nhanh trong tin booking (theo thứ tự hiển thị) */
const QUICK_ACTIONS: Array<{ status: VisitStatus; label: string }> = [
  { status: 'CONTACTED', label: '✅ Đã gọi' },
  { status: 'NO_ANSWER', label: '📵 Không nghe' },
  { status: 'SCHEDULED', label: '📅 Đã hẹn' },
  { status: 'CANCELLED', label: '❌ Huỷ' },
];

export const CALLBACK_PREFIX = 'v';

export function callbackData(visitId: string, status: VisitStatus): string {
  return `${CALLBACK_PREFIX}:${visitId}:${status}`;
}

export function parseCallbackData(data: string | undefined): { visitId: string; status: VisitStatus } | null {
  const match = /^v:([0-9a-f-]{36}):([A-Z_]+)$/.exec(data ?? '');
  if (!match || !(match[2] in VISIT_STATUS)) return null;
  return { visitId: match[1], status: match[2] as VisitStatus };
}

/** Telegram từ chối nút link tới localhost / http, chỉ thêm nút "Mở trong admin" khi site chạy https thật */
export function adminLinkAllowed(appUrl = env.APP_URL): boolean {
  return isPublicHttpsUrl(appUrl);
}

export function statusLine(status: VisitStatus): string {
  return `${STATUS_EMOJI[status]} ${VISIT_STATUS[status].label}`;
}

export function bookingText(visit: BookingMessageVisit, previousVisits = 0): string {
  const utm = utmLine(visit.utmSource, visit.utmMedium, visit.utmCampaign);
  const head = visit.source === 'WEB' ? '📝 <b>ĐẶT LỊCH MỚI</b>' : `📝 <b>LỊCH HẸN MỚI</b> (${h(VISIT_SOURCE[visit.source])})`;
  const lines = [
    `${head} – ${h(visit.servicePage?.name ?? SITE.name)}`,
    `Mã: <code>${h(visit.code)}</code>`,
    `👤 <b>${h(visit.customer.fullName)}</b> · <code>${h(visit.customer.phone)}</code>`,
    previousVisits > 0 ? `🔁 Khách cũ – đã đặt/khám ${previousVisits} lần trước` : null,
    visit.concern ? `🩺 Vấn đề: ${h(visit.concern)}` : null,
    visit.requestedDate ? `📅 Muốn khám: ${formatDateOnly(visit.requestedDate)}` : null,
    visit.scheduledAt ? `⏰ Giờ hẹn: ${formatVn(visit.scheduledAt, 'HH:mm DD/MM/YYYY')}` : null,
    visit.customerNote ? `💬 Ghi chú: ${h(visit.customerNote)}` : null,
    utm ? `📣 Nguồn: ${h(utm)}` : null,
    visit.device ? `📱 Thiết bị: ${h(visit.device)}` : null,
    '━━━━━━━━━━',
    `Trạng thái: <b>${statusLine(visit.status)}</b>`,
  ];
  const history = visit.statusLogs
    .filter((log) => log.fromStatus !== null)
    .slice(-6)
    .map((log) => `• ${formatVn(log.createdAt, 'HH:mm DD/MM')} ${STATUS_EMOJI[log.toStatus]} ${h(VISIT_STATUS[log.toStatus].label)} – ${h(log.actor)}`);
  return [...lines, ...history].filter((line) => line !== null).join('\n');
}

export function bookingKeyboard(visit: { id: string; status: VisitStatus }) {
  const actions = QUICK_ACTIONS.filter((action) => canTransition(visit.status, action.status)).map((action) => ({
    text: action.label,
    callback_data: callbackData(visit.id, action.status),
  }));
  const rows: Array<Array<Record<string, string>>> = [];
  for (let i = 0; i < actions.length; i += 2) rows.push(actions.slice(i, i + 2));
  if (adminLinkAllowed()) rows.push([{ text: '🔎 Mở trong admin', url: `${env.APP_URL}/admin/lich-hen/${visit.id}` }]);
  return { inline_keyboard: rows };
}

// ───────────── Nhắc lịch & báo cáo ─────────────

export interface ReminderVisit {
  code: string;
  status: VisitStatus;
  scheduledAt: Date | null;
  concern: string | null;
  customer: { fullName: string; phone: string };
}

export function reminderText(input: {
  dateLabel: string;
  scheduled: ReminderVisit[];
  pendingToday: ReminderVisit[];
  uncalled: number;
}): string {
  // Tin Telegram tối đa 4096 ký tự (tính cả thẻ HTML): mỗi danh sách chỉ thêm dòng khi còn chỗ
  const BUDGET = 3500;
  const lines = [`☀️ <b>LỊCH HẸN HÔM NAY</b> – ${h(input.dateLabel)}`];
  const size = () => lines.reduce((sum, line) => sum + line.length + 1, 0);
  const addList = (items: string[], label: string) => {
    let shown = 0;
    for (const item of items) {
      if (size() + item.length > BUDGET) break;
      lines.push(item);
      shown++;
    }
    if (shown < items.length) lines.push(`… và ${items.length - shown} ${label} khác (xem trong admin)`);
  };

  if (!input.scheduled.length) lines.push('Chưa có lịch hẹn nào đã chốt giờ.');
  addList(
    input.scheduled.map((v, i) => {
      const time = v.scheduledAt ? formatVn(v.scheduledAt, 'HH:mm') : 'chưa hẹn giờ';
      return `${i + 1}. ${time} · <b>${h(v.customer.fullName)}</b> · <code>${h(v.customer.phone)}</code>${v.concern ? ` · ${h(v.concern)}` : ''}`;
    }),
    'lịch hẹn',
  );
  if (input.pendingToday.length) {
    lines.push('', `🕓 <b>Muốn khám hôm nay nhưng chưa chốt (${input.pendingToday.length})</b>`);
    addList(
      input.pendingToday.map((v) => `• <b>${h(v.customer.fullName)}</b> · <code>${h(v.customer.phone)}</code> · ${h(VISIT_STATUS[v.status].label)}`),
      'khách',
    );
  }
  if (input.uncalled > 0) lines.push('', `⚠️ Còn <b>${input.uncalled}</b> booking chưa gọi lại.`);
  return lines.join('\n');
}

export interface DailyReport {
  dateLabel: string;
  webBookings: number;
  webBookingsYesterday: number;
  walkIns: number;
  completed: number;
  cancelled: number;
  noShow: number;
  uncalled: number;
  revenue: number;
  revenueYesterday: number;
  revenueByMethod: Array<{ method: keyof typeof PAYMENT_METHOD; total: number }>;
  topServices: Array<{ name: string; count: number }>;
}

export function reportText(r: DailyReport): string {
  const diff = (now: number, before: number) => (before === now ? '' : ` (hôm qua ${before})`);
  const lines = [
    `📊 <b>BÁO CÁO NGÀY ${h(r.dateLabel)}</b> – ${h(SITE.name)}`,
    `• Booking web mới: <b>${r.webBookings}</b>${diff(r.webBookings, r.webBookingsYesterday)}`,
    `• Khách vãng lai / lễ tân thêm: <b>${r.walkIns}</b>`,
    `• Đã khám xong: <b>${r.completed}</b>`,
    `• Huỷ: <b>${r.cancelled}</b> · Không đến: <b>${r.noShow}</b>`,
    `• Booking còn chưa gọi: <b>${r.uncalled}</b>`,
    '',
    `💰 Doanh thu: <b>${formatMoney(r.revenue)}</b>${r.revenueYesterday !== r.revenue ? ` (hôm qua ${formatMoney(r.revenueYesterday)})` : ''}`,
    ...r.revenueByMethod.map((m) => `   – ${PAYMENT_METHOD[m.method]}: ${formatMoney(m.total)}`),
  ];
  if (r.topServices.length) {
    lines.push('', '🏷 Dịch vụ trong ngày:');
    r.topServices.forEach((s) => lines.push(`   – ${h(s.name)}: ${s.count}`));
  }
  return lines.join('\n');
}
