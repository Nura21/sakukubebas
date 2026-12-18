import { Trash2 } from 'lucide-react';
import React, { useState } from 'react';

import type { FifoDeletePreview } from '../types/budget';
import { getPeriodBounds } from '../utils/format';

import { BottomSheet } from './BottomSheet';

interface FifoDeleteModalProps {
  open: boolean;
  preview: FifoDeletePreview | null;
  onClose: () => void;
  onConfirmDelete: () => Promise<void>;
}

export const FifoDeleteModal: React.FC<FifoDeleteModalProps> = ({ open, preview, onClose, onConfirmDelete }) => {
  const [deleting, setDeleting] = useState(false);

  if (!preview) return null;

  const activeBounds = getPeriodBounds(preview.activePeriod.period_key);
  const targets = preview.targetPeriods;

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await onConfirmDelete();
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Hapus Data Bulanan"
      headerIcon={
        <span
          className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
          style={{ backgroundColor: 'var(--status-over-soft)', color: 'var(--status-over)' }}
        >
          <Trash2 size={17} />
        </span>
      }
    >
      <div className="space-y-4">
        {targets.length === 0 ? (
          <>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              Belum ada bulan lama sebelum bulan aktif{' '}
              <strong style={{ color: 'var(--ink-primary)' }}>{activeBounds.displayLabel}</strong> yang dapat dihapus.
              Bulan aktif selalu terlindungi.
            </p>
            <button type="button" onClick={onClose} className="sb-btn sb-btn-primary w-full rounded-2xl">
              Mengerti
            </button>
          </>
        ) : (
          <>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              Sistem akan menghapus{' '}
              <strong style={{ color: 'var(--ink-primary)' }}>{targets.length} bulan terlama</strong> sebelum{' '}
              <strong style={{ color: 'var(--ink-primary)' }}>{activeBounds.displayLabel}</strong> secara berurutan dari
              data paling awal:
            </p>

            {/* Explicit Month Badges (SS 18) */}
            <div className="flex flex-wrap gap-2">
              {targets.map((p) => {
                const pb = getPeriodBounds(p.period_key);
                return (
                  <span
                    key={p.id}
                    className="text-[11.5px] font-bold px-3 py-1.5 rounded-xl border"
                    style={{
                      backgroundColor: 'var(--status-over-soft)',
                      borderColor: 'rgba(225, 29, 72, 0.25)',
                      color: 'var(--status-over)',
                    }}
                  >
                    {pb.displayLabel}
                  </span>
                );
              })}
            </div>

            <p className="text-[11px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              Bulan aktif <strong style={{ color: 'var(--ink-primary)' }}>{activeBounds.displayLabel}</strong>
              {preview.remainingOtherCount > 0
                ? ` dan ${preview.remainingOtherCount} bulan lainnya tetap tersimpan aman.`
                : ' tetap tersimpan aman.'}
            </p>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="sb-btn rounded-2xl border"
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
                onClick={handleDelete}
                className="sb-btn rounded-2xl disabled:opacity-50"
                style={{ backgroundColor: 'var(--rose-alert)', color: '#FFFFFF' }}
              >
                {deleting ? 'Menghapus...' : `Hapus ${targets.length} Bulan`}
              </button>
            </div>
          </>
        )}
      </div>
    </BottomSheet>
  );
};
