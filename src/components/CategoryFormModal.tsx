import { Lock, Plus } from 'lucide-react';
import React, { useState } from 'react';

import { budgetService } from '../services/budgetService';
import type { BucketNatureCode } from '../types/budget';
import { formatNumberInput, formatRupiah, parseRupiahInput } from '../utils/format';
import { CATEGORY_COLORS, CATEGORY_ICON_KEYS, EXTRA_CUSTOM_ICONS } from '../utils/iconCatalog';
import { BUCKET_NATURE_OPTIONS } from '../utils/natureStyles';

import { AppIcon } from './AppIcons';
import { BottomSheet } from './BottomSheet';

export interface EditableCategoryData {
  id: string;
  name: string;
  allocated_amount: number;
  bucket_nature_code: BucketNatureCode | null;
  color_hex: string;
  icon: string;
  linked_tx_count?: number;
}

interface CategoryFormModalProps {
  open: boolean;
  periodId: string;
  initialCategory?: EditableCategoryData | null;
  maxAllocatable?: number;
  onClose: () => void;
  onSaved: (message: string) => void;
}

const CUSTOM_EMOJIS = ['🎯', '🏠', '🚗', '🍜', '☕', '💊', '✈️', '📚', '🎮', '🎁', '🐾', '💡'];

const CategoryFormContent: React.FC<{
  periodId: string;
  initialCategory?: EditableCategoryData | null;
  maxAllocatable?: number;
  onClose: () => void;
  onSaved: (message: string) => void;
}> = ({ periodId, initialCategory, maxAllocatable, onClose, onSaved }) => {
  const [name, setName] = useState(initialCategory?.name ?? '');
  const [allocatedAmount, setAllocatedAmount] = useState(initialCategory?.allocated_amount ?? 0);
  const [natureCode, setNatureCode] = useState<BucketNatureCode | ''>(initialCategory?.bucket_nature_code ?? '');
  const [colorHex, setColorHex] = useState<string>(initialCategory?.color_hex || CATEGORY_COLORS[0].hex);
  const [icon, setIcon] = useState<string>(initialCategory?.icon || 'piggy');
  const [showCustomIconPicker, setShowCustomIconPicker] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const linkedTxCount = initialCategory?.linked_tx_count ?? 0;
  const isAllocationLocked = Boolean(initialCategory) && linkedTxCount > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Nama kantong wajib diisi');
      return;
    }
    if (!isAllocationLocked && maxAllocatable !== undefined && allocatedAmount > maxAllocatable) {
      setError(`Alokasi melebihi sisa pemasukan tersedia (${formatRupiah(Math.max(0, maxAllocatable))})`);
      return;
    }

    setSaving(true);
    try {
      await budgetService.upsertCategory({
        id: initialCategory?.id,
        periodId,
        name: name.trim(),
        allocatedAmount: isAllocationLocked ? (initialCategory?.allocated_amount ?? allocatedAmount) : allocatedAmount,
        bucketNatureCode: natureCode || null,
        colorHex,
        icon,
      });
      onSaved(initialCategory ? `Kantong "${name.trim()}" diperbarui` : `Kantong "${name.trim()}" ditambahkan`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kantong');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="cat-name" className="block text-[11.5px] font-bold" style={{ color: 'var(--ink-secondary)' }}>
          Nama Kantong *
        </label>
        <input
          id="cat-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Mis. Service Motor, Kopi, Bantu Orang Tua"
          className="w-full text-[13.5px] font-bold px-3.5 py-3 rounded-2xl border outline-none"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--ink-primary)',
          }}
        />
      </div>

      {/* Dialokasikan (Rp) — Locked when linkedTxCount > 0 (SS 08) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="cat-budget"
            className="block text-[11.5px] font-bold"
            style={{ color: 'var(--ink-secondary)' }}
          >
            Dialokasikan (Rp) *
          </label>
          {isAllocationLocked && (
            <span
              className="inline-flex items-center gap-1 text-[10.5px] font-bold"
              style={{ color: 'var(--status-warning)' }}
            >
              <Lock size={11} /> Terkunci
            </span>
          )}
        </div>
        <input
          id="cat-budget"
          type="text"
          inputMode="numeric"
          disabled={isAllocationLocked}
          value={formatNumberInput(allocatedAmount)}
          onChange={(e) => setAllocatedAmount(parseRupiahInput(e.target.value))}
          placeholder="0"
          className="currency-num w-full text-[13.5px] font-bold px-3.5 py-3 rounded-2xl border outline-none disabled:opacity-65 disabled:cursor-not-allowed"
          style={{
            backgroundColor: isAllocationLocked ? 'var(--bg-surface-muted)' : 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--ink-primary)',
          }}
        />
        {isAllocationLocked ? (
          <p className="text-[11px] leading-snug font-medium" style={{ color: 'var(--status-warning)' }}>
            Hapus dulu {linkedTxCount} transaksi di menu Transaksi agar saldo kembali sebelum mengubah alokasi.
          </p>
        ) : (
          maxAllocatable !== undefined && (
            <p className="text-[11px] leading-snug font-medium" style={{ color: 'var(--ink-secondary)' }}>
              Maksimal sesuai sisa pemasukan tersedia:{' '}
              <strong className="currency-num">{formatRupiah(Math.max(0, maxAllocatable))}</strong>
            </p>
          )
        )}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="cat-nature" className="block text-[11.5px] font-bold" style={{ color: 'var(--ink-secondary)' }}>
          Kelompok Anggaran (Opsional)
        </label>
        <select
          id="cat-nature"
          value={natureCode}
          onChange={(e) => setNatureCode(e.target.value as BucketNatureCode | '')}
          className="w-full text-[13px] font-bold px-3.5 py-3 rounded-2xl border outline-none"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--ink-primary)',
          }}
        >
          {BUCKET_NATURE_OPTIONS.map((opt) => (
            <option key={opt.value || 'none'} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Warna & Ikon */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11.5px] font-bold" style={{ color: 'var(--ink-secondary)' }}>
            Warna &amp; Ikon
          </span>
          <span
            className="w-8 h-8 rounded-xl inline-flex items-center justify-center"
            style={{ backgroundColor: `${colorHex}1A`, color: colorHex }}
          >
            <AppIcon name={icon} size={16} color={colorHex} />
          </span>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {CATEGORY_COLORS.map((c) => {
            const active = colorHex.toLowerCase() === c.hex.toLowerCase();
            return (
              <button
                key={c.hex}
                type="button"
                aria-label={`Warna ${c.label}`}
                onClick={() => setColorHex(c.hex)}
                className="w-7 h-7 rounded-full cursor-pointer transition-transform"
                style={{
                  backgroundColor: c.hex,
                  transform: active ? 'scale(1.16)' : 'scale(1)',
                  boxShadow: active ? `0 0 0 2px var(--bg-surface), 0 0 0 4px ${c.hex}` : 'none',
                }}
              />
            );
          })}
        </div>

        <div className="grid grid-cols-6 gap-2 pt-1">
          {CATEGORY_ICON_KEYS.map((key) => {
            const active = icon === key;
            return (
              <button
                key={key}
                type="button"
                aria-label={`Ikon ${key}`}
                onClick={() => setIcon(key)}
                className="h-10 rounded-xl flex items-center justify-center border cursor-pointer transition-all"
                style={{
                  backgroundColor: active ? `${colorHex}18` : 'var(--bg-canvas)',
                  borderColor: active ? colorHex : 'var(--border-subtle)',
                  color: active ? colorHex : 'var(--ink-secondary)',
                }}
              >
                <AppIcon name={key} size={17} color={active ? colorHex : undefined} />
              </button>
            );
          })}
        </div>

        {showCustomIconPicker && (
          <div
            className="rounded-2xl p-3 border space-y-2.5 animate-fade-slide"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="text-[11px] font-bold" style={{ color: 'var(--ink-secondary)' }}>
              Ikon Tambahan &amp; Emoji Kustom
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {EXTRA_CUSTOM_ICONS.map((key) => {
                const active = icon === key;
                return (
                  <button
                    key={key}
                    type="button"
                    aria-label={`Ikon kustom ${key}`}
                    onClick={() => setIcon(key)}
                    className="h-9 rounded-xl flex items-center justify-center border cursor-pointer"
                    style={{
                      backgroundColor: active ? `${colorHex}18` : 'var(--bg-surface)',
                      borderColor: active ? colorHex : 'var(--border-subtle)',
                      color: active ? colorHex : 'var(--ink-secondary)',
                    }}
                  >
                    <AppIcon name={key} size={16} color={active ? colorHex : undefined} />
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-6 gap-1.5 pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              {CUSTOM_EMOJIS.map((em) => {
                const val = `emoji:${em}`;
                const active = icon === val;
                return (
                  <button
                    key={em}
                    type="button"
                    aria-label={`Emoji ${em}`}
                    onClick={() => setIcon(val)}
                    className="h-9 rounded-xl flex items-center justify-center border cursor-pointer text-base"
                    style={{
                      backgroundColor: active ? `${colorHex}18` : 'var(--bg-surface)',
                      borderColor: active ? colorHex : 'var(--border-subtle)',
                    }}
                  >
                    {em}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {error && (
        <p className="text-xs font-semibold" style={{ color: 'var(--status-over)' }}>
          {error}
        </p>
      )}

      {/* Bottom Action Bar (SS 08: No delete button; left [+] custom icon button + wide Simpan CTA) */}
      <div className="flex items-center gap-2.5 pt-1">
        <button
          type="button"
          aria-label="Pilih Ikon Kustom"
          title="Ikon & Emoji Kustom"
          onClick={() => setShowCustomIconPicker((v) => !v)}
          className="w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 cursor-pointer sb-card-press"
          style={{
            backgroundColor: showCustomIconPicker ? 'var(--accent-soft)' : 'var(--bg-canvas)',
            borderColor: showCustomIconPicker ? 'var(--accent-primary)' : 'var(--border-subtle)',
            color: showCustomIconPicker ? 'var(--accent-primary)' : 'var(--ink-primary)',
          }}
        >
          <Plus size={18} />
        </button>
        <button
          type="submit"
          disabled={saving}
          className="sb-btn sb-btn-primary flex-1 h-12 rounded-2xl disabled:opacity-50"
        >
          {saving ? 'Menyimpan...' : initialCategory ? 'Simpan' : 'Buat Kantong'}
        </button>
      </div>
    </form>
  );
};

export const CategoryFormModal: React.FC<CategoryFormModalProps> = ({
  open,
  periodId,
  initialCategory,
  maxAllocatable,
  onClose,
  onSaved,
}) => {
  return (
    <BottomSheet open={open} onClose={onClose} title={initialCategory ? 'Ubah Kantong' : 'Tambah Kantong'}>
      {open && (
        <CategoryFormContent
          key={initialCategory?.id ?? 'new'}
          periodId={periodId}
          initialCategory={initialCategory}
          maxAllocatable={maxAllocatable}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </BottomSheet>
  );
};
