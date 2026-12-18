import { ArrowDownLeft, Search, Trash2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { AppIcon } from '../components/AppIcons';
import { MonthNavigatorHeader } from '../components/MonthNavigatorHeader';
import { budgetService } from '../services/budgetService';
import type { BudgetPeriod, CategoryDashboardItem, NavStyle, TransactionListItem } from '../types/budget';
import { formatRupiah, formatShortDateId } from '../utils/format';

interface TabTransaksiProps {
  period: BudgetPeriod;
  periods: BudgetPeriod[];
  categories: CategoryDashboardItem[];
  navStyle: NavStyle;
  filterCategoryId: string;
  searchQuery: string;
  highlightedTxId: string | null;
  monthSlideDir: 'left' | 'right' | null;
  refreshTick: number;
  onFilterCategoryChange: (catId: string) => void;
  onSearchQueryChange: (q: string) => void;
  onSwitchPeriod: (periodId: string, dir?: 'left' | 'right') => void;
  onSoftDeleteTransaction: (tx: TransactionListItem) => Promise<void>;
}

export const TabTransaksi: React.FC<TabTransaksiProps> = ({
  period,
  periods,
  categories,
  navStyle,
  filterCategoryId,
  searchQuery,
  highlightedTxId,
  monthSlideDir,
  refreshTick,
  onFilterCategoryChange,
  onSearchQueryChange,
  onSwitchPeriod,
  onSoftDeleteTransaction,
}) => {
  const [transactions, setTransactions] = useState<TransactionListItem[]>([]);
  const [exitingIds, setExitingIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    budgetService
      .queryTransactions(period.id, {
        search: searchQuery,
        categoryId: filterCategoryId,
      })
      .then((list) => {
        if (active) setTransactions(list);
      });
    return () => {
      active = false;
    };
  }, [period.id, searchQuery, filterCategoryId, refreshTick]);

  const handleDeleteWithSlideOut = (tx: TransactionListItem) => {
    setExitingIds((prev) => new Set(prev).add(tx.id));
    window.setTimeout(async () => {
      await onSoftDeleteTransaction(tx);
      setExitingIds((prev) => {
        const next = new Set(prev);
        next.delete(tx.id);
        return next;
      });
    }, 240);
  };

  const isSearching = searchQuery.trim().length > 0;
  const slideClass =
    monthSlideDir === 'left' ? 'animate-month-left' : monthSlideDir === 'right' ? 'animate-month-right' : '';

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* PINNED HEADER: Month Navigator + Search + Category Filter (SS 06) */}
      <header className="sb-pinned-header">
        <div className="sb-container space-y-2.5">
          <MonthNavigatorHeader
            periods={periods}
            activePeriod={period}
            onSelectPeriod={(id, dir) => onSwitchPeriod(id, dir)}
          />

          <div className="relative">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--ink-secondary)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Cari keterangan atau nama kantong..."
              className="w-full text-xs font-medium pl-9 pr-3.5 py-3 rounded-2xl border outline-none"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            />
          </div>

          <select
            aria-label="Filter Kantong Transaksi"
            value={filterCategoryId}
            onChange={(e) => onFilterCategoryChange(e.target.value)}
            className="w-full text-xs font-bold px-3.5 py-2.5 rounded-2xl border outline-none"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-primary)',
            }}
          >
            <option value="ALL">Semua Transaksi</option>
            <option value="INCOME">Pemasukan Tambahan</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
      </header>

      {/* SCROLLABLE TRANSACTION LIST */}
      <main className={`sb-scroll-area sb-scroll-area-with-pinned ${navStyle === 'side' ? 'sb-scroll-area-side' : ''}`}>
        <div key={period.id} className={`sb-container space-y-2.5 ${slideClass}`}>
          <div className="flex items-center justify-between pt-0.5">
            <h2
              className="text-[11px] font-extrabold tracking-wider uppercase"
              style={{ color: 'var(--ink-secondary)' }}
            >
              DAFTAR TRANSAKSI ({transactions.length})
            </h2>
            {filterCategoryId !== 'ALL' && (
              <button
                type="button"
                onClick={() => onFilterCategoryChange('ALL')}
                className="text-[11px] font-bold cursor-pointer"
                style={{ color: 'var(--accent-primary)' }}
              >
                Reset Filter
              </button>
            )}
          </div>

          {transactions.length === 0 ? (
            <div className="sb-card p-6 text-center space-y-1.5">
              <p className="text-xs font-bold">Belum ada transaksi ditemukan</p>
              <p className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                {isSearching || filterCategoryId !== 'ALL'
                  ? 'Coba ubah kata kunci pencarian atau pilih Semua Transaksi.'
                  : 'Ketuk tombol + untuk mencatat pengeluaran atau pemasukan bulan ini.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {transactions.map((tx, idx) => {
                const isIncome = tx.type === 'INCOME';
                const title = tx.note?.trim() || (isIncome ? 'Pemasukan Tambahan' : tx.category_name || 'Pengeluaran');
                const badgeLabel = isIncome ? 'Pemasukan' : tx.category_name || 'Tanpa Kantong';
                const badgeColor = isIncome ? '#059669' : tx.category_color || '#64748B';
                const isHighlighted = highlightedTxId === tx.id;
                const isExiting = exitingIds.has(tx.id);

                const animClass = isExiting
                  ? 'animate-tx-slide-out'
                  : isHighlighted
                    ? 'animate-tx-pop'
                    : !isSearching && !monthSlideDir
                      ? 'animate-stagger'
                      : '';

                return (
                  <article
                    key={tx.id}
                    className={`sb-card p-3.5 flex items-center justify-between gap-2.5 ${animClass}`}
                    style={{
                      animationDelay:
                        !isExiting && !isHighlighted && !isSearching && !monthSlideDir
                          ? `${Math.min(idx, 10) * 42}ms`
                          : undefined,
                    }}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span
                        className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${badgeColor}18`,
                          color: badgeColor,
                        }}
                      >
                        {isIncome ? (
                          <ArrowDownLeft size={18} color={badgeColor} />
                        ) : (
                          <AppIcon name={tx.category_icon || 'wallet'} size={17} color={badgeColor} />
                        )}
                      </span>

                      <div className="min-w-0 flex-1">
                        <h3
                          className="text-[13px] font-bold leading-snug truncate"
                          style={{ color: 'var(--ink-primary)' }}
                        >
                          {title}
                        </h3>
                        <div className="mt-1 flex items-center gap-1.5 min-w-0">
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full truncate max-w-[104px]"
                            style={{
                              backgroundColor: `${badgeColor}16`,
                              color: badgeColor,
                            }}
                          >
                            {badgeLabel}
                          </span>
                          <span
                            className="text-[10.5px] font-medium shrink-0"
                            style={{ color: 'var(--ink-secondary)' }}
                          >
                            {formatShortDateId(tx.transaction_date)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className="currency-num text-[13px] font-extrabold"
                        style={{ color: isIncome ? 'var(--status-savings)' : 'var(--ink-primary)' }}
                      >
                        {isIncome ? '+' : '-'}
                        {formatRupiah(tx.amount)}
                      </span>
                      <button
                        type="button"
                        aria-label={`Hapus transaksi ${title}`}
                        disabled={isExiting}
                        onClick={() => handleDeleteWithSlideOut(tx)}
                        className="w-7 h-7 rounded-lg inline-flex items-center justify-center cursor-pointer transition-opacity hover:opacity-80"
                        style={{ color: 'var(--ink-secondary)' }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
