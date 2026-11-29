import React, { useState } from 'react';

import { budgetService } from '../services/budgetService';
import type { BudgetPeriod } from '../types/budget';
import { getNextPeriodKey, getPeriodBounds } from '../utils/format';

import { AppIcon } from './AppIcons';
import { BottomSheet } from './BottomSheet';

interface CopyMonthModalProps {
  open: boolean;
  currentPeriod: BudgetPeriod;
  activeCategoryCount: number;
  onClose: () => void;
  onCopied: (nextPeriod: BudgetPeriod) => void;
}

export const CopyMonthModal: React.FC<CopyMonthModalProps> = ({
  open,
  currentPeriod,
  activeCategoryCount,
  onClose,
  onCopied,
}) => {
  const [copying, setCopying] = useState(false);
  const nextKey = getNextPeriodKey(currentPeriod.period_key);
  const nextBounds = getPeriodBounds(nextKey);

  const handleCopy = async () => {
    setCopying(true);
    try {
      const nextPeriod = await budgetService.copyPeriodToNextMonth(currentPeriod.id);
      onCopied(nextPeriod);
      onClose();
    } finally {
      setCopying(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={`Salin ke Bulan Baru (${nextBounds.monthShort} ${nextBounds.year})`}
    >
      <div className="space-y-4">
        <div
          className="rounded-2xl p-4 border flex items-start gap-3"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
          >
            <AppIcon name="cal-plus" size={20} />
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            Seluruh <strong style={{ color: 'var(--ink-primary)' }}>{activeCategoryCount} kategori aktif</strong> &amp;
            jatah bulanannya disalin ke periode{' '}
            <strong style={{ color: 'var(--ink-primary)' }}>
              1–{nextBounds.lastDay} {nextBounds.displayLabel}
            </strong>{' '}
            dengan transaksi mulai Rp 0.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="sb-btn border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-primary)',
            }}
          >
            Batal
          </button>
          <button
            type="button"
            disabled={copying}
            onClick={handleCopy}
            className="sb-btn sb-btn-primary disabled:opacity-50"
          >
            {copying ? 'Menyalin...' : 'Salin 1 Klik'}
          </button>
        </div>
      </div>
    </BottomSheet>
  );
};
