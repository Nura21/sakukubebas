import { Lock, Pencil, Trash2 } from 'lucide-react';
import React, { useState } from 'react';

import type { CategoryDashboardItem } from '../types/budget';
import { formatRupiah } from '../utils/format';

import { AppIcon } from './AppIcons';
import { BottomSheet } from './BottomSheet';

interface PocketDetailModalProps {
  open: boolean;
  category: CategoryDashboardItem | null;
  monthLabel: string;
  onClose: () => void;
  onEdit: (category: CategoryDashboardItem) => void;
  onManageTransactions: (categoryId: string) => void;
  onDelete: (category: CategoryDashboardItem) => Promise<void>;
}

export const PocketDetailModal: React.FC<PocketDetailModalProps> = ({
  open,
  category,
  monthLabel,
  onClose,
  onEdit,
  onManageTransactions,
  onDelete,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!category) return null;

  const isLocked = category.linked_tx_count > 0;
  const barWidth = Math.min(100, Math.max(0, category.percent_used));

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await onDelete(category);
      setConfirmDelete(false);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={() => {
        setConfirmDelete(false);
        onClose();
      }}
      title={category.name}
      subtitle={monthLabel}
      headerIcon={
        <span
          className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: `${category.color_hex}18`, color: category.color_hex }}
        >
          <AppIcon name={category.icon} size={19} color={category.color_hex} />
        </span>
      }
    >
      <div className="space-y-4">
        {/* Summary Card */}
        <div
          className="rounded-[20px] p-4 border space-y-3"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
              Tersisa
            </span>
            <span className="currency-num text-[17px] font-extrabold" style={{ color: 'var(--ink-primary)' }}>
              {formatRupiah(category.remaining_balance)}
            </span>
          </div>

          <div
            className="h-[6px] w-full rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--bg-surface-muted)' }}
          >
            <div
              className="h-full rounded-full sb-progress-fill"
              style={{ width: `${barWidth}%`, backgroundColor: category.color_hex }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] font-semibold">
            <span className="currency-num" style={{ color: 'var(--ink-secondary)' }}>
              Terpakai {formatRupiah(category.total_spent)}
            </span>
            <span className="currency-num" style={{ color: 'var(--ink-secondary)' }}>
              Dialokasikan {formatRupiah(category.allocated_amount)}
            </span>
          </div>
        </div>

        {/* Amber Guard Banner when linkedTxCount > 0 */}
        {isLocked && (
          <div
            className="rounded-2xl p-3.5 border flex items-start gap-2.5"
            style={{
              backgroundColor: 'var(--status-warning-soft)',
              borderColor: 'rgba(217, 119, 6, 0.3)',
            }}
          >
            <Lock size={15} className="shrink-0 mt-0.5" style={{ color: 'var(--status-warning)' }} />
            <p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--status-warning)' }}>
              <strong>Masih ada {category.linked_tx_count} transaksi</strong> di kantong ini. Hapus transaksinya di menu{' '}
              <strong>Transaksi</strong> dulu agar saldo kembali sebelum mengubah alokasi atau menghapus kantong.
            </p>
          </div>
        )}

        {/* Inline delete confirmation when unlocked */}
        {confirmDelete && !isLocked ? (
          <div
            className="rounded-2xl p-3.5 border space-y-3 animate-fade-slide"
            style={{
              backgroundColor: 'var(--status-over-soft)',
              borderColor: 'rgba(225, 29, 72, 0.3)',
            }}
          >
            <p className="text-xs font-semibold" style={{ color: 'var(--status-over)' }}>
              Hapus kantong &ldquo;{category.name}&rdquo;? Alokasinya akan otomatis kembali ke Sisa Uang Bulan Ini.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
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
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="sb-btn disabled:opacity-50"
                style={{ backgroundColor: 'var(--rose-alert)', color: '#FFFFFF' }}
              >
                {deleting ? 'Menghapus...' : 'Hapus Kantong'}
              </button>
            </div>
          </div>
        ) : (
          /* 3 Icon-Only Action Buttons matching SS 07 */
          <div className="grid grid-cols-3 gap-2.5 pt-1">
            <button
              type="button"
              aria-label="Hapus Kantong"
              disabled={isLocked}
              onClick={() => setConfirmDelete(true)}
              className="h-12 rounded-2xl border flex items-center justify-center cursor-pointer transition-opacity disabled:opacity-35 disabled:cursor-not-allowed sb-card-press"
              style={{
                backgroundColor: isLocked ? 'var(--bg-surface-muted)' : 'var(--status-over-soft)',
                borderColor: isLocked ? 'var(--border-subtle)' : 'rgba(225, 29, 72, 0.25)',
                color: isLocked ? 'var(--ink-secondary)' : 'var(--status-over)',
              }}
            >
              <Trash2 size={18} />
            </button>

            <button
              type="button"
              aria-label="Kelola Transaksi Kantong"
              onClick={() => {
                onClose();
                onManageTransactions(category.id);
              }}
              className="h-12 rounded-2xl border flex items-center justify-center cursor-pointer sb-card-press"
              style={{
                backgroundColor: 'var(--status-savings-soft)',
                borderColor: 'rgba(5, 150, 105, 0.28)',
                color: 'var(--status-savings)',
              }}
            >
              <AppIcon name="receipt-dollar" size={19} />
            </button>

            <button
              type="button"
              aria-label="Ubah Kantong"
              onClick={() => {
                onClose();
                onEdit(category);
              }}
              className="h-12 rounded-2xl flex items-center justify-center cursor-pointer sb-card-press"
              style={{
                backgroundColor: 'var(--cta-bg)',
                color: 'var(--cta-ink)',
              }}
            >
              <Pencil size={17} />
            </button>
          </div>
        )}
      </div>
    </BottomSheet>
  );
};
