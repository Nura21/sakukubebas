import { Pencil, Plus, Trash2 } from 'lucide-react';
import React from 'react';

import type { CategoryWithBudget } from '../types/budget';
import { formatRupiah } from '../utils/format';

import { AppIcon } from './AppIcons';
import { BottomSheet } from './BottomSheet';
import type { EditableCategoryData } from './CategoryFormModal';

interface ManageCategoriesModalProps {
  open: boolean;
  activeCategories: CategoryWithBudget[];
  onClose: () => void;
  onAddNew: () => void;
  onEdit: (cat: EditableCategoryData) => void;
  onDelete: (cat: CategoryWithBudget) => void;
}

export const ManageCategoriesModal: React.FC<ManageCategoriesModalProps> = ({
  open,
  activeCategories,
  onClose,
  onAddNew,
  onEdit,
  onDelete,
}) => {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Kantong"
      footer={
        <button type="button" onClick={onAddNew} className="sb-btn sb-btn-primary w-full h-12 rounded-2xl">
          <Plus size={16} /> Tambah Kantong Baru
        </button>
      }
    >
      <div className="space-y-2.5 pb-1">
        {activeCategories.length === 0 ? (
          <p className="text-xs text-center py-6" style={{ color: 'var(--ink-secondary)' }}>
            Belum ada kantong aktif di bulan ini.
          </p>
        ) : (
          activeCategories.map((cat) => {
            const isLocked = cat.linked_tx_count > 0;
            return (
              <div
                key={cat.id}
                className="rounded-2xl p-3 border flex items-center justify-between gap-2.5"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${cat.color_hex}18`, color: cat.color_hex }}
                  >
                    <AppIcon name={cat.icon} size={17} color={cat.color_hex} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold truncate" style={{ color: 'var(--ink-primary)' }}>
                      {cat.name}
                    </div>
                    <div className="currency-num text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
                      Dialokasikan {formatRupiah(cat.allocated_amount)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-label={`Ubah ${cat.name}`}
                    onClick={() =>
                      onEdit({
                        id: cat.id,
                        name: cat.name,
                        allocated_amount: cat.allocated_amount,
                        bucket_nature_code: cat.bucket_nature_code,
                        color_hex: cat.color_hex,
                        icon: cat.icon,
                        linked_tx_count: cat.linked_tx_count,
                      })
                    }
                    className="w-8 h-8 rounded-xl inline-flex items-center justify-center cursor-pointer transition-opacity hover:opacity-80"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Hapus ${cat.name}`}
                    title={isLocked ? `Terkunci (${cat.linked_tx_count} transaksi aktif)` : `Hapus ${cat.name}`}
                    onClick={() => onDelete(cat)}
                    className="w-8 h-8 rounded-xl inline-flex items-center justify-center cursor-pointer transition-opacity"
                    style={{
                      backgroundColor: isLocked ? 'var(--bg-surface-muted)' : 'var(--status-over-soft)',
                      color: isLocked ? 'var(--ink-secondary)' : 'var(--status-over)',
                      opacity: isLocked ? 0.45 : 1,
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </BottomSheet>
  );
};
