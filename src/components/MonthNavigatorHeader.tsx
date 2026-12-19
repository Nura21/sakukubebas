import React from 'react';

import type { BudgetPeriod } from '../types/budget';
import { getPeriodBounds, getPeriodKey } from '../utils/format';

import { AppIcon } from './AppIcons';

interface MonthNavigatorHeaderProps {
  periods: BudgetPeriod[];
  activePeriod: BudgetPeriod;
  onSelectPeriod?: (periodId: string, direction: 'left' | 'right') => void;
  onOpenCopyMonth?: () => void;
  eyebrow?: string;
}

export const MonthNavigatorHeader: React.FC<MonthNavigatorHeaderProps> = ({
  activePeriod,
  onOpenCopyMonth,
  eyebrow,
}) => {
  const bounds = getPeriodBounds(activePeriod.period_key);
  const isCurrentMonth = activePeriod.period_key === getPeriodKey();

  return (
    <div className="flex items-center justify-between gap-2 select-none">
      <div className="min-w-0">
        {eyebrow && (
          <div
            className="text-[10px] font-extrabold tracking-wider uppercase mb-0.5"
            style={{ color: 'var(--ink-secondary)' }}
          >
            {eyebrow}
          </div>
        )}
        <h1
          className="text-[20px] font-extrabold tracking-tight truncate transition-colors duration-200"
          style={{ color: isCurrentMonth ? 'var(--status-savings)' : 'var(--ink-primary)' }}
        >
          {bounds.displayLabel}
        </h1>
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
