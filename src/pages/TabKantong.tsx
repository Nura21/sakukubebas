import { ChevronDown, X } from 'lucide-react';
import React, { useState } from 'react';

import { AppIcon } from '../components/AppIcons';
import { CategoryCard } from '../components/CategoryCard';
import { CategoryFormModal, type EditableCategoryData } from '../components/CategoryFormModal';
import { CopyMonthModal } from '../components/CopyMonthModal';
import { HeroSummaryCard } from '../components/HeroSummaryCard';
import { ReallocateModal } from '../components/ReallocateModal';
import { budgetService } from '../services/budgetService';
import type { BudgetPeriod, CategoryDashboardItem, PeriodDashboard } from '../types/budget';
import { getPeriodBounds } from '../utils/format';

interface TabKantongProps {
  dashboard: PeriodDashboard;
  periods: BudgetPeriod[];
  showReallocateTip: boolean;
  onDismissReallocateTip: () => void;
  onSwitchPeriod: (periodId: string) => void;
  onRefresh: (toastText?: string) => Promise<void>;
}

export const TabKantong: React.FC<TabKantongProps> = ({
  dashboard,
  periods,
  showReallocateTip,
  onDismissReallocateTip,
  onSwitchPeriod,
  onRefresh,
}) => {
  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<EditableCategoryData | null>(null);
  const [reallocateTarget, setReallocateTarget] = useState<CategoryDashboardItem | null>(null);
  const [periodDropdownOpen, setPeriodDropdownOpen] = useState(false);

  const bounds = getPeriodBounds(dashboard.period.period_key);

  const openAddCategory = () => {
    setEditingCategory(null);
    setCategoryModalOpen(true);
  };

  const openEditCategory = (cat: CategoryDashboardItem) => {
    setEditingCategory({
      id: cat.id,
      name: cat.name,
      allocated_amount: cat.allocated_amount,
      bucket_nature_code: cat.bucket_nature_code,
      color_hex: cat.color_hex,
      icon: cat.icon,
    });
    setCategoryModalOpen(true);
  };

  const handleDismissTip = async () => {
    await budgetService.setSetting('has_seen_reallocate_tip', '1');
    onDismissReallocateTip();
  };

  return (
    <div className="sb-container space-y-4 animate-fade-slide">
      {/* Header & Period Switcher */}
      <div className="flex items-center justify-between gap-3">
        <div className="relative">
          <div className="text-[11px] font-bold tracking-wider uppercase" style={{ color: 'var(--ink-secondary)' }}>
            {bounds.rangeLabel}
          </div>
          {periods.length > 1 ? (
            <button
              type="button"
              onClick={() => setPeriodDropdownOpen((v) => !v)}
              className="inline-flex items-center gap-1 font-extrabold tracking-tight cursor-pointer"
              style={{ fontSize: 'var(--text-title)', color: 'var(--ink-primary)' }}
            >
              {bounds.displayLabel}
              <ChevronDown size={16} />
            </button>
          ) : (
            <h1
              className="font-extrabold tracking-tight"
              style={{ fontSize: 'var(--text-title)', color: 'var(--ink-primary)' }}
            >
              {bounds.displayLabel}
            </h1>
          )}

          {periodDropdownOpen && periods.length > 1 && (
            <div
              className="absolute left-0 mt-1.5 z-30 min-w-[180px] rounded-xl border shadow-lg p-1"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {periods.map((p) => {
                const pb = getPeriodBounds(p.period_key);
                const active = p.id === dashboard.period.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPeriodDropdownOpen(false);
                      onSwitchPeriod(p.id);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                      color: active ? 'var(--accent-primary)' : 'var(--ink-primary)',
                    }}
                  >
                    {pb.displayLabel}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setCopyModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer shrink-0 sb-card-press"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--ink-primary)',
          }}
        >
          <AppIcon name="cal-plus" size={14} />
          Bulan Baru
        </button>
      </div>

      <HeroSummaryCard dashboard={dashboard} />

      {/* Reallocate Tip Banner */}
      {(dashboard.has_over_budget || showReallocateTip) && dashboard.categories.length > 0 && (
        <div
          className="rounded-2xl p-3.5 border flex items-start gap-2.5"
          style={{
            backgroundColor: 'var(--status-warning-soft)',
            borderColor: 'rgba(217, 119, 6, 0.35)',
          }}
        >
          <div className="mt-0.5 shrink-0" style={{ color: 'var(--status-warning)' }}>
            <AppIcon name="lightbulb" size={16} />
          </div>
          <p className="text-xs leading-relaxed flex-1" style={{ color: 'var(--ink-primary)' }}>
            <strong style={{ color: 'var(--status-warning)' }}>Ada kantong yang meleset?</strong> Santai aja! Ketuk
            &ldquo;Tutup Selisih&rdquo; di kartu bawah biar kantong lain bantu patungan 🤝
          </p>
          {!dashboard.has_over_budget && (
            <button
              type="button"
              aria-label="Tutup tips"
              onClick={handleDismissTip}
              className="p-1 rounded-lg cursor-pointer opacity-70 hover:opacity-100"
            >
              <X size={14} />
            </button>
          )}
        </div>
      )}

      {/* Section Header */}
      <div className="flex items-center justify-between pt-1">
        <h2 className="text-[11px] font-extrabold tracking-wider uppercase" style={{ color: 'var(--ink-secondary)' }}>
          KANTONG ANGGARAN ({dashboard.categories.length})
        </h2>
        <button
          type="button"
          onClick={openAddCategory}
          className="text-xs font-bold cursor-pointer hover:opacity-80"
          style={{ color: 'var(--accent-primary)' }}
        >
          + Tambah
        </button>
      </div>

      {/* Empty State or Category Cards */}
      {dashboard.categories.length === 0 ? (
        <div className="sb-card p-6 text-center space-y-3">
          <div
            className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center animate-sb-float"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
          >
            <AppIcon name="wallet" size={24} />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-extrabold">Guided Empty State (Paket Custom)</h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              Belum ada kantong anggaran. Buat kategori pertamamu sesuai kebutuhan, atau pilih Starter Pack di
              Pengaturan.
            </p>
          </div>
          <button type="button" onClick={openAddCategory} className="sb-btn sb-btn-primary w-full">
            + Buat Kategori Pertama
          </button>
        </div>
      ) : (
        <div className="sb-card-grid">
          {dashboard.categories.map((cat) => (
            <CategoryCard key={cat.id} category={cat} onEdit={openEditCategory} onReallocate={setReallocateTarget} />
          ))}
        </div>
      )}

      <CategoryFormModal
        open={categoryModalOpen}
        periodId={dashboard.period.id}
        initialCategory={editingCategory}
        onClose={() => setCategoryModalOpen(false)}
        onSaved={(msg) => onRefresh(msg)}
      />

      <ReallocateModal
        open={Boolean(reallocateTarget)}
        periodId={dashboard.period.id}
        targetCategory={reallocateTarget}
        categories={dashboard.categories}
        onClose={() => setReallocateTarget(null)}
        onSuccess={(msg) => onRefresh(msg)}
      />

      <CopyMonthModal
        open={copyModalOpen}
        currentPeriod={dashboard.period}
        activeCategoryCount={dashboard.categories.length}
        onClose={() => setCopyModalOpen(false)}
        onCopied={(nextPeriod) => {
          onSwitchPeriod(nextPeriod.id);
          const nb = getPeriodBounds(nextPeriod.period_key);
          onRefresh(`Kantong berhasil disalin ke ${nb.displayLabel}`);
        }}
      />
    </div>
  );
};
