import { describe, expect, it } from 'vitest';

import { MAX_RUPIAH_AMOUNT, sanitizeIsoDate, sanitizeRupiahAmount } from './validators';

describe('validators', () => {
  describe('sanitizeRupiahAmount', () => {
    it('rounds valid positive amounts and allows zero when configured', () => {
      expect(sanitizeRupiahAmount(0, true)).toBe(0);
      expect(sanitizeRupiahAmount(125_000.6, false)).toBe(125_001);
      expect(sanitizeRupiahAmount(MAX_RUPIAH_AMOUNT, false)).toBe(MAX_RUPIAH_AMOUNT);
    });

    it('rejects zero when allowZero is false', () => {
      expect(() => sanitizeRupiahAmount(0, false)).toThrow(/lebih dari Rp 0/i);
    });

    it('rejects negative, NaN, Infinity, and overflow values', () => {
      expect(() => sanitizeRupiahAmount(-100, true)).toThrow(/negatif/i);
      expect(() => sanitizeRupiahAmount(Number.NaN, true)).toThrow(/tidak valid/i);
      expect(() => sanitizeRupiahAmount(Number.POSITIVE_INFINITY, true)).toThrow(/tidak valid/i);
      expect(() => sanitizeRupiahAmount(MAX_RUPIAH_AMOUNT + 1, true)).toThrow(/maksimum/i);
    });
  });

  describe('sanitizeIsoDate', () => {
    it('accepts valid YYYY-MM-DD dates and defaults to today when omitted', () => {
      expect(sanitizeIsoDate('2026-11-29')).toBe('2026-11-29');
      expect(sanitizeIsoDate()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('rejects malformed date strings', () => {
      expect(() => sanitizeIsoDate('29-11-2026')).toThrow(/YYYY-MM-DD/);
      expect(() => sanitizeIsoDate('2026/11/29')).toThrow(/YYYY-MM-DD/);
      expect(() => sanitizeIsoDate('invalid')).toThrow(/YYYY-MM-DD/);
    });
  });
});
