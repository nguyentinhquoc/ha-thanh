import type { PaymentMethod, Role, VisitSource, VisitStatus } from '../../generated/prisma/client.js';

interface StatusMeta {
  label: string;
  /** Hậu tố màu Sneat: bg-label-{color}, btn-{color} */
  color: 'primary' | 'secondary' | 'success' | 'danger' | 'warning' | 'info' | 'dark';
  icon: string;
}

export const VISIT_STATUS: Record<VisitStatus, StatusMeta> = {
  NEW: { label: 'Mới – chưa gọi', color: 'danger', icon: 'bx-bell' },
  NO_ANSWER: { label: 'Không nghe máy', color: 'warning', icon: 'bx-phone-off' },
  CONTACTED: { label: 'Đã tư vấn', color: 'info', icon: 'bx-phone-call' },
  SCHEDULED: { label: 'Đã hẹn', color: 'primary', icon: 'bx-calendar-check' },
  ARRIVED: { label: 'Đã đến – chờ khám', color: 'warning', icon: 'bx-door-open' },
  IN_PROGRESS: { label: 'Đang khám', color: 'info', icon: 'bx-plus-medical' },
  COMPLETED: { label: 'Hoàn thành', color: 'success', icon: 'bx-check-circle' },
  NO_SHOW: { label: 'Không đến', color: 'secondary', icon: 'bx-user-x' },
  CANCELLED: { label: 'Huỷ', color: 'dark', icon: 'bx-x-circle' },
};

/** Thứ tự hiển thị (tab, cột bảng theo ngày) */
export const STATUS_ORDER: VisitStatus[] = [
  'NEW',
  'NO_ANSWER',
  'CONTACTED',
  'SCHEDULED',
  'ARRIVED',
  'IN_PROGRESS',
  'COMPLETED',
  'NO_SHOW',
  'CANCELLED',
];

/** Các bước được phép chuyển tiếp từ mỗi trạng thái */
export const STATUS_TRANSITIONS: Record<VisitStatus, VisitStatus[]> = {
  NEW: ['NO_ANSWER', 'CONTACTED', 'SCHEDULED', 'ARRIVED', 'CANCELLED'],
  NO_ANSWER: ['CONTACTED', 'SCHEDULED', 'ARRIVED', 'CANCELLED'],
  CONTACTED: ['NO_ANSWER', 'SCHEDULED', 'ARRIVED', 'CANCELLED'],
  SCHEDULED: ['CONTACTED', 'ARRIVED', 'NO_SHOW', 'CANCELLED'],
  ARRIVED: ['IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED', 'CANCELLED'],
  COMPLETED: ['IN_PROGRESS'],
  NO_SHOW: ['CONTACTED', 'SCHEDULED', 'CANCELLED'],
  CANCELLED: ['CONTACTED', 'SCHEDULED'],
};

export function canTransition(from: VisitStatus, to: VisitStatus): boolean {
  return STATUS_TRANSITIONS[from].includes(to);
}

/** Trạng thái còn cần xử lý (chưa kết thúc) */
export const OPEN_STATUSES: VisitStatus[] = ['NEW', 'NO_ANSWER', 'CONTACTED', 'SCHEDULED', 'ARRIVED', 'IN_PROGRESS'];
/** Cần gọi lại cho khách */
export const CALLBACK_STATUSES: VisitStatus[] = ['NEW', 'NO_ANSWER'];

export const VISIT_SOURCE: Record<VisitSource, string> = {
  WEB: 'Website',
  WALK_IN: 'Vãng lai',
  PHONE: 'Điện thoại',
  ZALO: 'Zalo',
  FACEBOOK: 'Facebook',
  TIKTOK: 'TikTok',
  OTHER: 'Khác',
};

export const PAYMENT_METHOD: Record<PaymentMethod, string> = {
  CASH: 'Tiền mặt',
  TRANSFER: 'Chuyển khoản',
  CARD: 'Quẹt thẻ',
};

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: 'Quản trị',
  RECEPTIONIST: 'Lễ tân',
  EDITOR: 'Biên tập',
};

/** Tổng tiền dịch vụ của 1 lượt, trừ giảm giá, không âm */
export function visitTotals(visit: {
  discount: number;
  items: Array<{ unitPrice: number; quantity: number }>;
  payments: Array<{ amount: number }>;
}) {
  const subtotal = visit.items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const total = Math.max(0, subtotal - visit.discount);
  const paid = visit.payments.reduce((sum, payment) => sum + payment.amount, 0);
  return { subtotal, total, paid, due: Math.max(0, total - paid) };
}
