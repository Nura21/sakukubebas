import { ChevronRight } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import type { CategoryDashboardItem } from '../types/budget';
import { formatRupiah } from '../utils/format';
import { BUCKET_NATURE_META } from '../utils/natureStyles';

import { AppIcon } from './AppIcons';

interface CategoryCardProps {
  category: CategoryDashboardItem;
  index?: number;
  animateStagger?: boolean;
  hideBalances?: boolean;
  onOpenDetail: (category: CategoryDashboardItem) => void;
}

const MASKED_BALANCE = 'Rp ••••••';

export const CategoryCard: React.FC<CategoryCardProps> = ({
  category,
  index = 0,
  animateStagger = true,
  hideBalances = false,
  onOpenDetail,
}) => {
  const [barReady, setBarReady] = useState(false);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setBarReady(true));
    return () => window.cancelAnimationFrame(id);
  }, [category.id, category.percent_used]);

  const barWidth = barReady ? Math.min(100, Math.max(0, category.percent_used)) : 0;
  const natureStyle = category.bucket_nature_code ? BUCKET_NATURE_META[category.bucket_nature_code] : null;

  return (
    <article
      onClick={() => onOpenDetail(category)}
      role="button"
      tabIndex={0}
      aria-label={`Detail kantong ${category.name}`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenDetail(category);
        }
      }}
      className={`sb-card sb-card-press p-4 cursor-pointer ${animateStagger ? 'animate-stagger' : ''}`}
      style={{
        animationDelay: animateStagger ? `${Math.min(index, 6) * 28}ms` : undefined,
      }}
    >
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div
            className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${category.color_hex}18`, color: category.color_hex }}
          >
            <AppIcon name={category.icon} size={18} color={category.color_hex} />
          </div>

          <div className="min-w-0 flex-1">
            <h3 className="text-[13.5px] font-bold truncate leading-snug" style={{ color: 'var(--ink-primary)' }}>
              {category.name}
            </h3>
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

        <div className="flex items-center gap-1 shrink-0">
          <div className="text-right">
            <div
              className="currency-num text-[14px] font-extrabold leading-snug"
              style={{ color: 'var(--ink-primary)' }}
            >
              {hideBalances ? MASKED_BALANCE : formatRupiah(category.remaining_balance)}
            </div>
            <div className="text-[10.5px] font-semibold" style={{ color: 'var(--ink-secondary)' }}>
              Tersisa
            </div>
          </div>
          <ChevronRight size={15} style={{ color: 'var(--ink-secondary)', opacity: 0.6 }} />
        </div>
      </div>

      {/* Progress bar */}
      <div
        className="mt-3.5 h-[6px] w-full rounded-full overflow-hidden"
        style={{ backgroundColor: 'var(--bg-surface-muted)' }}
      >
        <div
          className="h-full rounded-full sb-progress-fill"
          style={{ width: `${barWidth}%`, backgroundColor: category.color_hex }}
        />
      </div>

      {/* Bottom metrics: Terpakai vs Dialokasikan */}
      <div className="mt-2.5 flex items-center justify-between gap-2 text-[10.5px] font-semibold">
        <span className="currency-num truncate" style={{ color: 'var(--ink-secondary)' }}>
          Terpakai{' '}
          <strong style={{ color: 'var(--ink-primary)' }}>
            {hideBalances ? MASKED_BALANCE : formatRupiah(category.total_spent)}
          </strong>
        </span>
        <span className="currency-num shrink-0" style={{ color: 'var(--ink-secondary)' }}>
          Dialokasikan{' '}
          <strong style={{ color: 'var(--ink-primary)' }}>
            {hideBalances ? MASKED_BALANCE : formatRupiah(category.allocated_amount)}
          </strong>
        </span>
      </div>
    </article>
  );
};
