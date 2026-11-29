import { Plus } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { budgetService } from '../services/budgetService';
import type { CategoryDashboardItem, TagRecord, TransactionType } from '../types/budget';
import { formatNumberInput, formatRupiah, getTodayIsoDate, normalizeTagName, parseRupiahInput } from '../utils/format';

import { AppIcon } from './AppIcons';
import { BottomSheet } from './BottomSheet';

interface QuickAddSheetProps {
  open: boolean;
  periodId: string;
  periodStartDate?: string;
  periodEndDate?: string;
  categories: CategoryDashboardItem[];
  onClose: () => void;
  onSaved: (message: string) => void;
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
  onSaved: (message: string) => void;
}> = ({ periodId, periodStartDate, periodEndDate, categories, onClose, onSaved }) => {
  const [txType, setTxType] = useState<TransactionType>('EXPENSE');
  const [amount, setAmount] = useState<number>(0);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(categories[0]?.id ?? '');
  const [localCategories, setLocalCategories] = useState<CategoryDashboardItem[]>(categories);
  const [showInlineCategory, setShowInlineCategory] = useState(false);
  const [inlineName, setInlineName] = useState('');
  const [inlineBudget, setInlineBudget] = useState<number>(0);
  const [availableTags, setAvailableTags] = useState<TagRecord[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [showTagInput, setShowTagInput] = useState(false);
  const [newTagText, setNewTagText] = useState('');
  const [note, setNote] = useState('');
  const [txDate, setTxDate] = useState(() => getDefaultDateForPeriod(periodStartDate, periodEndDate));
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let mounted = true;
    budgetService.getAllTags().then((list) => {
      if (mounted) setAvailableTags(list);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleCreateInlineCategory = async () => {
    const clean = inlineName.trim();
    if (!clean) {
      setError('Isi nama kategori baru terlebih dahulu');
      return;
    }
    try {
      const created = await budgetService.upsertCategory({
        periodId,
        name: clean,
        allocatedAmount: inlineBudget,
        colorHex: '#4338CA',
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
      setError(err instanceof Error ? err.message : 'Gagal membuat kategori');
    }
  };

  const handleAddTag = async () => {
    const normalized = normalizeTagName(newTagText);
    if (!normalized) return;
    try {
      const tag = await budgetService.createTag(normalized);
      setAvailableTags((prev) => (prev.some((t) => t.name === tag.name) ? prev : [...prev, tag]));
      setSelectedTags((prev) => (prev.includes(tag.name) ? prev : [...prev, tag.name]));
      setNewTagText('');
      setShowTagInput(false);
    } catch {
      // ignore invalid tag
    }
  };

  const toggleTag = (tagName: string) => {
    setSelectedTags((prev) => (prev.includes(tagName) ? prev.filter((t) => t !== tagName) : [...prev, tagName]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (amount <= 0) {
      setError('Masukkan nominal lebih dari Rp 0');
      return;
    }
    if (txType === 'EXPENSE' && !selectedCategoryId) {
      setError('Pilih kantong kategori atau buat kategori baru');
      return;
    }

    if (submitting) return;
    setSubmitting(true);
    try {
      await budgetService.createTransaction({
        periodId,
        type: txType,
        amount,
        categoryId: txType === 'EXPENSE' ? selectedCategoryId : null,
        transactionDate: txDate,
        note,
        tags: selectedTags,
      });
      onSaved(
        txType === 'EXPENSE'
          ? `Pengeluaran ${formatRupiah(amount)} tersimpan`
          : `Pemasukan ${formatRupiah(amount)} masuk ke Laporan`,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan transaksi');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form id="quick-add-form" onSubmit={handleSubmit} className="space-y-3.5">
      {/* Segmented Control */}
      <div className="grid grid-cols-2 p-1 rounded-2xl" style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
        <button
          type="button"
          onClick={() => setTxType('EXPENSE')}
          className="py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer"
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
          onClick={() => setTxType('INCOME')}
          className="py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer"
          style={{
            backgroundColor: txType === 'INCOME' ? 'var(--bg-surface)' : 'transparent',
            color: txType === 'INCOME' ? 'var(--ink-primary)' : 'var(--ink-secondary)',
            boxShadow: txType === 'INCOME' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
          }}
        >
          Pemasukan / Bonus
        </button>
      </div>

      {/* Nominal Card (proportional size for comfortable mobile typing) */}
      <div
        className="rounded-2xl p-3 border"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-subtle)',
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
          <span className="text-sm font-bold" style={{ color: 'var(--ink-secondary)' }}>
            Rp
          </span>
          <input
            id="quick-add-amount"
            type="text"
            inputMode="numeric"
            value={formatNumberInput(amount)}
            onChange={(e) => setAmount(parseRupiahInput(e.target.value))}
            placeholder="0"
            className="currency-num w-full text-lg font-extrabold bg-transparent outline-none"
          />
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => setAmount((prev) => prev + chip.add)}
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

      {/* Category Picker (EXPENSE) or Income Info Banner (INCOME) */}
      {txType === 'EXPENSE' ? (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold">Pilih Kategori</span>
            <button
              type="button"
              onClick={() => setShowInlineCategory((v) => !v)}
              className="text-xs font-bold cursor-pointer"
              style={{ color: 'var(--accent-primary)' }}
            >
              {showInlineCategory ? 'Tutup Form' : '+ Kategori Baru'}
            </button>
          </div>

          {showInlineCategory && (
            <div
              className="rounded-2xl p-3 border space-y-2.5 animate-fade-slide"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent-primary)',
              }}
            >
              <div className="text-[11px] font-bold" style={{ color: 'var(--accent-primary)' }}>
                Buat Kategori Inline (tanpa batal catat)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Nama (mis. Hobi)"
                  value={inlineName}
                  onChange={(e) => setInlineName(e.target.value)}
                  className="text-xs font-medium px-3 py-2 rounded-xl border outline-none"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--ink-primary)',
                  }}
                />
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Jatah Rp (mis. 500.000)"
                  value={formatNumberInput(inlineBudget)}
                  onChange={(e) => setInlineBudget(parseRupiahInput(e.target.value))}
                  className="currency-num text-xs font-medium px-3 py-2 rounded-xl border outline-none"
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
                style={{ backgroundColor: 'var(--accent-primary)', color: '#FFFFFF' }}
              >
                Buat &amp; Pilih
              </button>
            </div>
          )}

          {localCategories.length === 0 ? (
            <p className="text-xs py-2" style={{ color: 'var(--ink-secondary)' }}>
              Belum ada kantong kategori. Ketuk <strong>+ Kategori Baru</strong> di atas.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {localCategories.map((cat) => {
                const selected = cat.id === selectedCategoryId;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategoryId(cat.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border"
                    style={{
                      backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                      borderColor: selected ? 'var(--accent-primary)' : 'var(--border-subtle)',
                      color: selected ? 'var(--accent-primary)' : 'var(--ink-primary)',
                    }}
                  >
                    <span
                      className="w-5 h-5 rounded-md inline-flex items-center justify-center shrink-0"
                      style={{ backgroundColor: cat.color_hex }}
                    >
                      <AppIcon name={cat.icon} size={12} color="#FFFFFF" />
                    </span>
                    <span className="truncate max-w-[140px]">{cat.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div
          className="rounded-2xl p-3.5 border flex items-start gap-2.5"
          style={{
            backgroundColor: 'var(--status-savings-soft)',
            borderColor: 'var(--status-savings)',
          }}
        >
          <div className="mt-0.5 shrink-0" style={{ color: 'var(--status-savings)' }}>
            <AppIcon name="sparkles" size={16} />
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-primary)' }}>
            Bonus, THR, atau pemasukan freelance otomatis masuk ke <strong>Laporan Pemasukan</strong> tanpa mengubah
            plafon kantong bulananmu.
          </p>
        </div>
      )}

      {/* Free Tags */}
      <div className="space-y-2">
        <span className="block text-xs font-bold">Tag Bebas (Opsional)</span>
        <div className="flex flex-wrap gap-1.5">
          {availableTags.map((tag) => {
            const active = selectedTags.includes(tag.name);
            return (
              <button
                key={tag.id}
                type="button"
                onClick={() => toggleTag(tag.name)}
                className="text-[11px] font-bold px-2.5 py-1 rounded-full cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent-primary)' : 'var(--bg-surface-muted)',
                  color: active ? '#FFFFFF' : 'var(--ink-secondary)',
                }}
              >
                #{tag.name}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setShowTagInput((v) => !v)}
            className="text-[11px] font-bold px-2.5 py-1 rounded-full cursor-pointer inline-flex items-center gap-0.5 border"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-secondary)',
            }}
          >
            <Plus size={11} /> Tag
          </button>
        </div>

        {showTagInput && (
          <div className="flex gap-2">
            <input
              type="text"
              value={newTagText}
              onChange={(e) => setNewTagText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTag();
                }
              }}
              placeholder="Nama tag baru (mis. mudik)"
              className="flex-1 text-xs px-3 py-2 rounded-xl border outline-none"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            />
            <button
              type="button"
              onClick={handleAddTag}
              className="text-xs font-bold px-3 rounded-xl cursor-pointer"
              style={{ backgroundColor: 'var(--accent-primary)', color: '#FFFFFF' }}
            >
              Tambah
            </button>
          </div>
        )}
      </div>

      {/* Note & Date */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Catatan singkat (opsional)"
          className="sm:col-span-2 text-xs px-3.5 py-3 rounded-xl border outline-none"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
          }}
        />
        <input
          type="date"
          aria-label="Tanggal transaksi"
          value={txDate}
          min={periodStartDate}
          max={periodEndDate}
          onChange={(e) => setTxDate(e.target.value)}
          className="text-xs px-3 py-2.5 rounded-xl border outline-none"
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
}) => {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Catat Cepat"
      footer={
        <button type="submit" form="quick-add-form" className="sb-btn sb-btn-primary w-full">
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
        />
      )}
    </BottomSheet>
  );
};
