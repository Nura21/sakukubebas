export function formatRupiah(amount: number, options?: { showSign?: boolean }): string {
  const absVal = Math.abs(Math.round(amount));
  const formatted = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(absVal);

  if (amount < 0) {
    return `-Rp ${formatted}`;
  }
  if (options?.showSign && amount > 0) {
    return `+Rp ${formatted}`;
  }
  return `Rp ${formatted}`;
}

export function formatNumberInput(value: number): string {
  if (!value || Number.isNaN(value)) return '';
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

export function parseRupiahInput(raw: string): number {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return 0;
  const parsed = Number.parseInt(digits, 10);
  return Number.isSafeInteger(parsed) ? parsed : 0;
}

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const MONTH_SHORT_ID = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];

export function getPeriodKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getPeriodBounds(periodKey: string): {
  year: number;
  month: number;
  startDate: string;
  endDate: string;
  lastDay: number;
  monthName: string;
  monthShort: string;
  displayLabel: string;
  rangeLabel: string;
} {
  const [yStr, mStr] = periodKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr); // 1-12
  const lastDay = new Date(year, month, 0).getDate();
  const mm = String(month).padStart(2, '0');
  const dd = String(lastDay).padStart(2, '0');
  const monthName = MONTH_NAMES_ID[month - 1] ?? 'Bulan';
  const monthShort = MONTH_SHORT_ID[month - 1] ?? 'BLN';

  return {
    year,
    month,
    startDate: `${year}-${mm}-01`,
    endDate: `${year}-${mm}-${dd}`,
    lastDay,
    monthName,
    monthShort,
    displayLabel: `${monthName} ${year}`,
    rangeLabel: `PERIODE 1–${lastDay} ${monthShort}`,
  };
}

export function getNextPeriodKey(periodKey: string): string {
  const [yStr, mStr] = periodKey.split('-');
  let year = Number(yStr);
  let month = Number(mStr) + 1;
  if (month > 12) {
    month = 1;
    year += 1;
  }
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeTagName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^#+/, '')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9_-]/g, '');
}
