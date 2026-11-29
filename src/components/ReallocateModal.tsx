import React, { useState } from 'react';

import { budgetService } from '../services/budgetService';
import type { CategoryDashboardItem } from '../types/budget';
import { formatNumberInput, formatRupiah, parseRupiahInput } from '../utils/format';

import { BottomSheet } from './BottomSheet';

interface ReallocateModalProps {
  open: boolean;
  periodId: string;
  targetCategory: CategoryDashboardItem | null;
  categories: CategoryDashboardItem[];
  onClose: () => void;
  onSuccess: (message: string) => void;
}

const ReallocateFormContent: React.FC<{
  periodId: string;
  targetCategory: CategoryDashboardItem;
  categories: CategoryDashboardItem[];
  onClose: () => void;
  onSuccess: (message: string) => void;
}> = ({ periodId, targetCategory, categories, onClose, onSuccess }) => {
  const donors = categories.filter((c) => c.id !== targetCategory.id && c.remaining_balance > 0);
  const firstDonor = donors[0];
  const deficit = targetCategory.remaining_balance < 0 ? Math.abs(targetCategory.remaining_balance) : 0;

  const initialAmount = firstDonor
    ? deficit > 0
      ? Math.min(deficit, firstDonor.remaining_balance)
      : Math.min(100_000, firstDonor.remaining_balance)
    : 0;

  const [fromCategoryId, setFromCategoryId] = useState<string>(firstDonor?.id ?? '');
  const [amount, setAmount] = useState<number>(initialAmount);
  const [reason, setReason] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  const selectedDonor = donors.find((d) => d.id === fromCategoryId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!selectedDonor) {
      setError('Tidak ada kantong donor dengan sisa saldo');
      return;
    }
    if (amount <= 0) {
      setError('Nominal harus lebih dari Rp 0');
      return;
    }
    if (amount > selectedDonor.remaining_balance) {
      setError(
        `Maksimal yang dapat diambil dari ${selectedDonor.name} adalah ${formatRupiah(selectedDonor.remaining_balance)}`,
      );
      return;
    }

    setSubmitting(true);
    try {
      await budgetService.reallocateBudget({
        periodId,
        fromCategoryId: selectedDonor.id,
        toCategoryId: targetCategory.id,
        amount,
        reason: reason || `Tutup selisih ${targetCategory.name}`,
      });
      onSuccess(`Berhasil geser ${formatRupiah(amount)} ke ${targetCategory.name}`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memindahkan jatah');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
        Pindahkan sisa jatah ke <strong style={{ color: 'var(--ink-primary)' }}>{targetCategory.name}</strong>
        {deficit > 0 && (
          <>
            {' '}
            (
            <span className="font-bold" style={{ color: 'var(--status-over)' }}>
              kurang {formatRupiah(deficit)}
            </span>
            )
          </>
        )}
        .
      </p>

      <div className="space-y-2">
        <span className="block text-xs font-bold">Ambil dari kantong:</span>

        {donors.length === 0 ? (
          <div
            className="rounded-xl p-3.5 text-xs border"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-secondary)',
            }}
          >
            Belum ada kantong donor dengan sisa saldo positif di periode ini.
          </div>
        ) : (
          <div className="space-y-2">
            {donors.map((donor) => {
              const selected = donor.id === fromCategoryId;
              return (
                <button
                  key={donor.id}
                  type="button"
                  onClick={() => {
                    setFromCategoryId(donor.id);
                    if (deficit > 0) {
                      setAmount(Math.min(deficit, donor.remaining_balance));
                    } else if (amount > donor.remaining_balance) {
                      setAmount(donor.remaining_balance);
                    }
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3.5 py-3 rounded-xl border text-left cursor-pointer transition-all"
                  style={{
                    backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg-surface)',
                    borderWidth: selected ? '2px' : '1px',
                    borderColor: selected ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0"
                      style={{
                        borderColor: selected ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                      }}
                    >
                      {selected && (
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--accent-primary)' }} />
                      )}
                    </span>
                    <span className="text-xs font-bold truncate">{donor.name}</span>
                  </div>
                  <span
                    className="currency-num text-xs font-extrabold shrink-0"
                    style={{ color: 'var(--status-savings)' }}
                  >
                    Sisa {formatRupiah(donor.remaining_balance)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="space-y-2">
        <label className="block text-xs font-bold" htmlFor="reallocate-amount">
          Nominal dipindahkan (Rp)
        </label>
        <input
          id="reallocate-amount"
          type="text"
          inputMode="numeric"
          value={formatNumberInput(amount)}
          onChange={(e) => setAmount(parseRupiahInput(e.target.value))}
          placeholder="0"
          className="currency-num w-full text-sm font-bold px-3.5 py-3 rounded-xl border outline-none"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
          }}
        />
      </div>

      <div className="space-y-2">
        <label className="block text-xs font-bold" htmlFor="reallocate-reason">
          Catatan alasan (opsional)
        </label>
        <input
          id="reallocate-reason"
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Tutup selisih akhir pekan"
          className="w-full text-xs px-3.5 py-3 rounded-xl border outline-none"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
          }}
        />
      </div>

      {error && (
        <p className="text-xs font-semibold" style={{ color: 'var(--status-over)' }}>
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting || donors.length === 0}
        className="sb-btn sb-btn-primary w-full disabled:opacity-50"
      >
        {submitting ? 'Memindahkan...' : 'Pindahkan Jatah Sekarang'}
      </button>
    </form>
  );
};

export const ReallocateModal: React.FC<ReallocateModalProps> = ({
  open,
  periodId,
  targetCategory,
  categories,
  onClose,
  onSuccess,
}) => {
  return (
    <BottomSheet open={open} onClose={onClose} title="Tutup Selisih (Reallocate)">
      {open && targetCategory && (
        <ReallocateFormContent
          key={targetCategory.id}
          periodId={periodId}
          targetCategory={targetCategory}
          categories={categories}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      )}
    </BottomSheet>
  );
};
