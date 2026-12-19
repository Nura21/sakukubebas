import { AlertCircle, Pencil } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import { budgetService } from '../services/budgetService';
import type { CategoryDashboardItem, TransactionListItem, TransactionType } from '../types/budget';
import { formatNumberInput, formatRupiah, parseRupiahInput } from '../utils/format';

import { AppIcon } from './AppIcons';
import { BottomSheet } from './BottomSheet';

interface EditTransactionModalProps {
  open: boolean;
  transaction: TransactionListItem | null;
  periodStartDate: string;
  periodEndDate: string;
  categories: CategoryDashboardItem[];
  onClose: () => void;
  onSaved: (message: string, updatedTxId: string) => Promise<void>;
}

interface EditablePocketOption {
  category: CategoryDashboardItem;
  available: number;
}

const EditTransactionForm: React.FC<{
  transaction: TransactionListItem;
  periodStartDate: string;
  periodEndDate: string;
  categories: CategoryDashboardItem[];
  onClose: () => void;
  onSaved: (message: string, updatedTxId: string) => Promise<void>;
}> = ({ transaction, periodStartDate, periodEndDate, categories, onClose, onSaved }) => {
  const [txType, setTxType] = useState<TransactionType>(transaction.type);
  const [amount, setAmount] = useState<number>(transaction.amount);
  const [note, setNote] = useState<string>(transaction.note ?? '');
  const [txDate, setTxDate] = useState<string>(transaction.transaction_date);
  const [error, setError] = useState<string>('');
  const [saving, setSaving] = useState(false);

  // Calculate editable capacity per pocket (adding back this transaction's previous amount to its own pocket)
  const pocketOptions = useMemo<EditablePocketOption[]>(() => {
    return categories
      .map((cat) => {
        const isCurrentPocket = transaction.type === 'EXPENSE' && transaction.category_id === cat.id;
        const available = cat.remaining_balance + (isCurrentPocket ? transaction.amount : 0);
        return { category: cat, available };
      })
      .filter((opt) => opt.available > 0 || opt.category.id === transaction.category_id);
  }, [categories, transaction]);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    transaction.type === 'EXPENSE' && transaction.category_id
      ? transaction.category_id
      : (pocketOptions[0]?.category.id ?? ''),
  );

  const selectedOpt = pocketOptions.find((opt) => opt.category.id === selectedCategoryId) ?? pocketOptions[0] ?? null;
  const effectiveCategoryId = selectedOpt?.category.id ?? '';
  const exceedsAvailable = txType === 'EXPENSE' && selectedOpt !== null && amount > selectedOpt.available;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (amount <= 0) {
      setError('Masukkan nominal lebih dari Rp 0');
      return;
    }
    if (txType === 'EXPENSE') {
      if (!selectedOpt) {
        setError('Tidak ada kantong dengan saldo tersedia di bulan ini.');
        return;
      }
      if (amount > selectedOpt.available) {
        setError(
          `Nominal melebihi batas sisa kantong ${selectedOpt.category.name} (Maksimal ${formatRupiah(selectedOpt.available)})`,
        );
        return;
      }
    }

    if (saving) return;
    setSaving(true);
    try {
      await budgetService.updateTransaction({
        transactionId: transaction.id,
        type: txType,
        amount,
        categoryId: txType === 'EXPENSE' ? effectiveCategoryId : null,
        transactionDate: txDate,
        note,
      });
      onClose();
      await onSaved('Transaksi berhasil diperbarui', transaction.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui transaksi');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form id="edit-tx-form" onSubmit={handleSubmit} className="space-y-4">
      {/* Segmented Toggle: Pengeluaran | Pemasukan */}
      <div className="grid grid-cols-2 p-1 rounded-2xl" style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
        <button
          type="button"
          onClick={() => {
            setTxType('EXPENSE');
            setError('');
          }}
          className="py-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
          style={{
            backgroundColor: txType === 'EXPENSE' ? 'var(--bg-surface)' : 'transparent',
            color: txType === 'EXPENSE' ? 'var(--ink-primary)' : 'var(--ink-secondary)',
            boxShadow: txType === 'EXPENSE' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
          }}
        >
          Pengeluaran
        </button>
        <button
          type="button"
          onClick={() => {
            setTxType('INCOME');
            setError('');
          }}
          className="py-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
          style={{
            backgroundColor: txType === 'INCOME' ? 'var(--bg-surface)' : 'transparent',
            color: txType === 'INCOME' ? 'var(--status-savings)' : 'var(--ink-secondary)',
            boxShadow: txType === 'INCOME' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
          }}
        >
          Pemasukan
        </button>
      </div>

      {/* Nominal Input */}
      <div className="space-y-1.5">
        <label
          htmlFor="edit-tx-amount"
          className="text-[11px] font-extrabold uppercase tracking-wider"
          style={{ color: 'var(--ink-secondary)' }}
        >
          Nominal
        </label>
        <div
          className="rounded-2xl p-3.5 border flex items-center gap-1.5"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: exceedsAvailable ? 'var(--rose-alert)' : 'var(--border-subtle)',
          }}
        >
          <span className="text-sm font-bold" style={{ color: 'var(--ink-secondary)' }}>
            Rp
          </span>
          <input
            id="edit-tx-amount"
            type="text"
            inputMode="numeric"
            value={formatNumberInput(amount)}
            onChange={(e) => {
              setAmount(parseRupiahInput(e.target.value));
              setError('');
            }}
            placeholder="0"
            className="currency-num w-full text-lg font-extrabold bg-transparent outline-none"
          />
        </div>
      </div>

      {/* Kategori / Kantong Picker (only for EXPENSE) */}
      {txType === 'EXPENSE' && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="edit-tx-pocket"
              className="text-[11px] font-extrabold uppercase tracking-wider"
              style={{ color: 'var(--ink-secondary)' }}
            >
              Kantong / Kategori
            </label>
            {selectedOpt && (
              <span
                className="currency-num text-[11px] font-bold"
                style={{ color: exceedsAvailable ? 'var(--status-over)' : 'var(--status-savings)' }}
              >
                Maks. {formatRupiah(selectedOpt.available)}
              </span>
            )}
          </div>

          {pocketOptions.length === 0 ? (
            <div
              className="rounded-2xl p-3 border text-xs"
              style={{
                backgroundColor: 'var(--status-over-soft)',
                borderColor: 'rgba(225, 29, 72, 0.25)',
                color: 'var(--status-over)',
              }}
            >
              Semua kantong sudah tersisa Rp 0. Tambahkan alokasi kantong terlebih dahulu.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-1.5 max-h-44 overflow-y-auto pr-0.5">
              {pocketOptions.map(({ category, available }) => {
                const isSelected = category.id === effectiveCategoryId;
                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => {
                      setSelectedCategoryId(category.id);
                      setError('');
                    }}
                    className="w-full rounded-xl px-3 py-2.5 border flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                    style={{
                      backgroundColor: isSelected ? 'var(--status-savings-soft)' : 'var(--bg-canvas)',
                      borderColor: isSelected ? 'var(--status-savings)' : 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-7 h-7 rounded-lg inline-flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${category.color_hex}18`, color: category.color_hex }}
                      >
                        <AppIcon name={category.icon || 'wallet'} size={14} color={category.color_hex} />
                      </span>
                      <span className="text-xs font-bold truncate">{category.name}</span>
                    </div>
                    <span
                      className="currency-num text-[11px] font-bold shrink-0"
                      style={{ color: 'var(--ink-secondary)' }}
                    >
                      {formatRupiah(available)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Keterangan & Tanggal */}
      <div className="grid grid-cols-1 gap-3">
        <div className="space-y-1.5">
          <label
            htmlFor="edit-tx-note"
            className="text-[11px] font-extrabold uppercase tracking-wider"
            style={{ color: 'var(--ink-secondary)' }}
          >
            Keterangan
          </label>
          <input
            id="edit-tx-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Makan siang, bayar kos, bonus..."
            className="w-full text-xs font-medium px-3.5 py-3 rounded-2xl border outline-none"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-primary)',
            }}
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="edit-tx-date"
            className="text-[11px] font-extrabold uppercase tracking-wider"
            style={{ color: 'var(--ink-secondary)' }}
          >
            Tanggal
          </label>
          <input
            id="edit-tx-date"
            type="date"
            min={periodStartDate}
            max={periodEndDate}
            value={txDate}
            onClick={(e) => {
              try {
                (e.currentTarget as HTMLInputElement).showPicker?.();
              } catch {
                // ignore browsers that disallow programmatic showPicker
              }
            }}
            onChange={(e) => setTxDate(e.target.value)}
            className="w-full text-xs font-bold px-3.5 py-3 rounded-2xl border outline-none cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-primary)',
            }}
          />
        </div>
      </div>

      {(error || exceedsAvailable) && (
        <div
          className="rounded-2xl p-3 border flex items-start gap-2 text-xs leading-relaxed"
          style={{
            backgroundColor: 'var(--status-over-soft)',
            borderColor: 'rgba(225, 29, 72, 0.25)',
            color: 'var(--status-over)',
          }}
        >
          <AlertCircle size={15} className="shrink-0 mt-0.5" />
          <span>
            {error ||
              `Nominal melebihi batas sisa kantong ${selectedOpt?.category.name} (Maksimal ${formatRupiah(selectedOpt?.available ?? 0)})`}
          </span>
        </div>
      )}
    </form>
  );
};

export const EditTransactionModal: React.FC<EditTransactionModalProps> = ({
  open,
  transaction,
  periodStartDate,
  periodEndDate,
  categories,
  onClose,
  onSaved,
}) => {
  if (!transaction) return null;

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Edit Transaksi"
      subtitle="Nominal, kantong, tanggal & keterangan langsung menyesuaikan"
      headerIcon={
        <span
          className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
        >
          <Pencil size={16} />
        </span>
      }
      footer={
        <div className="grid grid-cols-2 gap-2.5">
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
          <button type="submit" form="edit-tx-form" className="sb-btn sb-btn-primary rounded-2xl">
            Simpan Perubahan
          </button>
        </div>
      }
    >
      <EditTransactionForm
        key={`${transaction.id}-${transaction.updated_at}`}
        transaction={transaction}
        periodStartDate={periodStartDate}
        periodEndDate={periodEndDate}
        categories={categories}
        onClose={onClose}
        onSaved={onSaved}
      />
    </BottomSheet>
  );
};
