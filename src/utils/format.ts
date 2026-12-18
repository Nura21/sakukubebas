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

export function formatCompactRupiah(amount: number, opts?: { withPrefix?: boolean }): string {
  const abs = Math.abs(Math.round(amount));
  const prefix = opts?.withPrefix ? 'Rp ' : '';
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    const jt = abs / 1_000_000;
    const str = Number.isInteger(jt) ? String(jt) : jt.toFixed(1).replace(/\.0$/, '');
    return `${sign}${prefix}${str}${opts?.withPrefix ? ' jt' : 'jt'}`;
  }
  if (abs >= 1_000) {
    const rb = Math.round(abs / 1_000);
    return `${sign}${prefix}${rb}${opts?.withPrefix ? ' rb' : 'rb'}`;
  }
  return `${sign}${prefix}${abs}`;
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
const MONTH_TITLE_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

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
  monthTitleShort: string;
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
  const monthTitleShort = MONTH_TITLE_SHORT_ID[month - 1] ?? 'Bln';

  return {
    year,
    month,
    startDate: `${year}-${mm}-01`,
    endDate: `${year}-${mm}-${dd}`,
    lastDay,
    monthName,
    monthShort,
    monthTitleShort,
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

export function getPrevPeriodKey(periodKey: string): string {
  const [yStr, mStr] = periodKey.split('-');
  let year = Number(yStr);
  let month = Number(mStr) - 1;
  if (month < 1) {
    month = 12;
    year -= 1;
  }
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function formatShortDateId(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  const monthShort = MONTH_TITLE_SHORT_ID[month - 1];
  if (!monthShort || Number.isNaN(day) || Number.isNaN(year)) return isoDate;
  return `${day} ${monthShort} ${year}`;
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

/**
 * Largest-remainder rounding so percentages of positive parts sum to exactly 100.
 */
export function distributePercentagesTo100(values: number[]): number[] {
  const total = values.reduce((sum, v) => sum + Math.max(0, v), 0);
  if (total <= 0) return values.map(() => 0);

  const exact = values.map((v) => (Math.max(0, v) / total) * 100);
  const floors = exact.map((v) => Math.floor(v));
  let remainder = 100 - floors.reduce((sum, v) => sum + v, 0);

  const ranked = exact.map((v, idx) => ({ idx, frac: v - floors[idx] })).sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < ranked.length && remainder > 0; i++) {
    floors[ranked[i].idx] += 1;
    remainder -= 1;
  }
  return floors;
}
