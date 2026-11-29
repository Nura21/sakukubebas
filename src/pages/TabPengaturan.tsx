import {
  ChevronRight,
  Compass,
  Database,
  Download,
  ExternalLink,
  Layers,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Wallet,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { BottomSheet } from '../components/BottomSheet';
import { CategoryFormModal, type EditableCategoryData } from '../components/CategoryFormModal';
import { ManageCategoriesModal } from '../components/ManageCategoriesModal';
import { budgetService } from '../services/budgetService';
import type { BudgetPeriod, CategoryWithBudget, StarterPack } from '../types/budget';
import { formatNumberInput, formatRupiah, parseRupiahInput } from '../utils/format';

interface TabPengaturanProps {
  period: BudgetPeriod;
  themeMode: 'light' | 'dark';
  isDummyData: boolean;
  refreshTick: number;
  onToggleTheme: () => Promise<void>;
  onReplayTour: () => void;
  onRefresh: (toastText?: string) => Promise<void>;
}

const PACK_SHORT_LABEL: Record<string, string> = {
  pack_50_30_20: '50/30/20',
  pack_40_30_20_10: 'OJK',
  pack_custom: 'Custom',
};

export const TabPengaturan: React.FC<TabPengaturanProps> = ({
  period,
  themeMode,
  isDummyData,
  refreshTick,
  onToggleTheme,
  onReplayTour,
  onRefresh,
}) => {
  const [categories, setCategories] = useState<CategoryWithBudget[]>([]);
  const [packs, setPacks] = useState<StarterPack[]>([]);

  const [incomeModalOpen, setIncomeModalOpen] = useState(false);
  const [incomeDraft, setIncomeDraft] = useState(period.planned_income);
  const [packModalOpen, setPackModalOpen] = useState(false);
  const [selectedPackId, setSelectedPackId] = useState(period.starter_pack_id || 'pack_40_30_20_10');
  const [manageModalOpen, setManageModalOpen] = useState(false);
  const [categoryFormOpen, setCategoryFormOpen] = useState(false);
  const [dataModalOpen, setDataModalOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [editingCat, setEditingCat] = useState<EditableCategoryData | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    budgetService.getAllCategoriesWithBudget(period.id).then(setCategories);
    budgetService.getStarterPacks().then(setPacks);
  }, [period.id, refreshTick]);

  const activeCategories = categories.filter((c) => c.is_archived === 0);
  const archivedCategories = categories.filter((c) => c.is_archived === 1);
  const packShort = period.starter_pack_id ? (PACK_SHORT_LABEL[period.starter_pack_id] ?? 'Bebas') : 'Bebas';

  const handleSaveIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await budgetService.updatePlannedIncome(period.id, incomeDraft);
      setIncomeModalOpen(false);
      await onRefresh(`Plafon bulanan diperbarui ke ${formatRupiah(incomeDraft)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSwitchStarterPack = async () => {
    setBusy(true);
    try {
      await budgetService.seedFromStarterPack({
        periodId: period.id,
        starterPackId: selectedPackId,
        replaceExisting: true,
      });
      setPackModalOpen(false);
      await onRefresh('Starter Pack diterapkan (kategori lama aman di arsip)');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleArchive = async (cat: CategoryWithBudget) => {
    const nextArchive = cat.is_archived === 0;
    await budgetService.toggleArchive(cat.id, nextArchive, period.id);
    setCategories(await budgetService.getAllCategoriesWithBudget(period.id));
    await onRefresh(nextArchive ? `"${cat.name}" diarsipkan` : `"${cat.name}" dipulihkan ke Kantong aktif`);
  };

  const handleExportBackup = async () => {
    setBusy(true);
    try {
      const payload = await budgetService.exportBackupJson();
      const fileName = await budgetService.saveAndShareBackup(payload);
      setDataModalOpen(false);
      await onRefresh(`Backup berhasil disimpan (${fileName})`);
    } catch (err) {
      await onRefresh(err instanceof Error ? err.message : 'Gagal membuat backup JSON');
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      await budgetService.restoreBackupJson(await file.text());
      setDataModalOpen(false);
      await onRefresh('Restore JSON berhasil! Seluruh data dipulihkan.');
    } catch (err) {
      await onRefresh(err instanceof Error ? err.message : 'File backup korup atau tidak valid');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleLoadDummy = async () => {
    setBusy(true);
    try {
      await budgetService.seedDummyData(period.period_key);
      setDataModalOpen(false);
      await onRefresh('Data contoh (5 kantong & 6 transaksi) dimuat ✨');
    } finally {
      setBusy(false);
    }
  };

  const handleClearData = async (restartOnboarding: boolean) => {
    setBusy(true);
    try {
      await budgetService.clearAllData(restartOnboarding);
      setConfirmClear(false);
      setDataModalOpen(false);
      await onRefresh(
        restartOnboarding
          ? 'Data dibersihkan. Yuk mulai anggaran barumu!'
          : 'Data dibersihkan. Kantong siap dimulai dari nol.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sb-container space-y-5 animate-fade-slide">
      {/* Compact Header with Quick Tour Icon */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-extrabold tracking-tight" style={{ fontSize: 'var(--text-title)' }}>
            Pengaturan
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
            Simpel, rapi, dan 100% milikmu ✨
          </p>
        </div>

        <button
          type="button"
          onClick={onReplayTour}
          aria-label="Ulangi Panduan Aplikasi"
          title="Panduan Singkat"
          className="w-10 h-10 rounded-xl border inline-flex items-center justify-center cursor-pointer sb-card-press shrink-0"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--accent-primary)',
          }}
        >
          <Compass size={18} />
        </button>
      </div>

      {/* Group 1: Anggaran Utama */}
      <section className="space-y-2">
        <h2
          className="text-[11px] font-extrabold tracking-wider uppercase px-1"
          style={{ color: 'var(--ink-secondary)' }}
        >
          Anggaran Utama
        </h2>

        <div className="sb-card overflow-hidden divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
          {/* Plafon Bulanan */}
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
              <span className="text-[14px] font-bold truncate">Plafon Bulanan</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="currency-num text-[13px] font-extrabold">{formatRupiah(period.planned_income)}</span>
              <ChevronRight size={16} style={{ color: 'var(--ink-secondary)' }} />
            </div>
          </button>

          {/* Kantong & Arsip */}
          <button
            type="button"
            onClick={() => setManageModalOpen(true)}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer active:opacity-80"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
              >
                <Layers size={17} />
              </span>
              <span className="text-[14px] font-bold truncate">Kantong &amp; Arsip</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                {activeCategories.length} aktif
                {archivedCategories.length > 0 ? ` · ${archivedCategories.length} arsip` : ''}
              </span>
              <ChevronRight size={16} style={{ color: 'var(--ink-secondary)' }} />
            </div>
          </button>

          {/* Starter Pack */}
          <button
            type="button"
            onClick={() => setPackModalOpen(true)}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer active:opacity-80"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--status-warning-soft)', color: 'var(--status-warning)' }}
              >
                <Sparkles size={17} />
              </span>
              <span className="text-[14px] font-bold truncate">Starter Pack</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                style={{ backgroundColor: 'var(--bg-surface-muted)', color: 'var(--ink-secondary)' }}
              >
                {packShort}
              </span>
              <ChevronRight size={16} style={{ color: 'var(--ink-secondary)' }} />
            </div>
          </button>
        </div>
      </section>

      {/* Group 2: Tampilan & Data */}
      <section className="space-y-2">
        <h2
          className="text-[11px] font-extrabold tracking-wider uppercase px-1"
          style={{ color: 'var(--ink-secondary)' }}
        >
          Tampilan &amp; Data
        </h2>

        <div className="sb-card overflow-hidden divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
          {/* Mode Gelap Toggle Switch */}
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
                style={{
                  backgroundColor: 'rgba(124, 58, 237, 0.12)',
                  color: '#7C3AED',
                }}
              >
                {themeMode === 'dark' ? <Moon size={17} /> : <Sun size={17} />}
              </span>
              <span className="text-[14px] font-bold truncate">Mode Gelap</span>
            </div>

            <span
              className="w-11 h-6 rounded-full p-0.5 transition-colors inline-flex items-center shrink-0"
              style={{
                backgroundColor: themeMode === 'dark' ? 'var(--accent-primary)' : 'var(--border-subtle)',
              }}
            >
              <span
                className="w-5 h-5 rounded-full bg-white shadow-sm transition-transform"
                style={{
                  transform: themeMode === 'dark' ? 'translateX(20px)' : 'translateX(0px)',
                }}
              />
            </span>
          </button>

          {/* Backup & Data (JSON, Dummy, Reset) */}
          <button
            type="button"
            onClick={() => {
              setConfirmClear(false);
              setDataModalOpen(true);
            }}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer active:opacity-80"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'rgba(8, 145, 178, 0.12)', color: '#0891B2' }}
              >
                <Database size={17} />
              </span>
              <span className="text-[14px] font-bold truncate">Backup &amp; Data</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {isDummyData && (
                <span
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor: 'var(--status-warning-soft)',
                    color: 'var(--status-warning)',
                  }}
                >
                  Dummy
                </span>
              )}
              <span className="text-xs font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                JSON · Reset
              </span>
              <ChevronRight size={16} style={{ color: 'var(--ink-secondary)' }} />
            </div>
          </button>
        </div>
      </section>

      {/* Minimal Privacy & Developer Credit Footer */}
      <div
        className="pt-2 flex flex-col items-center gap-1.5 text-[11px] font-medium"
        style={{ color: 'var(--ink-secondary)' }}
      >
        <div className="inline-flex items-center gap-1.5">
          <ShieldCheck size={14} style={{ color: 'var(--accent-primary)' }} />
          <span>100% Offline-First • Data aman lokal di perangkat</span>
        </div>
        <a
          href="https://www.linkedin.com/in/muhammad-irfansyahfalah/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-semibold transition-opacity hover:opacity-80 active:opacity-60"
          style={{ color: 'var(--accent-primary)' }}
        >
          <span>Developed by Nura</span>
          <ExternalLink size={11} />
        </a>
      </div>

      {/* Hidden file picker for Restore JSON */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleRestoreFile}
        className="hidden"
      />

      {/* Modal 1: Plafon Bulanan */}
      <BottomSheet open={incomeModalOpen} onClose={() => setIncomeModalOpen(false)} title="Plafon Bulanan">
        <form onSubmit={handleSaveIncome} className="space-y-4">
          <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            Acuan anggaran untuk siklus tanggal 1–31 bulan ini. Isi Rp 0 bila penghasilan fluktuatif.
          </p>
          <div
            className="rounded-2xl p-3 border flex items-center gap-1.5"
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
          <button type="submit" disabled={busy} className="sb-btn sb-btn-primary w-full disabled:opacity-50">
            Simpan Plafon
          </button>
        </form>
      </BottomSheet>

      {/* Modal 2: Ganti Starter Pack */}
      <BottomSheet open={packModalOpen} onClose={() => setPackModalOpen(false)} title="Pilih Starter Pack">
        <div className="space-y-3">
          <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            Kategori aktif saat ini akan diarsipkan secara aman (riwayat transaksi tidak hilang).
          </p>
          {packs.map((pack) => {
            const active = selectedPackId === pack.id;
            return (
              <button
                key={pack.id}
                type="button"
                onClick={() => setSelectedPackId(pack.id)}
                className="w-full sb-card p-3.5 text-left cursor-pointer"
                style={{
                  borderWidth: active ? '2px' : '1px',
                  borderColor: active ? 'var(--accent-primary)' : 'var(--border-subtle)',
                }}
              >
                <div className="text-[10px] font-bold mb-1" style={{ color: 'var(--accent-primary)' }}>
                  {pack.research_badge}
                </div>
                <div className="text-sm font-extrabold">{pack.name}</div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                  {pack.subtitle}
                </div>
              </button>
            );
          })}
          <button
            type="button"
            disabled={busy}
            onClick={handleSwitchStarterPack}
            className="sb-btn sb-btn-primary w-full mt-2 disabled:opacity-50"
          >
            {busy ? 'Menerapkan...' : 'Terapkan Starter Pack'}
          </button>
        </div>
      </BottomSheet>

      {/* Modal 3: Backup, Data Dummy & Reset (Unified Clean Sheet) */}
      <BottomSheet
        open={dataModalOpen}
        onClose={() => {
          setConfirmClear(false);
          setDataModalOpen(false);
        }}
        title="Backup & Data"
      >
        {!confirmClear ? (
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={handleExportBackup}
              className="sb-card sb-card-press w-full p-3.5 flex items-center gap-3 text-left cursor-pointer disabled:opacity-50"
            >
              <span
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--status-savings-soft)',
                  color: 'var(--status-savings)',
                }}
              >
                <Download size={17} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold">Unduh Backup (JSON)</div>
                <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                  Simpan atau bagikan cadangan lokalmu
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              className="sb-card sb-card-press w-full p-3.5 flex items-center gap-3 text-left cursor-pointer disabled:opacity-50"
            >
              <span
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
              >
                <Upload size={17} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold">Pulihkan Backup (JSON)</div>
                <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                  Impor dari file sakubebas-backup.json
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={handleLoadDummy}
              className="sb-card sb-card-press w-full p-3.5 flex items-center gap-3 text-left cursor-pointer disabled:opacity-50"
            >
              <span
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--status-warning-soft)',
                  color: 'var(--status-warning)',
                }}
              >
                <RotateCcw size={17} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold">Muat Data Contoh (Dummy)</div>
                <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                  Isi 5 kantong &amp; 6 transaksi simulasi
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmClear(true)}
              className="sb-card sb-card-press w-full p-3.5 flex items-center gap-3 text-left cursor-pointer disabled:opacity-50"
              style={{ borderColor: 'rgba(225, 29, 72, 0.25)' }}
            >
              <span
                className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--status-over-soft)', color: 'var(--status-over)' }}
              >
                <Trash2 size={17} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold" style={{ color: 'var(--status-over)' }}>
                  Hapus Semua Data
                </div>
                <div className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                  Bersihkan data dummy &amp; mulai dari awal
                </div>
              </div>
            </button>
          </div>
        ) : (
          <div className="space-y-3.5 animate-fade-slide">
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
              Yakin hapus seluruh kantong, transaksi, dan riwayat di perangkat ini?
            </p>
            <div className="space-y-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleClearData(true)}
                className="sb-btn w-full disabled:opacity-50"
                style={{ backgroundColor: 'var(--status-over)', color: '#FFFFFF' }}
              >
                Hapus &amp; Mulai Onboarding Baru
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleClearData(false)}
                className="sb-btn w-full border disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--ink-primary)',
                }}
              >
                Hapus &amp; Kosongkan Kantong
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="w-full py-2 text-xs font-semibold cursor-pointer"
                style={{ color: 'var(--ink-secondary)' }}
              >
                Batal
              </button>
            </div>
          </div>
        )}
      </BottomSheet>

      {/* Modal 4: Kelola Kategori & Arsip */}
      <ManageCategoriesModal
        open={manageModalOpen}
        activeCategories={activeCategories}
        archivedCategories={archivedCategories}
        onClose={() => setManageModalOpen(false)}
        onAddNew={() => {
          setEditingCat(null);
          setCategoryFormOpen(true);
        }}
        onEdit={(cat) => {
          setEditingCat(cat);
          setCategoryFormOpen(true);
        }}
        onToggleArchive={handleToggleArchive}
      />

      <CategoryFormModal
        open={categoryFormOpen}
        periodId={period.id}
        initialCategory={editingCat}
        onClose={() => setCategoryFormOpen(false)}
        onSaved={async (msg) => {
          setCategories(await budgetService.getAllCategoriesWithBudget(period.id));
          await onRefresh(msg);
        }}
      />
    </div>
  );
};
