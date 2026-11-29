import { Search, Trash2 } from 'lucide-react';
import React from 'react';

import type { TagRecord, TransactionListItem, TransactionType } from '../types/budget';
import { formatRupiah } from '../utils/format';

interface RiwayatPanelProps {
  transactions: TransactionListItem[];
  tags: TagRecord[];
  search: string;
  typeFilter: 'ALL' | TransactionType;
  tagFilter: string | null;
  onSearchChange: (val: string) => void;
  onTypeFilterChange: (val: 'ALL' | TransactionType) => void;
  onTagFilterChange: (val: string | null) => void;
  onDelete: (tx: TransactionListItem) => Promise<void>;
}

const TYPE_CHIPS: { id: 'ALL' | TransactionType; label: string }[] = [
  { id: 'ALL', label: 'Semua' },
  { id: 'EXPENSE', label: 'Keluar' },
  { id: 'INCOME', label: 'Masuk' },
];

export const RiwayatPanel: React.FC<RiwayatPanelProps> = ({
  transactions,
  tags,
  search,
  typeFilter,
  tagFilter,
  onSearchChange,
  onTypeFilterChange,
  onTagFilterChange,
  onDelete,
}) => {
  return (
    <div className="space-y-3 animate-fade-slide">
      <div className="relative">
        <Search
          size={15}
          className="absolute left-3.5 top-1/2 -translate-y-1/2"
          style={{ color: 'var(--ink-secondary)' }}
        />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Cari catatan transaksi..."
          className="w-full text-xs pl-9 pr-3.5 py-3 rounded-xl border outline-none"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--ink-primary)',
          }}
        />
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {TYPE_CHIPS.map((chip) => {
          const active = typeFilter === chip.id && !tagFilter;
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => {
                onTypeFilterChange(chip.id);
                if (chip.id === 'ALL') onTagFilterChange(null);
              }}
              className="text-[11px] font-bold px-3 py-1.5 rounded-full shrink-0 cursor-pointer transition-colors"
              style={{
                backgroundColor: active
                  ? 'var(--ink-primary)'
                  : typeFilter === chip.id
                    ? 'var(--accent-soft)'
                    : 'var(--bg-surface)',
                color: active
                  ? 'var(--bg-canvas)'
                  : typeFilter === chip.id
                    ? 'var(--accent-primary)'
                    : 'var(--ink-secondary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              {chip.label}
            </button>
          );
        })}

        {tags.map((tag) => {
          const active = tagFilter === tag.name;
          return (
            <button
              key={tag.id}
              type="button"
              onClick={() => onTagFilterChange(active ? null : tag.name)}
              className="text-[11px] font-bold px-3 py-1.5 rounded-full shrink-0 cursor-pointer transition-colors"
              style={{
                backgroundColor: active ? 'var(--accent-primary)' : 'var(--accent-soft)',
                color: active ? '#FFFFFF' : 'var(--accent-primary)',
              }}
            >
              #{tag.name}
            </button>
          );
        })}
      </div>

      {transactions.length === 0 ? (
        <div className="sb-card p-6 text-center space-y-1.5">
          <p className="text-xs font-bold">Belum ada transaksi ditemukan</p>
          <p className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
            Ketuk tombol + di kanan bawah untuk mulai mencatat pengeluaran atau pemasukan.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {transactions.map((tx) => {
            const isIncome = tx.type === 'INCOME';
            const title = tx.note?.trim() || (isIncome ? 'Pemasukan / Bonus' : tx.category_name || 'Pengeluaran');
            const meta = [
              tx.transaction_date,
              isIncome ? 'Pemasukan' : tx.category_name || 'Tanpa Kategori',
              ...tx.tags.map((t) => `#${t}`),
            ].join(' • ');

            return (
              <article key={tx.id} className="sb-card p-3.5 flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-[13px] font-bold leading-snug truncate">{title}</h3>
                  <p className="mt-1 text-[11px] leading-snug" style={{ color: 'var(--ink-secondary)' }}>
                    {meta}
                  </p>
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
                    onClick={() => onDelete(tx)}
                    className="w-8 h-8 rounded-lg inline-flex items-center justify-center cursor-pointer hover:opacity-80"
                    style={{
                      backgroundColor: 'var(--bg-surface-muted)',
                      color: 'var(--ink-secondary)',
                    }}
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
  );
};
