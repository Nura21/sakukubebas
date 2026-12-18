import React, { useMemo, useState } from 'react';

import { budgetService } from '../services/budgetService';
import type { CategoryDashboardItem, TransactionType } from '../types/budget';
import { formatNumberInput, formatRupiah, getTodayIsoDate, parseRupiahInput } from '../utils/format';

import { AppIcon } from './AppIcons';
import { BottomSheet } from './BottomSheet';

interface QuickAddSheetProps {
  open: boolean;
  periodId: string;
  periodStartDate?: string;
  periodEndDate?: string;
  categories: CategoryDashboardItem[];
  onClose: () => void;
  onSaved: (message: string, createdTxId?: string) => void;
  onErrorToast?: (message: string) => void;
}

function getDefaultDateForPeriod(startDate?: string, endDate?: string): string {
  const today = getTodayIsoDate();
  if (startDate && endDate && (today < startDate || today > endDate)) {
    return startDate;
  }
  return today;
}

const QUICK_CHIPS = [
  { label: '+15rb', add: 15_000 },
  { label: '+50rb', add: 50_000 },
  { label: '+100rb', add: 100_000 },
  { label: '+250rb', add: 250_000 },
];

const QuickAddFormContent: React.FC<{
  periodId: string;
  periodStartDate?: string;
  periodEndDate?: string;
  categories: CategoryDashboardItem[];
  onClose: () => void;
  onSaved: (message: string, createdTxId?: string) => void;
  onErrorToast?: (message: string) => void;
}> = ({ periodId, periodStartDate, periodEndDate, categories, onClose, onSaved, onErrorToast }) => {
  const [txType, setTxType] = useState<TransactionType>('EXPENSE');
  const [amount, setAmount] = useState<number>(0);
  const [localCategories, setLocalCategories] = useState<CategoryDashboardItem[]>(categories);

  // Anti-saldo-minus rule (Page 10): exclude pockets with Rp 0 remaining from expense dropdown
  const availablePockets = useMemo(() => localCategories.filter((c) => c.remaining_balance > 0), [localCategories]);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(availablePockets[0]?.id ?? '');
  const [showInlineCategory, setShowInlineCategory] = useState(false);
  const [inlineName, setInlineName] = useState('');
  const [inlineBudget, setInlineBudget] = useState<number>(0);
  const [note, setNote] = useState('');
  const [txDate, setTxDate] = useState(() => getDefaultDateForPeriod(periodStartDate, periodEndDate));
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const selectedPocket = availablePockets.find((c) => c.id === selectedCategoryId) ?? availablePockets[0] ?? null;
  const effectiveCategoryId = selectedPocket?.id ?? '';
  const exceedsRemaining = txType === 'EXPENSE' && selectedPocket !== null && amount > selectedPocket.remaining_balance;

  const handleCreateInlineCategory = async () => {
    const clean = inlineName.trim();
    if (!clean) {
      setError('Isi nama kantong baru terlebih dahulu');
      return;
    }
    if (inlineBudget <= 0) {
      setError('Isi alokasi kantong lebih dari Rp 0 agar bisa dipakai pengeluaran');
      return;
    }
    try {
      const created = await budgetService.upsertCategory({
        periodId,
        name: clean,
        allocatedAmount: inlineBudget,
        colorHex: '#059669',
        icon: 'wallet',
      });
      const newDashItem: CategoryDashboardItem = {
        id: created.id,
        name: created.name,
        icon: created.icon,
        color_hex: created.color_hex,
        bucket_nature_code: created.bucket_nature_code,
        bucket_nature_label: null,
        allocated_amount: inlineBudget,
        realloc_in: 0,
        realloc_out: 0,
        effective_budget: inlineBudget,
        total_spent: 0,
        remaining_balance: inlineBudget,
        percent_used: 0,
        linked_tx_count: 0,
        status: 'normal',
        sort_order: created.sort_order,
      };
      setLocalCategories((prev) => [...prev, newDashItem]);
      setSelectedCategoryId(created.id);
      setInlineName('');
      setInlineBudget(0);
      setShowInlineCategory(false);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat kantong');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (amount <= 0) {
      setError('Masukkan nominal lebih dari Rp 0');
      return;
    }
    if (txType === 'EXPENSE') {
      if (!selectedPocket) {
        const msg = 'Semua kantong sudah tersisa Rp 0. Tambah kantong baru atau sesuaikan alokasi.';
        setError(msg);
        onErrorToast?.(msg);
        return;
      }
      if (amount > selectedPocket.remaining_balance) {
        const msg = `Nominal melebihi sisa kantong ${selectedPocket.name} (Tersisa ${formatRupiah(selectedPocket.remaining_balance)})`;
        setError(msg);
        onErrorToast?.(msg);
        return;
      }
    }

    if (submitting) return;
    setSubmitting(true);
    try {
      const created = await budgetService.createTransaction({
        periodId,
        type: txType,
        amount,
        categoryId: txType === 'EXPENSE' ? effectiveCategoryId : null,
        transactionDate: txDate,
        note,
      });
      onSaved(
        txType === 'EXPENSE'
          ? `Pengeluaran ${formatRupiah(amount)} tersimpan`
          : `Pemasukan ${formatRupiah(amount)} masuk ke Sisa Uang`,
        created.id,
      );
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan transaksi';
      setError(msg);
      onErrorToast?.(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form id="quick-add-form" onSubmit={handleSubmit} className="space-y-4">
      {/* Segmented Toggle: Pengeluaran | Pemasukan (SS 09) */}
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

      {/* NOMINAL Card */}
      <div
        className="rounded-2xl p-3.5 border"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: exceedsRemaining ? 'var(--status-over)' : 'var(--border-subtle)',
        }}
      >
        <label
          htmlFor="quick-add-amount"
          className="block text-[10px] font-bold tracking-wider uppercase"
          style={{ color: 'var(--ink-secondary)' }}
        >
          NOMINAL
        </label>
        <div className="mt-1 flex items-center gap-1.5">
          <span className="text-base font-bold" style={{ color: 'var(--ink-secondary)' }}>
            Rp
          </span>
          <input
            id="quick-add-amount"
            type="text"
            inputMode="numeric"
            value={formatNumberInput(amount)}
            onChange={(e) => {
              setAmount(parseRupiahInput(e.target.value));
              setError('');
            }}
            placeholder="0"
            className="currency-num w-full text-[22px] font-extrabold bg-transparent outline-none"
            style={{ color: exceedsRemaining ? 'var(--status-over)' : 'var(--ink-primary)' }}
          />
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => {
                setAmount((prev) => prev + chip.add);
                setError('');
              }}
              className="text-[11px] font-bold px-2.5 py-1 rounded-full cursor-pointer border"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            >
              {chip.label}
            </button>
          ))}
          {amount > 0 && (
            <button
              type="button"
              onClick={() => setAmount(0)}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-full cursor-pointer"
              style={{ color: 'var(--ink-secondary)' }}
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Pilih Kantong (EXPENSE) or Pemasukan Info Banner (INCOME) */}
      {txType === 'EXPENSE' ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="quick-add-pocket" className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
              Pilih Kantong
            </label>
            <button
              type="button"
              onClick={() => setShowInlineCategory((v) => !v)}
              className="text-xs font-bold cursor-pointer"
              style={{ color: 'var(--status-savings)' }}
            >
              {showInlineCategory ? 'Tutup' : '+ Kantong Baru'}
            </button>
          </div>

          {showInlineCategory && (
            <div
              className="rounded-2xl p-3 border space-y-2.5 animate-fade-slide"
              style={{
                backgroundColor: 'var(--status-savings-soft)',
                borderColor: 'rgba(5, 150, 105, 0.3)',
              }}
            >
              <div className="text-[11px] font-bold" style={{ color: 'var(--status-savings)' }}>
                Buat Kantong Baru
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Nama kantong (mis. Hobi)"
                  value={inlineName}
                  onChange={(e) => setInlineName(e.target.value)}
                  className="text-xs font-semibold px-3 py-2 rounded-xl border outline-none"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                />
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Alokasi Rp (mis. 500.000)"
                  value={formatNumberInput(inlineBudget)}
                  onChange={(e) => setInlineBudget(parseRupiahInput(e.target.value))}
                  className="currency-num text-xs font-semibold px-3 py-2 rounded-xl border outline-none"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                />
              </div>
              <button
                type="button"
                onClick={handleCreateInlineCategory}
                className="text-xs font-bold px-3.5 py-1.5 rounded-xl cursor-pointer"
                style={{ backgroundColor: 'var(--status-savings)', color: '#FFFFFF' }}
              >
                Buat &amp; Pilih
              </button>
            </div>
          )}

          {availablePockets.length === 0 ? (
            <div
              className="rounded-2xl p-3 border text-xs"
              style={{
                backgroundColor: 'var(--status-warning-soft)',
                borderColor: 'rgba(217, 119, 6, 0.3)',
                color: 'var(--status-warning)',
              }}
            >
              Tidak ada kantong dengan saldo tersisa (&gt; Rp 0). Ketuk <strong>+ Kantong Baru</strong> di atas untuk
              menambah alokasi baru.
            </div>
          ) : (
            <>
              <select
                id="quick-add-pocket"
                value={effectiveCategoryId}
                onChange={(e) => {
                  setSelectedCategoryId(e.target.value);
                  setError('');
                }}
                className="w-full text-[13px] font-bold px-3.5 py-3 rounded-2xl border outline-none"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              >
                {availablePockets.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name} — Tersisa {formatRupiah(cat.remaining_balance)}
                  </option>
                ))}
              </select>

              {selectedPocket && (
                <div className="text-[11px] font-semibold px-0.5 flex items-center justify-between">
                  <span style={{ color: exceedsRemaining ? 'var(--status-over)' : 'var(--ink-secondary)' }}>
                    Tersisa:{' '}
                    <strong
                      className="currency-num"
                      style={{ color: exceedsRemaining ? 'var(--status-over)' : 'var(--ink-primary)' }}
                    >
                      {formatRupiah(selectedPocket.remaining_balance)}
                    </strong>
                  </span>
                  {exceedsRemaining && (
                    <span className="font-bold" style={{ color: 'var(--status-over)' }}>
                      Melebihi saldo kantong
                    </span>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <div
          className="rounded-2xl p-3.5 border flex items-start gap-2.5"
          style={{
            backgroundColor: 'var(--status-savings-soft)',
            borderColor: 'rgba(5, 150, 105, 0.3)',
          }}
        >
          <div className="mt-0.5 shrink-0" style={{ color: 'var(--status-savings)' }}>
            <AppIcon name="sparkles" size={16} />
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-primary)' }}>
            Pemasukan tambahan (bonus, THR, freelance) otomatis menambah <strong>Sisa Uang Bulan Ini</strong> tanpa
            mengubah alokasi kantongmu.
          </p>
        </div>
      )}

      {/* Tanggal */}
      <div className="space-y-1.5">
        <label htmlFor="quick-add-date" className="block text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
          Tanggal
        </label>
        <input
          id="quick-add-date"
          type="date"
          aria-label="Tanggal transaksi"
          value={txDate}
          min={periodStartDate}
          max={periodEndDate}
          onChange={(e) => setTxDate(e.target.value)}
          className="w-full text-[13px] font-semibold px-3.5 py-2.5 rounded-2xl border outline-none"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--ink-primary)',
          }}
        />
      </div>

      {/* Keterangan */}
      <div className="space-y-1.5">
        <label htmlFor="quick-add-note" className="block text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
          Keterangan
        </label>
        <input
          id="quick-add-note"
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Contoh: Makan siang, beli kebutuhan rumah..."
          className="w-full text-[13px] px-3.5 py-3 rounded-2xl border outline-none"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--ink-primary)',
          }}
        />
      </div>

      {error && (
        <p className="text-xs font-semibold" style={{ color: 'var(--status-over)' }}>
          {error}
        </p>
      )}
    </form>
  );
};

export const QuickAddSheet: React.FC<QuickAddSheetProps> = ({
  open,
  periodId,
  periodStartDate,
  periodEndDate,
  categories,
  onClose,
  onSaved,
  onErrorToast,
}) => {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Tambah Transaksi"
      footer={
        <button type="submit" form="quick-add-form" className="sb-btn sb-btn-primary w-full h-12 rounded-2xl">
          Simpan Transaksi
        </button>
      }
    >
      {open && (
        <QuickAddFormContent
          periodId={periodId}
          periodStartDate={periodStartDate}
          periodEndDate={periodEndDate}
          categories={categories}
          onClose={onClose}
          onSaved={onSaved}
          onErrorToast={onErrorToast}
        />
      )}
    </BottomSheet>
  );
};
