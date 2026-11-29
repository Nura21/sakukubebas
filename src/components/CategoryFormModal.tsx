import React, { useState } from 'react';

import { budgetService } from '../services/budgetService';
import type { BucketNatureCode } from '../types/budget';
import { formatNumberInput, parseRupiahInput } from '../utils/format';
import { CATEGORY_COLORS, CATEGORY_ICON_KEYS } from '../utils/iconCatalog';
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
}

interface CategoryFormModalProps {
  open: boolean;
  periodId: string;
  initialCategory?: EditableCategoryData | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}

const CategoryFormContent: React.FC<{
  periodId: string;
  initialCategory?: EditableCategoryData | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}> = ({ periodId, initialCategory, onClose, onSaved }) => {
  const [name, setName] = useState(initialCategory?.name ?? '');
  const [allocatedAmount, setAllocatedAmount] = useState(initialCategory?.allocated_amount ?? 0);
  const [natureCode, setNatureCode] = useState<BucketNatureCode | ''>(initialCategory?.bucket_nature_code ?? '');
  const [colorHex, setColorHex] = useState<string>(initialCategory?.color_hex || CATEGORY_COLORS[1].hex);
  const [icon, setIcon] = useState<string>(initialCategory?.icon || 'wallet');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Nama kategori wajib diisi');
      return;
    }

    setSaving(true);
    try {
      await budgetService.upsertCategory({
        id: initialCategory?.id,
        periodId,
        name: name.trim(),
        allocatedAmount,
        bucketNatureCode: natureCode || null,
        colorHex,
        icon,
      });
      onSaved(initialCategory ? `Kategori "${name.trim()}" diperbarui` : `Kategori "${name.trim()}" ditambahkan`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kategori');
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!initialCategory) return;
    setSaving(true);
    try {
      await budgetService.toggleArchive(initialCategory.id, true, periodId);
      onSaved(`Kategori "${initialCategory.name}" diarsipkan (riwayat tetap aman)`);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="cat-name" className="block text-xs font-bold">
          Nama Kategori*
        </label>
        <input
          id="cat-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Mis. Service Motor / Hobi"
          className="w-full text-sm font-semibold px-3.5 py-3 rounded-xl border outline-none"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
          }}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="cat-budget" className="block text-xs font-bold">
          Jatah Bulanan (Rp)*
        </label>
        <input
          id="cat-budget"
          type="text"
          inputMode="numeric"
          value={formatNumberInput(allocatedAmount)}
          onChange={(e) => setAllocatedAmount(parseRupiahInput(e.target.value))}
          placeholder="500.000"
          className="currency-num w-full text-sm font-bold px-3.5 py-3 rounded-xl border outline-none"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
          }}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="cat-nature" className="block text-xs font-bold">
          Sifat Pos (Opsional)
        </label>
        <select
          id="cat-nature"
          value={natureCode}
          onChange={(e) => setNatureCode(e.target.value as BucketNatureCode | '')}
          className="w-full text-xs font-semibold px-3.5 py-3 rounded-xl border outline-none"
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

      {/* 8 Colors */}
      <div className="space-y-2">
        <span className="block text-xs font-bold">Pilih Warna (8 Pilihan)</span>
        <div className="flex flex-wrap gap-2.5">
          {CATEGORY_COLORS.map((c) => {
            const active = colorHex.toLowerCase() === c.hex.toLowerCase();
            return (
              <button
                key={c.hex}
                type="button"
                aria-label={`Warna ${c.label}`}
                onClick={() => setColorHex(c.hex)}
                className="w-8 h-8 rounded-full cursor-pointer transition-transform"
                style={{
                  backgroundColor: c.hex,
                  transform: active ? 'scale(1.15)' : 'scale(1)',
                  boxShadow: active ? `0 0 0 2px var(--bg-surface), 0 0 0 4px ${c.hex}` : 'none',
                }}
              />
            );
          })}
        </div>
      </div>

      {/* 12 Icons */}
      <div className="space-y-2">
        <span className="block text-xs font-bold">Pilih Ikon (12 Pilihan)</span>
        <div className="grid grid-cols-6 gap-2">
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
                  backgroundColor: active ? colorHex : 'var(--bg-canvas)',
                  borderColor: active ? colorHex : 'var(--border-subtle)',
                  color: active ? '#FFFFFF' : 'var(--ink-secondary)',
                }}
              >
                <AppIcon name={key} size={18} color={active ? '#FFFFFF' : undefined} />
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <p className="text-xs font-semibold" style={{ color: 'var(--status-over)' }}>
          {error}
        </p>
      )}

      <div className="flex items-center gap-2.5 pt-1">
        {initialCategory && (
          <button
            type="button"
            disabled={saving}
            onClick={handleArchive}
            className="sb-btn px-4 shrink-0"
            style={{
              backgroundColor: 'var(--status-over-soft)',
              color: 'var(--status-over)',
            }}
          >
            Arsipkan
          </button>
        )}
        <button type="submit" disabled={saving} className="sb-btn sb-btn-primary flex-1 disabled:opacity-50">
          {saving ? 'Menyimpan...' : initialCategory ? 'Simpan Perubahan' : 'Simpan Kategori'}
        </button>
      </div>
    </form>
  );
};

export const CategoryFormModal: React.FC<CategoryFormModalProps> = ({
  open,
  periodId,
  initialCategory,
  onClose,
  onSaved,
}) => {
  return (
    <BottomSheet open={open} onClose={onClose} title={initialCategory ? 'Edit Kategori' : 'Kategori Custom Baru'}>
      {open && (
        <CategoryFormContent
          key={initialCategory?.id ?? 'new'}
          periodId={periodId}
          initialCategory={initialCategory}
          onClose={onClose}
          onSaved={onSaved}
        />
      )}
    </BottomSheet>
  );
};
