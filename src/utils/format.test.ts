import { describe, expect, it } from 'vitest';

import {
  formatNumberInput,
  formatRupiah,
  getNextPeriodKey,
  getPeriodBounds,
  normalizeTagName,
  parseRupiahInput,
} from './format';

describe('format utilities', () => {
  it('formats Rupiah amounts with negative and optional positive signs', () => {
    expect(formatRupiah(0)).toBe('Rp 0');
    expect(formatRupiah(8_000_000)).toBe('Rp 8.000.000');
    expect(formatRupiah(-120_000)).toBe('-Rp 120.000');
    expect(formatRupiah(2_930_000, { showSign: true })).toBe('+Rp 2.930.000');
  });

  it('parses and formats numeric input cleanly', () => {
    expect(parseRupiahInput('Rp 1.500.000')).toBe(1_500_000);
    expect(parseRupiahInput('abc')).toBe(0);
    expect(formatNumberInput(0)).toBe('');
    expect(formatNumberInput(65_000)).toBe('65.000');
  });

  it('computes period bounds accurately including leap years and Dec->Jan rollover', () => {
    const nov2026 = getPeriodBounds('2026-11');
    expect(nov2026.startDate).toBe('2026-11-01');
    expect(nov2026.endDate).toBe('2026-11-30');
    expect(nov2026.displayLabel).toBe('November 2026');
    expect(nov2026.rangeLabel).toBe('PERIODE 1–30 NOV');

    const febLeap = getPeriodBounds('2028-02');
    expect(febLeap.lastDay).toBe(29);
    expect(febLeap.endDate).toBe('2028-02-29');

    expect(getNextPeriodKey('2026-11')).toBe('2026-12');
    expect(getNextPeriodKey('2026-12')).toBe('2027-01');
  });

  it('normalizes free tags to lowercase without leading #', () => {
    expect(normalizeTagName('#Akhir Pekan')).toBe('akhir-pekan');
    expect(normalizeTagName('  ##Kantor! ')).toBe('kantor');
  });
});
