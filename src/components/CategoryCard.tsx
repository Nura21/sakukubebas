import { ArrowRight } from 'lucide-react';
import React from 'react';

import type { CategoryDashboardItem } from '../types/budget';
import { formatRupiah } from '../utils/format';
import { BUCKET_NATURE_META } from '../utils/natureStyles';

import { AppIcon } from './AppIcons';

interface CategoryCardProps {
  category: CategoryDashboardItem;
  onEdit: (category: CategoryDashboardItem) => void;
  onReallocate: (category: CategoryDashboardItem) => void;
}

export const CategoryCard: React.FC<CategoryCardProps> = ({ category, onEdit, onReallocate }) => {
  const isSavingsComplete = category.status === 'savings_complete';
  const isOver = category.status === 'over';
  const isWarning = category.status === 'warning';

  const barColor = isSavingsComplete
    ? 'var(--status-savings)'
    : isOver
      ? 'var(--status-over)'
      : isWarning
        ? 'var(--status-warning)'
        : category.color_hex;

  const barWidth = Math.min(100, Math.max(0, category.percent_used));
  const natureStyle = category.bucket_nature_code ? BUCKET_NATURE_META[category.bucket_nature_code] : null;

  return (
    <article
      onClick={() => onEdit(category)}
      role="button"
      tabIndex={0}
      aria-label={`Edit kategori ${category.name}`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onEdit(category);
        }
      }}
      className="sb-card sb-card-press p-4 cursor-pointer"
      style={{
        borderColor: isOver ? 'var(--status-over)' : 'var(--border-subtle)',
        boxShadow: isOver ? '0 0 0 1px rgba(225, 29, 72, 0.14)' : 'none',
      }}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: category.color_hex }}
          >
            <AppIcon name={category.icon} size={18} color="#FFFFFF" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-[14px] font-bold truncate">{category.name}</h3>
            {category.bucket_nature_label && natureStyle && (
              <span
                className="inline-block mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full"
                style={{ backgroundColor: natureStyle.bg, color: natureStyle.color }}
              >
                {category.bucket_nature_label}
              </span>
            )}
          </div>
        </div>

        <div className="text-right shrink-0">
          <div
            className="currency-num text-[14px] font-extrabold"
            style={{ color: isOver ? 'var(--status-over)' : 'var(--ink-primary)' }}
          >
            {formatRupiah(category.remaining_balance)}
          </div>
          <div
            className="text-[11px] font-semibold inline-flex items-center gap-1 justify-end"
            style={{
              color: isSavingsComplete
                ? 'var(--status-savings)'
                : isOver
                  ? 'var(--status-over)'
                  : 'var(--ink-secondary)',
            }}
          >
            <span aria-hidden="true">{isSavingsComplete ? '🎉' : isOver ? '😅' : isWarning ? '👀' : ''}</span>
            <span>{isSavingsComplete ? 'Target tercapai' : isOver ? 'Lewat batas' : 'Tersisa'}</span>
          </div>
        </div>
      </div>

      <div
        className="mt-3.5 h-1.5 w-full rounded-full overflow-hidden"
        style={{ backgroundColor: 'var(--bg-surface-muted)' }}
      >
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${barWidth}%`, backgroundColor: barColor }}
        />
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span className="currency-num text-[11px] font-medium truncate" style={{ color: 'var(--ink-secondary)' }}>
          Terpakai {formatRupiah(category.total_spent)} / {formatRupiah(category.effective_budget).replace(/^Rp /, '')}
        </span>

        {isOver ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onReallocate(category);
            }}
            className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2.5 py-1 rounded-full shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--status-over-soft)',
              color: 'var(--status-over)',
            }}
          >
            Tutup Selisih <ArrowRight size={12} />
          </button>
        ) : (
          <span
            className="currency-num text-[11px] font-bold shrink-0"
            style={{
              color: isWarning
                ? 'var(--status-warning)'
                : isSavingsComplete
                  ? 'var(--status-savings)'
                  : 'var(--ink-secondary)',
            }}
          >
            {category.percent_used}%
          </span>
        )}
      </div>
    </article>
  );
};
