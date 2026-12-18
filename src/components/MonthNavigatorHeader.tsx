import { ChevronLeft, ChevronRight } from 'lucide-react';
import React from 'react';

import type { BudgetPeriod } from '../types/budget';
import { getPeriodBounds } from '../utils/format';

import { AppIcon } from './AppIcons';

interface MonthNavigatorHeaderProps {
  periods: BudgetPeriod[];
  activePeriod: BudgetPeriod;
  onSelectPeriod: (periodId: string, direction: 'left' | 'right') => void;
  onOpenCopyMonth?: () => void;
  eyebrow?: string;
}

export const MonthNavigatorHeader: React.FC<MonthNavigatorHeaderProps> = ({
  periods,
  activePeriod,
  onSelectPeriod,
  onOpenCopyMonth,
  eyebrow,
}) => {
  const sorted = [...periods].sort((a, b) => a.period_key.localeCompare(b.period_key));
  const currentIdx = sorted.findIndex((p) => p.id === activePeriod.id);
  const prevPeriod = currentIdx > 0 ? sorted[currentIdx - 1] : null;
  const nextPeriod = currentIdx >= 0 && currentIdx < sorted.length - 1 ? sorted[currentIdx + 1] : null;
  const bounds = getPeriodBounds(activePeriod.period_key);

  return (
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        {eyebrow && (
          <div
            className="text-[10px] font-extrabold tracking-wider uppercase mb-0.5"
            style={{ color: 'var(--ink-secondary)' }}
          >
            {eyebrow}
          </div>
        )}
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Bulan Sebelumnya"
            disabled={!prevPeriod}
            onClick={() => prevPeriod && onSelectPeriod(prevPeriod.id, 'right')}
            className="w-7 h-7 rounded-lg inline-flex items-center justify-center cursor-pointer disabled:opacity-25 hover:opacity-80"
            style={{ color: 'var(--ink-secondary)' }}
          >
            <ChevronLeft size={16} />
          </button>

          <h1 className="text-[19px] font-extrabold tracking-tight truncate" style={{ color: 'var(--ink-primary)' }}>
            {bounds.displayLabel}
          </h1>

          <button
            type="button"
            aria-label="Bulan Berikutnya"
            disabled={!nextPeriod}
            onClick={() => nextPeriod && onSelectPeriod(nextPeriod.id, 'left')}
            className="w-7 h-7 rounded-lg inline-flex items-center justify-center cursor-pointer disabled:opacity-25 hover:opacity-80"
            style={{ color: 'var(--ink-secondary)' }}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {onOpenCopyMonth && (
        <button
          type="button"
          aria-label="Salin ke Bulan Baru"
          title="Salin ke Bulan Baru"
          onClick={onOpenCopyMonth}
          className="w-9 h-9 rounded-xl border inline-flex items-center justify-center shrink-0 cursor-pointer sb-card-press"
          style={{
            backgroundColor: 'var(--status-savings-soft)',
            borderColor: 'rgba(5, 150, 105, 0.22)',
            color: 'var(--status-savings)',
          }}
        >
          <AppIcon name="cal-plus" size={17} />
        </button>
      )}
    </div>
  );
};
