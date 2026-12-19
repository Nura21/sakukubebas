import { ArrowDownLeft, Check, ChevronDown, MoreVertical, Pencil, Search, Trash2 } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { AppIcon } from '../components/AppIcons';
import { BottomSheet } from '../components/BottomSheet';
import { EditTransactionModal } from '../components/EditTransactionModal';
import { MonthNavigatorHeader } from '../components/MonthNavigatorHeader';
import { useMonthSwipe } from '../hooks/useMonthSwipe';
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
  onRefresh: (toastText?: string, highlightTxId?: string) => Promise<void>;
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
  onRefresh,
}) => {
  const [transactions, setTransactions] = useState<TransactionListItem[]>([]);
  const [exitingIds, setExitingIds] = useState<Set<string>>(new Set());
  const [actionTx, setActionTx] = useState<TransactionListItem | null>(null);
  const [editingTx, setEditingTx] = useState<TransactionListItem | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const filterWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!filterOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (filterWrapRef.current && !filterWrapRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFilterOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [filterOpen]);

  const filterOptions: { value: string; label: string; dotColor?: string }[] = [
    { value: 'ALL', label: 'Semua Transaksi' },
    { value: 'INCOME', label: 'Pemasukan Tambahan', dotColor: '#059669' },
    ...categories.map((cat) => ({
      value: cat.id,
      label: cat.name,
      dotColor: cat.color_hex,
    })),
  ];

  const activeFilterOption = filterOptions.find((opt) => opt.value === filterCategoryId) ?? filterOptions[0];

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
    }, 210);
  };

  const { swipeHandlers } = useMonthSwipe({
    periods,
    activePeriodId: period.id,
    onSwitchPeriod,
  });

  const isSearching = searchQuery.trim().length > 0;
  const slideClass =
    monthSlideDir === 'left' ? 'animate-month-left' : monthSlideDir === 'right' ? 'animate-month-right' : '';

  return (
    <div {...swipeHandlers} className="flex-1 flex flex-col min-h-0 overflow-hidden touch-pan-y">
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

          <div ref={filterWrapRef} className="relative">
            <button
              type="button"
              aria-label="Filter Kantong Transaksi"
              aria-haspopup="listbox"
              aria-expanded={filterOpen}
              onClick={() => setFilterOpen((v) => !v)}
              className="w-full text-xs font-bold pl-3.5 pr-4 py-2.5 rounded-2xl border flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: filterOpen ? 'var(--status-savings)' : 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            >
              <span className="flex items-center gap-2 min-w-0">
                {activeFilterOption.dotColor && (
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: activeFilterOption.dotColor }}
                  />
                )}
                <span className="truncate">{activeFilterOption.label}</span>
              </span>
              <ChevronDown
                size={15}
                className="shrink-0 transition-transform duration-200"
                style={{
                  color: 'var(--ink-secondary)',
                  transform: filterOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                }}
              />
            </button>

            {filterOpen && (
              <div
                role="listbox"
                aria-label="Pilihan Filter Transaksi"
                className="absolute left-0 right-0 top-full mt-1.5 z-40 rounded-2xl border p-1.5 shadow-xl max-h-60 overflow-y-auto animate-fade-slide"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                {filterOptions.map((opt) => {
                  const selected = opt.value === filterCategoryId;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => {
                        onFilterCategoryChange(opt.value);
                        setFilterOpen(false);
                      }}
                      className="w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-2 text-left text-xs cursor-pointer transition-colors"
                      style={{
                        backgroundColor: selected ? 'var(--status-savings-soft)' : 'transparent',
                        color: selected ? 'var(--status-savings)' : 'var(--ink-primary)',
                        fontWeight: selected ? 700 : 600,
                      }}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        {opt.dotColor && (
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: opt.dotColor }} />
                        )}
                        <span className="truncate">{opt.label}</span>
                      </span>
                      {selected && <Check size={14} className="shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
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
                          ? `${Math.min(idx, 6) * 28}ms`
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
                        aria-label={`Opsi transaksi ${title}`}
                        disabled={isExiting}
                        onClick={() => setActionTx(tx)}
                        className="w-8 h-8 rounded-xl inline-flex items-center justify-center cursor-pointer transition-colors hover:opacity-80"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          color: 'var(--ink-secondary)',
                        }}
                      >
                        <MoreVertical size={15} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Merged Action Sheet: Pilih Edit atau Hapus Transaksi */}
      <BottomSheet
        open={actionTx !== null}
        onClose={() => setActionTx(null)}
        title={
          actionTx
            ? actionTx.note?.trim() ||
              (actionTx.type === 'INCOME' ? 'Pemasukan Tambahan' : actionTx.category_name || 'Pengeluaran')
            : 'Opsi Transaksi'
        }
        subtitle={
          actionTx
            ? `${actionTx.type === 'INCOME' ? '+' : '-'}${formatRupiah(actionTx.amount)} • ${formatShortDateId(actionTx.transaction_date)}`
            : undefined
        }
      >
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => {
              if (!actionTx) return;
              const target = actionTx;
              setActionTx(null);
              setEditingTx(target);
            }}
            className="sb-card sb-card-press w-full p-3.5 flex items-center gap-3 text-left cursor-pointer"
          >
            <span
              className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
            >
              <Pencil size={16} />
            </span>
            <div className="min-w-0">
              <div className="text-[13px] font-extrabold">Edit Transaksi</div>
              <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                Ubah nominal, kantong, tanggal atau keterangan
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!actionTx) return;
              const target = actionTx;
              setActionTx(null);
              handleDeleteWithSlideOut(target);
            }}
            className="sb-card sb-card-press w-full p-3.5 flex items-center gap-3 text-left cursor-pointer"
          >
            <span
              className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--status-over-soft)', color: 'var(--status-over)' }}
            >
              <Trash2 size={16} />
            </span>
            <div className="min-w-0">
              <div className="text-[13px] font-extrabold" style={{ color: 'var(--status-over)' }}>
                Hapus Transaksi
              </div>
              <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                Hapus dari riwayat (bisa diurungkan sementara)
              </div>
            </div>
          </button>
        </div>
      </BottomSheet>

      {/* Modal Edit Transaksi */}
      <EditTransactionModal
        open={editingTx !== null}
        transaction={editingTx}
        periodStartDate={period.start_date}
        periodEndDate={period.end_date}
        categories={categories}
        onClose={() => setEditingTx(null)}
        onSaved={async (msg, updatedTxId) => {
          await onRefresh(msg, updatedTxId);
        }}
      />
    </div>
  );
};
