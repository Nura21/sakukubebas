import { Archive, ArchiveRestore, Plus } from 'lucide-react';
import React from 'react';

import type { CategoryWithBudget } from '../types/budget';
import { formatRupiah } from '../utils/format';

import { AppIcon } from './AppIcons';
import { BottomSheet } from './BottomSheet';
import type { EditableCategoryData } from './CategoryFormModal';

interface ManageCategoriesModalProps {
  open: boolean;
  activeCategories: CategoryWithBudget[];
  archivedCategories: CategoryWithBudget[];
  onClose: () => void;
  onAddNew: () => void;
  onEdit: (cat: EditableCategoryData) => void;
  onToggleArchive: (cat: CategoryWithBudget) => void;
}

export const ManageCategoriesModal: React.FC<ManageCategoriesModalProps> = ({
  open,
  activeCategories,
  archivedCategories,
  onClose,
  onAddNew,
  onEdit,
  onToggleArchive,
}) => {
  return (
    <BottomSheet open={open} onClose={onClose} title="Kelola Kategori & Arsip">
      <div className="space-y-4">
        <button type="button" onClick={onAddNew} className="sb-btn sb-btn-primary w-full">
          <Plus size={16} /> Tambah Kategori Custom
        </button>

        <div className="space-y-2">
          <h3 className="text-[11px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--ink-secondary)' }}>
            Kategori Aktif ({activeCategories.length})
          </h3>
          {activeCategories.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
              Belum ada kategori aktif.
            </p>
          ) : (
            activeCategories.map((cat) => (
              <div
                key={cat.id}
                className="rounded-xl p-3 border flex items-center justify-between gap-2"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <button
                  type="button"
                  onClick={() =>
                    onEdit({
                      id: cat.id,
                      name: cat.name,
                      allocated_amount: cat.allocated_amount,
                      bucket_nature_code: cat.bucket_nature_code,
                      color_hex: cat.color_hex,
                      icon: cat.icon,
                    })
                  }
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <span
                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: cat.color_hex }}
                  >
                    <AppIcon name={cat.icon} size={15} color="#FFFFFF" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{cat.name}</div>
                    <div className="currency-num text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                      Jatah {formatRupiah(cat.allocated_amount)}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleArchive(cat)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-lg cursor-pointer shrink-0"
                  style={{
                    backgroundColor: 'var(--status-over-soft)',
                    color: 'var(--status-over)',
                  }}
                >
                  <Archive size={12} /> Arsipkan
                </button>
              </div>
            ))
          )}
        </div>

        <div className="space-y-2">
          <h3 className="text-[11px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--ink-secondary)' }}>
            Arsip ({archivedCategories.length})
          </h3>
          {archivedCategories.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
              Belum ada kategori yang diarsipkan.
            </p>
          ) : (
            archivedCategories.map((cat) => (
              <div
                key={cat.id}
                className="rounded-xl p-3 border flex items-center justify-between gap-2 opacity-80"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span
                    className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: cat.color_hex }}
                  >
                    <AppIcon name={cat.icon} size={15} color="#FFFFFF" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{cat.name}</div>
                    <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                      Diarsipkan — histori aman
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleArchive(cat)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-lg cursor-pointer shrink-0"
                  style={{
                    backgroundColor: 'var(--status-savings-soft)',
                    color: 'var(--status-savings)',
                  }}
                >
                  <ArchiveRestore size={12} /> Pulihkan
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </BottomSheet>
  );
};
