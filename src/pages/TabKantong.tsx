import React, { useState } from 'react';

import { AppIcon } from '../components/AppIcons';
import { CategoryCard } from '../components/CategoryCard';
import { CategoryFormModal, type EditableCategoryData } from '../components/CategoryFormModal';
import { CopyMonthModal } from '../components/CopyMonthModal';
import { HeroSummaryCard } from '../components/HeroSummaryCard';
import { MonthNavigatorHeader } from '../components/MonthNavigatorHeader';
import { PocketDetailModal } from '../components/PocketDetailModal';
import { useMonthSwipe } from '../hooks/useMonthSwipe';
import { budgetService } from '../services/budgetService';
import type { BudgetPeriod, CategoryDashboardItem, NavStyle, PeriodDashboard } from '../types/budget';
import { getPeriodBounds } from '../utils/format';

interface TabKantongProps {
  dashboard: PeriodDashboard;
  periods: BudgetPeriod[];
  navStyle: NavStyle;
  heroExpanded: boolean;
  hideBalances: boolean;
  monthSlideDir: 'left' | 'right' | null;
  onToggleHeroExpand: () => void;
  onToggleHideBalances: () => void;
  onSwitchPeriod: (periodId: string, dir?: 'left' | 'right') => void;
  onJumpToPocketTransactions: (categoryId: string) => void;
  onRefresh: (toastText?: string) => Promise<void>;
}

export const TabKantong: React.FC<TabKantongProps> = ({
  dashboard,
  periods,
  navStyle,
  heroExpanded,
  hideBalances,
  monthSlideDir,
  onToggleHeroExpand,
  onToggleHideBalances,
  onSwitchPeriod,
  onJumpToPocketTransactions,
  onRefresh,
}) => {
  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [detailTarget, setDetailTarget] = useState<CategoryDashboardItem | null>(null);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<EditableCategoryData | null>(null);

  const bounds = getPeriodBounds(dashboard.period.period_key);
  const { swipeHandlers } = useMonthSwipe({
    periods,
    activePeriodId: dashboard.period.id,
    onSwitchPeriod,
  });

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
      linked_tx_count: cat.linked_tx_count,
    });
    setCategoryModalOpen(true);
  };

  const handleDeleteCategory = async (cat: CategoryDashboardItem) => {
    await budgetService.deleteCategory(cat.id, dashboard.period.id);
    await onRefresh(`Kantong "${cat.name}" dihapus`);
  };

  const slideClass =
    monthSlideDir === 'left' ? 'animate-month-left' : monthSlideDir === 'right' ? 'animate-month-right' : '';

  return (
    <div {...swipeHandlers} className="flex-1 flex flex-col min-h-0 overflow-hidden touch-pan-y">
      {/* PINNED TOP HEADER: Month Switcher + Hero Card (SS 03) */}
      <header className="sb-pinned-header">
        <div className="sb-container space-y-3">
          <MonthNavigatorHeader
            periods={periods}
            activePeriod={dashboard.period}
            onSelectPeriod={(id, dir) => onSwitchPeriod(id, dir)}
            onOpenCopyMonth={() => setCopyModalOpen(true)}
          />
          <HeroSummaryCard
            dashboard={dashboard}
            expanded={heroExpanded}
            hideBalances={hideBalances}
            onToggleExpand={onToggleHeroExpand}
            onToggleHideBalances={onToggleHideBalances}
          />
        </div>
      </header>

      {/* INDEPENDENTLY SCROLLABLE POCKET LIST */}
      <main className={`sb-scroll-area sb-scroll-area-with-pinned ${navStyle === 'side' ? 'sb-scroll-area-side' : ''}`}>
        <div key={dashboard.period.id} className={`sb-container space-y-3 ${slideClass}`}>
          {/* Section Header — Strictly without + Tambah button per v3.1 Parity Spec */}
          <div className="flex items-center justify-between pt-1">
            <h2
              className="text-[11px] font-extrabold tracking-wider uppercase"
              style={{ color: 'var(--ink-secondary)' }}
            >
              KANTONG ANGGARAN ({dashboard.categories.length})
            </h2>
          </div>

          {dashboard.categories.length === 0 ? (
            <div className="sb-card p-6 text-center space-y-3">
              <div
                className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center animate-sb-float"
                style={{ backgroundColor: 'var(--status-savings-soft)', color: 'var(--status-savings)' }}
              >
                <AppIcon name="pouch" size={24} />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold">Belum Ada Kantong Anggaran</h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                  Buat kantong pertamamu sesuai kebutuhan, atau pilih template di Pengaturan → Formula Anggaran.
                </p>
              </div>
              <button type="button" onClick={openAddCategory} className="sb-btn sb-btn-primary w-full rounded-2xl">
                + Buat Kantong Pertama
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {dashboard.categories.map((cat, idx) => (
                <CategoryCard
                  key={cat.id}
                  category={cat}
                  index={idx}
                  animateStagger={!monthSlideDir}
                  onOpenDetail={setDetailTarget}
                />
              ))}
            </div>
          )}
        </div>
      </main>

      {/* SS 07: Detail Kantong */}
      <PocketDetailModal
        open={Boolean(detailTarget)}
        category={detailTarget}
        monthLabel={bounds.displayLabel}
        onClose={() => setDetailTarget(null)}
        onEdit={openEditCategory}
        onManageTransactions={onJumpToPocketTransactions}
        onDelete={handleDeleteCategory}
      />

      {/* SS 08 / SS 21: Ubah / Tambah Kantong */}
      <CategoryFormModal
        open={categoryModalOpen}
        periodId={dashboard.period.id}
        initialCategory={editingCategory}
        maxAllocatable={
          dashboard.total_income > 0
            ? editingCategory
              ? dashboard.unallocated_amount + editingCategory.allocated_amount
              : dashboard.unallocated_amount
            : undefined
        }
        onClose={() => setCategoryModalOpen(false)}
        onSaved={(msg) => onRefresh(msg)}
      />

      {/* Salin ke Bulan Baru */}
      <CopyMonthModal
        open={copyModalOpen}
        currentPeriod={dashboard.period}
        activeCategoryCount={dashboard.categories.length}
        onClose={() => setCopyModalOpen(false)}
        onCopied={(nextPeriod) => {
          onSwitchPeriod(nextPeriod.id, 'left');
          const nb = getPeriodBounds(nextPeriod.period_key);
          onRefresh(`Kantong berhasil disalin ke ${nb.displayLabel}`);
        }}
      />
    </div>
  );
};
