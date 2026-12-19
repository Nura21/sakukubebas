import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Table2,
  Upload,
} from 'lucide-react';
import React, { useRef, useState } from 'react';

import { MonthNavigatorHeader } from '../components/MonthNavigatorHeader';
import { useMonthSwipe } from '../hooks/useMonthSwipe';
import { type ExcelImportMode, type ExcelImportPreview, excelImportService } from '../services/excelImportService';
import type { BudgetPeriod, ExportFormat } from '../types/budget';
import { formatRupiah, getPeriodBounds } from '../utils/format';

interface TabEksporImporProps {
  period: BudgetPeriod;
  periods: BudgetPeriod[];
  onBackToSettings: () => void;
  onSwitchPeriod: (periodId: string, dir?: 'left' | 'right') => void;
  onExportReport: (format: ExportFormat) => Promise<void>;
  onImported: (message: string) => Promise<void>;
  onToast: (message: string) => void;
}

const EXPORT_FORMATS: {
  id: ExportFormat;
  label: string;
  desc: string;
  color: string;
  bg: string;
}[] = [
  { id: 'excel', label: 'Excel', desc: 'Rapi & bisa diolah', color: '#059669', bg: 'rgba(5, 150, 105, 0.14)' },
  { id: 'pdf', label: 'PDF', desc: 'Siap cetak A4', color: '#E11D48', bg: 'rgba(225, 29, 72, 0.14)' },
  { id: 'csv', label: 'CSV', desc: 'Data tabel ringan', color: '#2563EB', bg: 'rgba(37, 99, 235, 0.14)' },
];

const IMPORT_STEPS = [
  { step: '1', title: 'Download Template', desc: 'Sudah ada contoh isian 3 bulan siap pakai.' },
  { step: '2', title: 'Isi Catatanmu', desc: 'Masukkan pemasukan, kantong, & transaksi (bisa banyak bulan).' },
  { step: '3', title: 'Impor ke Aplikasi', desc: 'Cek ringkasannya dulu, lalu semua bulan langsung tersimpan.' },
];

export const TabEksporImpor: React.FC<TabEksporImporProps> = ({
  period,
  periods,
  onBackToSettings,
  onSwitchPeriod,
  onExportReport,
  onImported,
  onToast,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(null);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);
  const [readingFile, setReadingFile] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [fileName, setFileName] = useState('');
  const [preview, setPreview] = useState<ExcelImportPreview | null>(null);
  const [mode, setMode] = useState<ExcelImportMode>('merge');
  const [error, setError] = useState<string | null>(null);

  const activeBounds = getPeriodBounds(period.period_key);
  const { swipeHandlers } = useMonthSwipe({
    periods,
    activePeriodId: period.id,
    onSwitchPeriod,
  });

  const handleExport = async (format: ExportFormat) => {
    if (exportingFormat) return;
    setExportingFormat(format);
    try {
      await onExportReport(format);
    } finally {
      setExportingFormat(null);
    }
  };

  const handleDownloadTemplate = async () => {
    if (downloadingTemplate) return;
    setDownloadingTemplate(true);
    setError(null);
    try {
      const savedName = await excelImportService.downloadOrShareTemplate();
      onToast(`Template siap dipakai: ${savedName}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyiapkan file template');
    } finally {
      setDownloadingTemplate(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReadingFile(true);
    setError(null);
    try {
      if (!file.name.toLowerCase().endsWith('.xlsx')) {
        throw new Error('Mohon pilih file Excel (.xlsx) yang menggunakan template resmi Saku Bebas.');
      }
      const buffer = await file.arrayBuffer();
      const parsed = await excelImportService.parseExcelImportBuffer(buffer);
      setFileName(file.name);
      setPreview(parsed);
    } catch (err) {
      setPreview(null);
      setFileName('');
      setError(err instanceof Error ? err.message : 'File belum sesuai template. Silakan unduh template dulu ya.');
    } finally {
      setReadingFile(false);
      e.target.value = '';
    }
  };

  const resetImport = () => {
    setFileName('');
    setPreview(null);
    setMode('merge');
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCommitImport = async () => {
    if (!preview || committing) return;
    setCommitting(true);
    setError(null);
    try {
      const result = await excelImportService.commitExcelImport(preview, mode);
      resetImport();
      await onImported(`Berhasil! ${result.importedPeriods} bulan & ${result.importedTransactions} transaksi masuk`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memasukkan data Excel. Coba cek ulang filenya ya.');
    } finally {
      setCommitting(false);
    }
  };

  const renderFormatIcon = (id: ExportFormat) => {
    if (id === 'excel') return <FileSpreadsheet size={18} />;
    if (id === 'pdf') return <FileText size={18} />;
    return <Table2 size={18} />;
  };

  return (
    <div {...swipeHandlers} className="sb-container min-h-full space-y-4 pb-6 animate-fade-slide touch-pan-y">
      <div>
        <button type="button" onClick={onBackToSettings} className="sb-pill-back">
          <ArrowLeft size={14} /> Pengaturan
        </button>
      </div>

      {/* Month Switcher */}
      <MonthNavigatorHeader
        eyebrow="EKSPOR & IMPOR DATA"
        periods={periods}
        activePeriod={period}
        onSelectPeriod={(id, dir) => onSwitchPeriod(id, dir)}
      />

      {/* ==================== 1. SIMPAN / EKSPOR LAPORAN BULAN INI ==================== */}
      <section className="sb-card p-4 space-y-3">
        <div>
          <h2 className="text-[14.5px] font-extrabold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
            Ekspor Laporan Bulan Ini
          </h2>
          <p className="text-[11.5px] leading-relaxed mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
            Hanya menyimpan laporan bulan{' '}
            <strong style={{ color: 'var(--ink-primary)' }}>{activeBounds.displayLabel}</strong>. Geser layar ke
            kiri/kanan untuk memilih bulan lain.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {EXPORT_FORMATS.map((fmt) => {
            const isBusy = exportingFormat === fmt.id;
            return (
              <button
                key={fmt.id}
                type="button"
                disabled={exportingFormat !== null}
                onClick={() => handleExport(fmt.id)}
                className="rounded-2xl p-3 border flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-[0.97] disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <span
                  className="w-10 h-10 rounded-xl inline-flex items-center justify-center"
                  style={{ backgroundColor: fmt.bg, color: fmt.color }}
                >
                  {renderFormatIcon(fmt.id)}
                </span>
                <div className="text-center min-w-0">
                  <div className="text-xs font-extrabold" style={{ color: 'var(--ink-primary)' }}>
                    {isBusy ? 'Menyiapkan...' : fmt.label}
                  </div>
                  <div className="text-[10px] leading-tight mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                    {fmt.desc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ==================== 2. TEMPLATE & IMPOR LAPORAN EXCEL ==================== */}
      <section className="sb-card p-4 space-y-3.5">
        <div>
          <h2 className="text-[14.5px] font-extrabold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
            Masukkan Data dari Excel
          </h2>
          <p className="text-[11.5px] leading-relaxed mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
            Punya catatan lama atau banyak bulan sekaligus? Unduh template dulu, isi datamu, lalu impor di sini.
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* Side-by-side Download Template | Impor Laporan */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={downloadingTemplate || readingFile || committing}
            onClick={handleDownloadTemplate}
            className="sb-btn rounded-2xl border px-2 py-3 font-extrabold gap-1.5 disabled:opacity-50"
            style={{
              fontSize: '11.5px',
              backgroundColor: 'var(--status-savings-soft)',
              borderColor: 'rgba(5, 150, 105, 0.32)',
              color: 'var(--status-savings)',
            }}
          >
            <Download size={14} className="shrink-0" />
            <span className="whitespace-nowrap">{downloadingTemplate ? 'Menyiapkan...' : 'Download Template'}</span>
          </button>

          <button
            type="button"
            disabled={readingFile || downloadingTemplate || committing}
            onClick={() => fileInputRef.current?.click()}
            className="sb-btn sb-btn-primary rounded-2xl px-2 py-3 font-extrabold gap-1.5 disabled:opacity-50"
            style={{ fontSize: '11.5px' }}
          >
            <Upload size={14} className="shrink-0" />
            <span className="whitespace-nowrap">{readingFile ? 'Membaca...' : 'Impor Laporan'}</span>
          </button>
        </div>

        {error && (
          <div
            className="rounded-2xl p-3 border flex items-start gap-2 text-xs leading-relaxed"
            style={{
              backgroundColor: 'var(--status-over-soft)',
              borderColor: 'rgba(225, 29, 72, 0.25)',
              color: 'var(--status-over)',
            }}
          >
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {!preview ? (
          <div
            className="rounded-2xl p-3.5 border space-y-2.5"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="text-[11px] font-extrabold" style={{ color: 'var(--ink-primary)' }}>
              Cara singkatnya:
            </div>
            <div className="space-y-2">
              {IMPORT_STEPS.map((item) => (
                <div key={item.step} className="flex items-start gap-2.5">
                  <span
                    className="w-5 h-5 rounded-full text-[10.5px] font-extrabold inline-flex items-center justify-center shrink-0 mt-0.5"
                    style={{ backgroundColor: 'var(--status-savings-soft)', color: 'var(--status-savings)' }}
                  >
                    {item.step}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-bold leading-snug" style={{ color: 'var(--ink-primary)' }}>
                      {item.title}
                    </div>
                    <div className="text-[11px] leading-snug" style={{ color: 'var(--ink-secondary)' }}>
                      {item.desc}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div
            className="rounded-2xl p-3.5 border space-y-3 animate-fade-slide"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'rgba(5, 150, 105, 0.35)' }}
          >
            {/* File badge */}
            <div className="flex items-center gap-2">
              <CheckCircle2 size={16} className="shrink-0" style={{ color: 'var(--status-savings)' }} />
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate">{fileName}</div>
                <div className="text-[10.5px]" style={{ color: 'var(--ink-secondary)' }}>
                  File cocok — cek ringkasannya dulu sebelum disimpan
                </div>
              </div>
            </div>

            {/* Summary KPIs */}
            <div className="grid grid-cols-3 gap-2">
              <div
                className="rounded-xl p-2 border text-center"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="currency-num text-sm font-extrabold" style={{ color: 'var(--status-savings)' }}>
                  {preview.periods.length}
                </div>
                <div className="text-[10px] font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                  Bulan
                </div>
              </div>
              <div
                className="rounded-xl p-2 border text-center"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="currency-num text-sm font-extrabold">{preview.totalPockets}</div>
                <div className="text-[10px] font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                  Kantong
                </div>
              </div>
              <div
                className="rounded-xl p-2 border text-center"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="currency-num text-sm font-extrabold">{preview.totalTransactions}</div>
                <div className="text-[10px] font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                  Transaksi
                </div>
              </div>
            </div>

            {/* Detected Months List */}
            <div className="space-y-1.5">
              <div
                className="text-[10.5px] font-bold uppercase tracking-wider flex items-center gap-1.5"
                style={{ color: 'var(--ink-secondary)' }}
              >
                <Calendar size={12} /> Bulan yang Akan Masuk
              </div>
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
                {preview.periods.map((p) => (
                  <div
                    key={p.period_key}
                    className="rounded-xl px-3 py-2 border flex items-center justify-between gap-2"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate">{p.display_label}</div>
                      <div className="text-[10px]" style={{ color: 'var(--ink-secondary)' }}>
                        {p.pocket_count} kantong • {p.tx_count} transaksi
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="currency-num text-[11px] font-bold" style={{ color: 'var(--status-savings)' }}>
                        {formatRupiah(p.planned_income)}
                      </div>
                      <div className="currency-num text-[10px]" style={{ color: 'var(--ink-secondary)' }}>
                        Keluar {formatRupiah(p.total_expense)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {preview.warnings.length > 0 && (
              <div
                className="rounded-xl p-2.5 border flex items-start gap-2 text-[11px] leading-relaxed"
                style={{
                  backgroundColor: 'var(--status-warning-soft)',
                  borderColor: 'rgba(217, 119, 6, 0.25)',
                  color: 'var(--status-warning)',
                }}
              >
                <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                <div className="space-y-1">
                  {preview.warnings.map((w, i) => (
                    <div key={i}>{w}</div>
                  ))}
                </div>
              </div>
            )}

            {/* Import Mode Selector */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold" style={{ color: 'var(--ink-primary)' }}>
                Pilih cara memasukkan data:
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMode('merge')}
                  className="rounded-xl p-2.5 border text-left cursor-pointer transition-colors"
                  style={{
                    backgroundColor: mode === 'merge' ? 'var(--status-savings-soft)' : 'var(--bg-surface)',
                    borderColor: mode === 'merge' ? 'var(--status-savings)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="text-xs font-extrabold">Tambahkan</div>
                  <div className="text-[10px] leading-snug mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                    Data lama tetap aman, bulan baru ditambahkan
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('replace_periods')}
                  className="rounded-xl p-2.5 border text-left cursor-pointer transition-colors"
                  style={{
                    backgroundColor: mode === 'replace_periods' ? 'var(--status-savings-soft)' : 'var(--bg-surface)',
                    borderColor: mode === 'replace_periods' ? 'var(--status-savings)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="text-xs font-extrabold">Ganti Bulan Sama</div>
                  <div className="text-[10px] leading-snug mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                    Hanya bulan di file ini yang diperbarui
                  </div>
                </button>
              </div>
            </div>

            {/* Confirm / Cancel */}
            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <button
                type="button"
                disabled={committing}
                onClick={resetImport}
                className="sb-btn rounded-xl border text-xs disabled:opacity-50"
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
                disabled={committing}
                onClick={handleCommitImport}
                className="sb-btn sb-btn-primary rounded-xl text-xs disabled:opacity-50"
              >
                {committing ? 'Menyimpan...' : `Simpan ${preview.periods.length} Bulan`}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
