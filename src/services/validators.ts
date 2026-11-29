import { getTodayIsoDate } from '../utils/format';

export const MAX_RUPIAH_AMOUNT = 999_999_999_999_999;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function sanitizeRupiahAmount(value: number, allowZero = true): number {
  if (!Number.isFinite(value)) {
    throw new Error('Nominal angka tidak valid');
  }
  const rounded = Math.round(value);
  if (allowZero ? rounded < 0 : rounded <= 0) {
    throw new Error(allowZero ? 'Nominal tidak boleh negatif' : 'Nominal harus lebih dari Rp 0');
  }
  if (rounded > MAX_RUPIAH_AMOUNT) {
    throw new Error('Nominal melebihi batas maksimum yang diizinkan');
  }
  return rounded;
}

export function sanitizeIsoDate(dateStr?: string): string {
  const candidate = dateStr?.trim() || getTodayIsoDate();
  if (!ISO_DATE_RE.test(candidate)) {
    throw new Error('Format tanggal harus YYYY-MM-DD');
  }
  return candidate;
}
