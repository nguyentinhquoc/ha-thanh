/** 1500000 → "1.500.000 ₫" */
export function formatMoney(amount: number | bigint | null | undefined, withUnit = true): string {
  const value = Number(amount ?? 0);
  const text = new Intl.NumberFormat('vi-VN').format(value);
  return withUnit ? `${text} ₫` : text;
}

/** "1.500.000" / "1,500,000" / "1500000đ" → 1500000 */
export function parseMoney(input: unknown): number {
  if (typeof input === 'number') return Math.round(input);
  const digits = String(input ?? '').replace(/[^\d-]/g, '');
  return digits ? parseInt(digits, 10) : 0;
}
