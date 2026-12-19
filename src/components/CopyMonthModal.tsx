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

const CopyMonthForm: React.FC<{
  currentPeriod: BudgetPeriod;
  activeCategoryCount: number;
  onClose: () => void;
  onCopied: (nextPeriod: BudgetPeriod) => void;
}> = ({ currentPeriod, activeCategoryCount, onClose, onCopied }) => {
  const defaultKey = getNextPeriodKey(currentPeriod.period_key);
  const [targetKey, setTargetKey] = useState(defaultKey);
  const [copying, setCopying] = useState(false);
  const targetBounds = getPeriodBounds(/^\d{4}-\d{2}$/.test(targetKey) ? targetKey : defaultKey);

  const handleCopy = async () => {
    if (copying || !/^\d{4}-\d{2}$/.test(targetKey)) return;
    setCopying(true);
    try {
      const nextPeriod = await budgetService.copyPeriodToNextMonth(currentPeriod.id, targetKey);
      onCopied(nextPeriod);
      onClose();
    } finally {
      setCopying(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="copy-target-month" className="block text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
          Pilih Bulan Tujuan
        </label>
        <input
          id="copy-target-month"
          type="month"
          value={targetKey}
          onClick={(e) => {
            try {
              (e.currentTarget as HTMLInputElement).showPicker?.();
            } catch {
              // ignore browsers that disallow programmatic showPicker
            }
          }}
          onChange={(e) => {
            if (/^\d{4}-\d{2}$/.test(e.target.value)) setTargetKey(e.target.value);
          }}
          className="w-full text-[13px] font-bold px-3.5 py-2.5 rounded-2xl border outline-none cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--ink-primary)',
          }}
        />
        <p className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
          Bisa pilih bulan berikutnya atau bulan sebelumnya untuk mencatat data lama.
        </p>
      </div>

      <div
        className="rounded-2xl p-3.5 border flex items-start gap-3"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: 'var(--status-savings-soft)', color: 'var(--status-savings)' }}
        >
          <AppIcon name="cal-plus" size={20} />
        </div>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
          Seluruh <strong style={{ color: 'var(--ink-primary)' }}>{activeCategoryCount} kantong aktif</strong> &amp;
          alokasinya disalin ke{' '}
          <strong style={{ color: 'var(--ink-primary)' }}>
            1–{targetBounds.lastDay} {targetBounds.displayLabel}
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
          {copying ? 'Menyiapkan...' : `Buat ${targetBounds.monthShort} ${targetBounds.year}`}
        </button>
      </div>
    </div>
  );
};

export const CopyMonthModal: React.FC<CopyMonthModalProps> = ({
  open,
  currentPeriod,
  activeCategoryCount,
  onClose,
  onCopied,
}) => {
  return (
    <BottomSheet open={open} onClose={onClose} title="Buat / Salin ke Bulan Lain">
      {open && (
        <CopyMonthForm
          key={currentPeriod.id}
          currentPeriod={currentPeriod}
          activeCategoryCount={activeCategoryCount}
          onClose={onClose}
          onCopied={onCopied}
        />
      )}
    </BottomSheet>
  );
};
