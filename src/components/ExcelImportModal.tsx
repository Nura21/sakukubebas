import { AlertCircle, AlertTriangle, Calendar, CheckCircle2, Download, FileSpreadsheet, Upload } from 'lucide-react';
import React, { useRef, useState } from 'react';

import { type ExcelImportMode, type ExcelImportPreview, excelImportService } from '../services/excelImportService';
import { formatRupiah } from '../utils/format';

import { BottomSheet } from './BottomSheet';

interface ExcelImportModalProps {
  open: boolean;
  onClose: () => void;
  onImported: (message: string) => Promise<void>;
  onToast: (message: string) => void;
}

export const ExcelImportModal: React.FC<ExcelImportModalProps> = ({ open, onClose, onImported, onToast }) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [preview, setPreview] = useState<ExcelImportPreview | null>(null);
  const [mode, setMode] = useState<ExcelImportMode>('merge');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const resetState = () => {
    setFileName('');
    setPreview(null);
    setMode('merge');
    setError(null);
    setBusy(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    if (busy) return;
    resetState();
    onClose();
  };

  const handleDownloadTemplate = async () => {
    setBusy(true);
    setError(null);
    try {
      const savedName = await excelImportService.downloadOrShareTemplate();
      onToast(`Template Excel siap: ${savedName}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat template Excel');
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      if (!file.name.toLowerCase().endsWith('.xlsx')) {
        throw new Error('Mohon pilih file Excel berformat .xlsx yang mengikuti template resmi Saku Bebas.');
      }
      const buffer = await file.arrayBuffer();
      const parsed = await excelImportService.parseExcelImportBuffer(buffer);
      setFileName(file.name);
      setPreview(parsed);
    } catch (err) {
      setPreview(null);
      setFileName('');
      setError(err instanceof Error ? err.message : 'File Excel tidak sesuai format resmi Saku Bebas.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleCommitImport = async () => {
    if (!preview) return;
    setBusy(true);
    setError(null);
    try {
      const result = await excelImportService.commitExcelImport(preview, mode);
      resetState();
      onClose();
      await onImported(
        `Impor sukses: ${result.importedPeriods} bulan & ${result.importedTransactions} transaksi disimpan ke SQLite`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data impor ke SQLite lokal.');
    } finally {
      setBusy(false);
    }
  };

  const footerNode = preview ? (
    <div className="grid grid-cols-2 gap-2.5">
      <button
        type="button"
        disabled={busy}
        onClick={resetState}
        className="sb-btn rounded-2xl border disabled:opacity-50"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--ink-primary)',
        }}
      >
        Pilih File Lain
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={handleCommitImport}
        className="sb-btn sb-btn-primary rounded-2xl disabled:opacity-50"
      >
        {busy ? 'Mengimpor...' : `Impor ${preview.periods.length} Bulan`}
      </button>
    </div>
  ) : undefined;

  return (
    <BottomSheet
      open={open}
      onClose={handleClose}
      title="Impor Data Excel"
      subtitle="Format resmi multi-bulan & backfill ke SQLite lokal"
      headerIcon={
        <span
          className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
          style={{ backgroundColor: 'var(--status-savings-soft)', color: 'var(--status-savings)' }}
        >
          <FileSpreadsheet size={18} />
        </span>
      }
      footer={footerNode}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="space-y-3.5">
        {error && (
          <div
            className="rounded-2xl p-3 border flex items-start gap-2.5 text-xs leading-relaxed"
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
          <>
            <div
              className="rounded-2xl p-3.5 border text-xs leading-relaxed"
              style={{
                backgroundColor: 'var(--status-savings-soft)',
                borderColor: 'rgba(5, 150, 105, 0.2)',
                color: 'var(--ink-secondary)',
              }}
            >
              Gunakan <strong style={{ color: 'var(--ink-primary)' }}>Template Resmi Saku Bebas (.xlsx)</strong> untuk
              mengisi data banyak bulan sekaligus — termasuk bulan lampau (misalnya{' '}
              <strong style={{ color: 'var(--ink-primary)' }}>Januari, Februari, Maret</strong> meski sekarang bulan
              Desember). Semua data otomatis tersusun rapi di SQLite lokal.
            </div>

            <div className="space-y-2.5">
              {/* Step 1: Download official template */}
              <button
                type="button"
                disabled={busy}
                onClick={handleDownloadTemplate}
                className="sb-card sb-card-press w-full p-3.5 flex items-center gap-3 text-left cursor-pointer disabled:opacity-50"
              >
                <span
                  className="w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--status-savings-soft)', color: 'var(--status-savings)' }}
                >
                  <Download size={18} />
                </span>
                <div className="min-w-0">
                  <div className="text-[13px] font-extrabold">1. Unduh Template Resmi (.xlsx)</div>
                  <div className="text-[11px] leading-snug mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                    Berisi sheet Periode, Kantong, Transaksi &amp; contoh pengisian 3 bulan
                  </div>
                </div>
              </button>

              {/* Step 2: Upload filled template */}
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="sb-card sb-card-press w-full p-3.5 flex items-center gap-3 text-left cursor-pointer disabled:opacity-50"
                style={{ borderColor: 'rgba(5, 150, 105, 0.35)' }}
              >
                <span
                  className="w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--emerald-vault)', color: '#FFFFFF' }}
                >
                  <Upload size={18} />
                </span>
                <div className="min-w-0">
                  <div className="text-[13px] font-extrabold">
                    {busy ? 'Membaca file Excel...' : '2. Pilih File Excel untuk Diimpor'}
                  </div>
                  <div className="text-[11px] leading-snug mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                    Validasi otomatis &amp; pratinjau dulu sebelum disimpan ke SQLite
                  </div>
                </div>
              </button>
            </div>

            <p className="text-[11px] leading-relaxed px-0.5" style={{ color: 'var(--ink-secondary)' }}>
              Catatan: File laporan Excel versi lama atau tabel bebas tidak didukung agar struktur anggaran &amp; aturan
              anti-saldo-minus tetap akurat.
            </p>
          </>
        ) : (
          <>
            {/* File badge */}
            <div
              className="rounded-2xl px-3.5 py-2.5 border flex items-center gap-2.5"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
            >
              <CheckCircle2 size={16} className="shrink-0" style={{ color: 'var(--status-savings)' }} />
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">{fileName}</div>
                <div className="text-[10.5px]" style={{ color: 'var(--ink-secondary)' }}>
                  Format resmi terverifikasi — siap dimasukkan ke SQLite
                </div>
              </div>
            </div>

            {/* Summary KPIs */}
            <div className="grid grid-cols-3 gap-2">
              <div
                className="rounded-2xl p-2.5 border text-center"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="currency-num text-base font-extrabold" style={{ color: 'var(--status-savings)' }}>
                  {preview.periods.length}
                </div>
                <div className="text-[10.5px] font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                  Bulan
                </div>
              </div>
              <div
                className="rounded-2xl p-2.5 border text-center"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="currency-num text-base font-extrabold">{preview.totalPockets}</div>
                <div className="text-[10.5px] font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                  Kantong
                </div>
              </div>
              <div
                className="rounded-2xl p-2.5 border text-center"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="currency-num text-base font-extrabold">{preview.totalTransactions}</div>
                <div className="text-[10.5px] font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                  Transaksi
                </div>
              </div>
            </div>

            {/* Detected Months List */}
            <div className="space-y-1.5">
              <div
                className="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5"
                style={{ color: 'var(--ink-secondary)' }}
              >
                <Calendar size={12} /> Daftar Bulan Terdeteksi
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
                {preview.periods.map((p) => (
                  <div
                    key={p.period_key}
                    className="rounded-xl px-3 py-2 border flex items-center justify-between gap-2"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate">{p.display_label}</div>
                      <div className="text-[10.5px]" style={{ color: 'var(--ink-secondary)' }}>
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

            {/* Warnings if anti-saldo-minus adjusted any allocation */}
            {preview.warnings.length > 0 && (
              <div
                className="rounded-2xl p-3 border flex items-start gap-2 text-[11px] leading-relaxed"
                style={{
                  backgroundColor: 'var(--status-warning-soft)',
                  borderColor: 'rgba(217, 119, 6, 0.25)',
                  color: 'var(--status-warning)',
                }}
              >
                <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                <div className="space-y-1">
                  {preview.warnings.map((w, i) => (
                    <div key={i}>{w}</div>
                  ))}
                </div>
              </div>
            )}

            {/* Import Mode Selector */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--ink-secondary)' }}>
                Cara Impor ke Data Saat Ini
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMode('merge')}
                  className="rounded-2xl p-2.5 border text-left cursor-pointer transition-colors"
                  style={{
                    backgroundColor: mode === 'merge' ? 'var(--status-savings-soft)' : 'var(--bg-canvas)',
                    borderColor: mode === 'merge' ? 'var(--status-savings)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="text-xs font-extrabold">Gabungkan</div>
                  <div className="text-[10.5px] leading-snug mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                    Tambah bulan baru &amp; pertahankan data lama
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('replace_periods')}
                  className="rounded-2xl p-2.5 border text-left cursor-pointer transition-colors"
                  style={{
                    backgroundColor: mode === 'replace_periods' ? 'var(--status-savings-soft)' : 'var(--bg-canvas)',
                    borderColor: mode === 'replace_periods' ? 'var(--status-savings)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="text-xs font-extrabold">Ganti Bulan Sama</div>
                  <div className="text-[10.5px] leading-snug mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                    Timpa hanya bulan yang ada di Excel ini
                  </div>
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </BottomSheet>
  );
};
