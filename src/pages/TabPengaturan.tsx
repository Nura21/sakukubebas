import {
  ArrowLeft,
  BarChart3,
  ChevronRight,
  Compass,
  Download,
  ExternalLink,
  FileSpreadsheet,
  LayoutGrid,
  Lock,
  Moon,
  RotateCcw,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { AppIcon } from '../components/AppIcons';
import { BottomSheet } from '../components/BottomSheet';
import { CategoryFormModal, type EditableCategoryData } from '../components/CategoryFormModal';
import { DeleteDataModal } from '../components/DeleteDataModal';
import { ManageCategoriesModal } from '../components/ManageCategoriesModal';
import { NavStyleSheet } from '../components/NavStyleSheet';
import { budgetService } from '../services/budgetService';
import type { BudgetPeriod, CategoryWithBudget, ExportFormat, NavStyle, PeriodDeletionSummary } from '../types/budget';
import { formatNumberInput, formatRupiah, parseRupiahInput } from '../utils/format';

import { Onboarding } from './Onboarding';
import { TabEksporImpor } from './TabEksporImpor';
import { TabLaporan } from './TabLaporan';

export type PengaturanSubView = 'root' | 'aplikasi-data' | 'laporan' | 'ekspor-impor' | 'formula';

interface TabPengaturanProps {
  period: BudgetPeriod;
  periods: BudgetPeriod[];
  themeMode: 'light' | 'dark';
  navStyle: NavStyle;
  subView: PengaturanSubView;
  refreshTick: number;
  onSubViewChange: (view: PengaturanSubView) => void;
  onToggleTheme: () => Promise<void>;
  onChangeNavStyle: (style: NavStyle) => Promise<void>;
  onReplayTour: () => void;
  onSwitchPeriod: (periodId: string, dir?: 'left' | 'right') => void;
  onExportReport: (format: ExportFormat) => Promise<void>;
  onRefresh: (toastText?: string) => Promise<void>;
  onToast: (message: string) => void;
}

const NAV_STYLE_LABELS: Record<NavStyle, string> = {
  classic: 'Klasik (Standar)',
  floating: 'Floating Glass',
  side: 'Side Edge',
};

export const TabPengaturan: React.FC<TabPengaturanProps> = ({
  period,
  periods,
  themeMode,
  navStyle,
  subView,
  refreshTick,
  onSubViewChange,
  onToggleTheme,
  onChangeNavStyle,
  onReplayTour,
  onSwitchPeriod,
  onExportReport,
  onRefresh,
  onToast,
}) => {
  const [categories, setCategories] = useState<CategoryWithBudget[]>([]);
  const [incomeModalOpen, setIncomeModalOpen] = useState(false);
  const [incomeDraft, setIncomeDraft] = useState(period.planned_income);
  const [manageModalOpen, setManageModalOpen] = useState(false);
  const [categoryFormOpen, setCategoryFormOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<EditableCategoryData | null>(null);
  const [navStyleOpen, setNavStyleOpen] = useState(false);
  const [dummySheetOpen, setDummySheetOpen] = useState(false);
  const [backupSheetOpen, setBackupSheetOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteSummaries, setDeleteSummaries] = useState<PeriodDeletionSummary[]>([]);
  const [busy, setBusy] = useState(false);
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    budgetService.getAllCategoriesWithBudget(period.id).then(setCategories);
  }, [period.id, refreshTick]);

  const handleSaveIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await budgetService.updatePlannedIncome(period.id, incomeDraft);
      setIncomeModalOpen(false);
      await onRefresh(`Pemasukan bulanan diperbarui ke ${formatRupiah(incomeDraft)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePocket = async (cat: CategoryWithBudget) => {
    if (cat.linked_tx_count > 0) {
      onToast(`Hapus dulu ${cat.linked_tx_count} transaksi di menu Transaksi sebelum menghapus "${cat.name}".`);
      return;
    }
    try {
      await budgetService.deleteCategory(cat.id, period.id);
      setCategories(await budgetService.getAllCategoriesWithBudget(period.id));
      await onRefresh(`Kantong "${cat.name}" dihapus`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menghapus kantong');
    }
  };

  const handleLoadDummyData = async () => {
    setBusy(true);
    try {
      await budgetService.seedDummyData();
      setDummySheetOpen(false);
      await onRefresh('Data simulasi 6 bulan berhasil dimuat');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memuat data simulasi');
    } finally {
      setBusy(false);
    }
  };

  const handleExportBackup = async () => {
    setBusy(true);
    try {
      const payload = await budgetService.exportBackupJson();
      const fileName = await budgetService.saveAndShareBackup(payload);
      setBackupSheetOpen(false);
      await onRefresh(`File cadangan berhasil disimpan (${fileName})`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal membuat file cadangan');
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      await budgetService.restoreBackupJson(await file.text());
      setBackupSheetOpen(false);
      await onRefresh('Semua data berhasil dipulihkan dari cadangan JSON');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'File cadangan tidak valid');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleOpenDeleteData = async () => {
    const summaries = await budgetService.getPeriodDeletionSummaries();
    setDeleteSummaries(summaries);
    setDeleteModalOpen(true);
  };

  const handleConfirmDeleteData = async (periodIds: string[], restartOnboardingIfAll: boolean) => {
    const result = await budgetService.deletePeriodsByIds(periodIds, restartOnboardingIfAll);
    if (result.clearedAll) {
      if (restartOnboardingIfAll) {
        onSubViewChange('root');
        await onRefresh('Semua data dihapus — silakan atur ulang anggaranmu');
      } else {
        await onRefresh('Semua data berhasil dihapus — siap mulai baru atau impor Excel');
      }
    } else {
      await onRefresh(`${result.deletedCount} bulan terpilih berhasil dihapus permanen`);
    }
  };

  // ==================== SUB-VIEW: LAPORAN (Grafik & Ringkasan Saja) ====================
  if (subView === 'laporan') {
    return (
      <TabLaporan
        period={period}
        periods={periods}
        refreshTick={refreshTick}
        onBackToSettings={() => onSubViewChange('root')}
        onSwitchPeriod={onSwitchPeriod}
      />
    );
  }

  // ==================== SUB-VIEW: EKSPOR & IMPOR DATA ====================
  if (subView === 'ekspor-impor') {
    return (
      <TabEksporImpor
        period={period}
        periods={periods}
        onBackToSettings={() => onSubViewChange('root')}
        onSwitchPeriod={onSwitchPeriod}
        onExportReport={onExportReport}
        onImported={async (msg) => {
          await onRefresh(msg);
        }}
        onToast={onToast}
      />
    );
  }

  // ==================== SUB-VIEW: FORMULA ANGGARAN ====================
  if (subView === 'formula') {
    return (
      <Onboarding
        onCompleted={() => onSubViewChange('root')}
        fromSettings={{
          periodId: period.id,
          plannedIncome: period.planned_income,
          currentPackId: period.starter_pack_id,
          onBackToSettings: () => onSubViewChange('root'),
          onApplied: async (msg) => {
            onSubViewChange('root');
            await onRefresh(msg);
          },
        }}
      />
    );
  }

  // ==================== SUB-VIEW: APLIKASI & DATA ====================
  if (subView === 'aplikasi-data') {
    return (
      <div className="sb-container space-y-4 animate-fade-slide">
        <div>
          <button type="button" onClick={() => onSubViewChange('root')} className="sb-pill-back">
            <ArrowLeft size={14} /> Pengaturan
          </button>
        </div>

        <div>
          <h1 className="font-extrabold tracking-tight" style={{ fontSize: 'var(--text-title)' }}>
            Aplikasi &amp; Data
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
            Panduan, tampilan, navigasi &amp; penghapusan data lokal
          </p>
        </div>

        <div className="sb-card overflow-hidden divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
          {/* 1. Lihat Panduan Penggunaan */}
          <button
            type="button"
            onClick={onReplayTour}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer active:opacity-80"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'rgba(14, 165, 233, 0.14)', color: '#0284C7' }}
              >
                <Compass size={17} />
              </span>
              <div className="min-w-0">
                <div className="text-[13.5px] font-bold truncate">Lihat Panduan Penggunaan</div>
                <div className="text-[11px] truncate" style={{ color: 'var(--ink-secondary)' }}>
                  Tampilkan lagi 4 langkah panduan cepat
                </div>
              </div>
            </div>
            <ChevronRight size={16} className="shrink-0" style={{ color: 'var(--ink-secondary)' }} />
          </button>

          {/* 2. Mode Tampilan */}
          <button
            type="button"
            role="switch"
            aria-checked={themeMode === 'dark'}
            onClick={onToggleTheme}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer active:opacity-80"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
              >
                {themeMode === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
              </span>
              <div className="min-w-0">
                <div className="text-[13.5px] font-bold truncate">Mode Tampilan</div>
                <div className="text-[11px] truncate" style={{ color: 'var(--ink-secondary)' }}>
                  {themeMode === 'dark' ? 'Mode Gelap Aktif' : 'Mode Terang Aktif'}
                </div>
              </div>
            </div>
            <ChevronRight size={16} className="shrink-0" style={{ color: 'var(--ink-secondary)' }} />
          </button>

          {/* 3. Gaya Navigasi */}
          <button
            type="button"
            onClick={() => setNavStyleOpen(true)}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer active:opacity-80"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'rgba(124, 58, 237, 0.14)', color: '#7C3AED' }}
              >
                <LayoutGrid size={17} />
              </span>
              <div className="min-w-0">
                <div className="text-[13.5px] font-bold truncate">Gaya Navigasi</div>
                <div className="text-[11px] truncate" style={{ color: 'var(--ink-secondary)' }}>
                  {NAV_STYLE_LABELS[navStyle]}
                </div>
              </div>
            </div>
            <ChevronRight size={16} className="shrink-0" style={{ color: 'var(--ink-secondary)' }} />
          </button>

          {/* 4. Muat Data Simulasi (Dummy 6 Bulan) */}
          <button
            type="button"
            onClick={() => setDummySheetOpen(true)}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer active:opacity-80"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--status-warning-soft)', color: 'var(--status-warning)' }}
              >
                <RotateCcw size={17} />
              </span>
              <div className="min-w-0">
                <div className="text-[13.5px] font-bold truncate">Muat Data Simulasi</div>
                <div className="text-[11px] truncate" style={{ color: 'var(--ink-secondary)' }}>
                  Isi contoh data 6 bulan untuk coba-coba
                </div>
              </div>
            </div>
            <ChevronRight size={16} className="shrink-0" style={{ color: 'var(--ink-secondary)' }} />
          </button>

          {/* 5. Backup & Restore Data (.json) */}
          <button
            type="button"
            onClick={() => setBackupSheetOpen(true)}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer active:opacity-80"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--status-savings-soft)', color: 'var(--status-savings)' }}
              >
                <ShieldCheck size={17} />
              </span>
              <div className="min-w-0">
                <div className="text-[13.5px] font-bold truncate">Backup &amp; Restore Data</div>
                <div className="text-[11px] truncate" style={{ color: 'var(--ink-secondary)' }}>
                  Simpan &amp; pulihkan semua data (.json)
                </div>
              </div>
            </div>
            <ChevronRight size={16} className="shrink-0" style={{ color: 'var(--ink-secondary)' }} />
          </button>

          {/* 5. Hapus Data (Pilih Bulan Tersedia / Tandai Semua) */}
          <button
            type="button"
            onClick={handleOpenDeleteData}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer active:opacity-80"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--status-over-soft)', color: 'var(--status-over)' }}
              >
                <Trash2 size={17} />
              </span>
              <div className="min-w-0">
                <div className="text-[13.5px] font-bold truncate" style={{ color: 'var(--status-over)' }}>
                  Hapus Data
                </div>
                <div className="text-[11px] truncate" style={{ color: 'var(--ink-secondary)' }}>
                  Pilih bulan tertentu atau tandai semua bulan
                </div>
              </div>
            </div>
            <ChevronRight size={16} className="shrink-0" style={{ color: 'var(--ink-secondary)' }} />
          </button>
        </div>

        <input
          ref={backupFileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleRestoreBackupFile}
          className="hidden"
        />

        {/* Sheet Gaya Navigasi */}
        <NavStyleSheet
          open={navStyleOpen}
          currentStyle={navStyle}
          onSelect={(style) => {
            void onChangeNavStyle(style);
          }}
          onClose={() => setNavStyleOpen(false)}
        />

        {/* Sheet Konfirmasi Muat Data Simulasi (Dummy) */}
        <BottomSheet
          open={dummySheetOpen}
          onClose={() => !busy && setDummySheetOpen(false)}
          title="Muat Data Simulasi"
          subtitle="Isi contoh data 6 bulan lengkap untuk eksplorasi fitur"
          headerIcon={
            <span
              className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--status-warning-soft)', color: 'var(--status-warning)' }}
            >
              <RotateCcw size={17} />
            </span>
          }
        >
          <div className="space-y-4">
            <div
              className="rounded-2xl p-3.5 border text-xs leading-relaxed"
              style={{
                backgroundColor: 'var(--status-warning-soft)',
                borderColor: 'rgba(217, 119, 6, 0.25)',
                color: 'var(--ink-primary)',
              }}
            >
              Aplikasi akan mengisi <strong>contoh data 6 bulan lengkap</strong> (kantong, transaksi, &amp; laporan)
              agar kamu bisa mencoba semua fitur. Data yang ada saat ini akan digantikan dengan data contoh.
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => setDummySheetOpen(false)}
                className="sb-btn rounded-2xl border disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleLoadDummyData}
                className="sb-btn sb-btn-primary rounded-2xl disabled:opacity-50"
              >
                {busy ? 'Memuat...' : 'Muat Data Contoh'}
              </button>
            </div>
          </div>
        </BottomSheet>

        {/* Sheet Backup & Restore Data (.json) */}
        <BottomSheet
          open={backupSheetOpen}
          onClose={() => setBackupSheetOpen(false)}
          title="Backup & Restore Data"
          subtitle="Simpan semua data agar aman meski aplikasi terhapus"
          headerIcon={
            <span
              className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--status-savings-soft)', color: 'var(--status-savings)' }}
            >
              <ShieldCheck size={18} />
            </span>
          }
        >
          <div className="space-y-3">
            <div
              className="rounded-2xl p-3.5 border text-xs leading-relaxed"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-secondary)',
              }}
            >
              File cadangan (<strong style={{ color: 'var(--ink-primary)' }}>.json</strong>) menyimpan seluruh bulan,
              kantong, transaksi, dan pengaturanmu secara utuh. Simpan file ini agar datamu bisa langsung dikembalikan
              jika aplikasi terhapus atau ganti HP.
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={handleExportBackup}
              className="sb-card sb-card-press w-full p-3.5 flex items-center gap-3 text-left cursor-pointer disabled:opacity-50"
            >
              <span
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--status-savings-soft)', color: 'var(--status-savings)' }}
              >
                <Download size={17} />
              </span>
              <div className="min-w-0">
                <div className="text-[13px] font-extrabold">Backup Data (.json)</div>
                <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                  Unduh salinan lengkap seluruh datamu sekarang
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => backupFileInputRef.current?.click()}
              className="sb-card sb-card-press w-full p-3.5 flex items-center gap-3 text-left cursor-pointer disabled:opacity-50"
            >
              <span
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
              >
                <Upload size={17} />
              </span>
              <div className="min-w-0">
                <div className="text-[13px] font-extrabold">Restore Data (.json)</div>
                <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                  Kembalikan seluruh data dari file backup sebelumnya
                </div>
              </div>
            </button>
          </div>
        </BottomSheet>

        {/* Modal Hapus Data Terpadu (Checklist Bulan Tersedia + Tandai Semua) */}
        <DeleteDataModal
          open={deleteModalOpen}
          summaries={deleteSummaries}
          activePeriodId={period.id}
          onClose={() => setDeleteModalOpen(false)}
          onConfirmDelete={handleConfirmDeleteData}
        />
      </div>
    );
  }

  // ==================== ROOT: PENGATURAN ====================
  return (
    <div className="sb-container space-y-4 animate-fade-slide">
      <h1 className="font-extrabold tracking-tight" style={{ fontSize: 'var(--text-title)' }}>
        Pengaturan
      </h1>

      {/* Menu Ringkas dalam 1 Kartu */}
      <div className="sb-card overflow-hidden divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
        {/* 1. Pemasukan Bulanan */}
        <button
          type="button"
          onClick={() => {
            setIncomeDraft(period.planned_income);
            setIncomeModalOpen(true);
          }}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer active:opacity-80"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--status-savings-soft)', color: 'var(--status-savings)' }}
            >
              <Wallet size={17} />
            </span>
            <div className="min-w-0">
              <div className="text-[13.5px] font-bold truncate">Pemasukan Bulanan</div>
              <div className="currency-num text-[11px] truncate" style={{ color: 'var(--ink-secondary)' }}>
                {formatRupiah(period.planned_income)} / bulan
              </div>
            </div>
          </div>
          <ChevronRight size={16} className="shrink-0" style={{ color: 'var(--ink-secondary)' }} />
        </button>

        {/* 2. Formula Anggaran */}
        <button
          type="button"
          onClick={() => onSubViewChange('formula')}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer active:opacity-80"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
            >
              <Sparkles size={17} />
            </span>
            <div className="min-w-0">
              <div className="text-[13.5px] font-bold truncate">Formula Anggaran</div>
              <div className="text-[11px] truncate" style={{ color: 'var(--ink-secondary)' }}>
                50/30/20, OJK 40/30/20/10, atau Custom
              </div>
            </div>
          </div>
          <ChevronRight size={16} className="shrink-0" style={{ color: 'var(--ink-secondary)' }} />
        </button>

        {/* 3. Kantong */}
        <button
          type="button"
          onClick={() => setManageModalOpen(true)}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer active:opacity-80"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--status-warning-soft)', color: 'var(--status-warning)' }}
            >
              <AppIcon name="pouch" size={18} />
            </span>
            <div className="min-w-0">
              <div className="text-[13.5px] font-bold truncate">Kantong</div>
              <div className="text-[11px] truncate" style={{ color: 'var(--ink-secondary)' }}>
                {categories.length} kantong aktif
              </div>
            </div>
          </div>
          <ChevronRight size={16} className="shrink-0" style={{ color: 'var(--ink-secondary)' }} />
        </button>

        {/* 4. Laporan */}
        <button
          type="button"
          onClick={() => onSubViewChange('laporan')}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer active:opacity-80"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'rgba(37, 99, 235, 0.12)', color: '#2563EB' }}
            >
              <BarChart3 size={17} />
            </span>
            <div className="min-w-0">
              <div className="text-[13.5px] font-bold truncate">Laporan</div>
              <div className="text-[11px] truncate" style={{ color: 'var(--ink-secondary)' }}>
                Ringkasan uang &amp; analisis bulan ini
              </div>
            </div>
          </div>
          <ChevronRight size={16} className="shrink-0" style={{ color: 'var(--ink-secondary)' }} />
        </button>

        {/* 5. Ekspor & Impor Data (tepat di bawah Laporan) */}
        <button
          type="button"
          onClick={() => onSubViewChange('ekspor-impor')}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer active:opacity-80"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--status-savings-soft)', color: 'var(--status-savings)' }}
            >
              <FileSpreadsheet size={17} />
            </span>
            <div className="min-w-0">
              <div className="text-[13.5px] font-bold truncate">Ekspor &amp; Impor Data</div>
              <div className="text-[11px] truncate" style={{ color: 'var(--ink-secondary)' }}>
                Ekspor Excel/PDF/CSV, impor &amp; template
              </div>
            </div>
          </div>
          <ChevronRight size={16} className="shrink-0" style={{ color: 'var(--ink-secondary)' }} />
        </button>

        {/* 6. Aplikasi & Data */}
        <button
          type="button"
          onClick={() => onSubViewChange('aplikasi-data')}
          className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer active:opacity-80"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'rgba(124, 58, 237, 0.12)', color: '#7C3AED' }}
            >
              <Settings2 size={17} />
            </span>
            <div className="min-w-0">
              <div className="text-[13.5px] font-bold truncate">Aplikasi &amp; Data</div>
              <div className="text-[11px] truncate" style={{ color: 'var(--ink-secondary)' }}>
                Panduan, tampilan, backup &amp; hapus data
              </div>
            </div>
          </div>
          <ChevronRight size={16} className="shrink-0" style={{ color: 'var(--ink-secondary)' }} />
        </button>
      </div>

      {/* Data Locked Card */}
      <div
        className="rounded-[20px] p-3.5 border flex items-center gap-3"
        style={{
          backgroundColor: 'var(--status-savings-soft)',
          borderColor: 'rgba(5, 150, 105, 0.22)',
        }}
      >
        <span
          className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
          style={{ backgroundColor: 'rgba(5, 150, 105, 0.16)', color: 'var(--status-savings)' }}
        >
          <Lock size={16} />
        </span>
        <div className="min-w-0">
          <div className="text-[13px] font-extrabold" style={{ color: 'var(--ink-primary)' }}>
            Data Locked
          </div>
          <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
            Tersimpan lokal &amp; aman di perangkatmu
          </div>
        </div>
      </div>

      {/* Divider & Created by Nura Animated Signature Pill */}
      <div className="pt-3 mt-1 border-t flex justify-center" style={{ borderColor: 'var(--border-subtle)' }}>
        <a
          href="https://www.linkedin.com/in/muhammad-irfansyahfalah/"
          target="_blank"
          rel="noopener noreferrer"
          className="sb-creator-pill group inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-[11px] font-semibold"
          style={{ color: 'var(--ink-secondary)' }}
        >
          <span
            aria-hidden="true"
            className="sb-creator-pill-sheen pointer-events-none absolute inset-y-0 left-0 w-1/2"
            style={{
              background:
                'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(16,185,129,0.16) 50%, rgba(255,255,255,0) 100%)',
            }}
          />
          <span className="relative z-10">Created by</span>
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="#0A66C2"
            aria-hidden="true"
            className="relative z-10 transition-transform duration-200 group-hover:scale-110"
          >
            <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
          </svg>
          <strong className="relative z-10" style={{ color: 'var(--ink-primary)' }}>
            Nura
          </strong>
          <ExternalLink
            size={11}
            className="relative z-10 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          />
        </a>
      </div>

      {/* Modal Pemasukan Bulanan */}
      <BottomSheet open={incomeModalOpen} onClose={() => setIncomeModalOpen(false)} title="Pemasukan Bulanan">
        <form onSubmit={handleSaveIncome} className="space-y-4">
          <div
            className="rounded-2xl p-3.5 border flex items-center gap-1.5"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
          >
            <span className="text-sm font-bold" style={{ color: 'var(--ink-secondary)' }}>
              Rp
            </span>
            <input
              type="text"
              inputMode="numeric"
              value={formatNumberInput(incomeDraft)}
              onChange={(e) => setIncomeDraft(parseRupiahInput(e.target.value))}
              placeholder="0"
              className="currency-num w-full text-lg font-extrabold bg-transparent outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="sb-btn sb-btn-primary w-full rounded-2xl disabled:opacity-50"
          >
            Simpan
          </button>
        </form>
      </BottomSheet>

      {/* Manajemen Kantong Terpusat */}
      <ManageCategoriesModal
        open={manageModalOpen}
        activeCategories={categories}
        onClose={() => setManageModalOpen(false)}
        onAddNew={() => {
          setEditingCat(null);
          setCategoryFormOpen(true);
        }}
        onEdit={(cat) => {
          setEditingCat(cat);
          setCategoryFormOpen(true);
        }}
        onDelete={handleDeletePocket}
      />

      {/* Ubah / Tambah Kantong */}
      <CategoryFormModal
        open={categoryFormOpen}
        periodId={period.id}
        initialCategory={editingCat}
        maxAllocatable={
          period.planned_income > 0
            ? Math.max(
                0,
                period.planned_income -
                  categories.reduce(
                    (sum, c) => sum + (editingCat && c.id === editingCat.id ? 0 : c.allocated_amount),
                    0,
                  ),
              )
            : undefined
        }
        onClose={() => setCategoryFormOpen(false)}
        onSaved={async (msg) => {
          setCategories(await budgetService.getAllCategoriesWithBudget(period.id));
          await onRefresh(msg);
        }}
      />
    </div>
  );
};
