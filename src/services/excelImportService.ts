import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type ExcelJS from 'exceljs';
import { v4 as uuidv4 } from 'uuid';

import { getDatabase } from '../db/database';
import type { BucketNatureCode, BudgetPeriod, Category, TransactionType } from '../types/budget';
import { getPeriodBounds } from '../utils/format';

import { sanitizeRupiahAmount } from './validators';

export type ExcelImportMode = 'merge' | 'replace_periods';

export interface ParsedImportPocket {
  period_key: string;
  name: string;
  bucket_nature_code: BucketNatureCode | null;
  allocated_amount: number;
  autoAdjusted?: boolean;
}

export interface ParsedImportTransaction {
  period_key: string;
  transaction_date: string;
  type: TransactionType;
  category_name: string | null;
  amount: number;
  note: string | null;
}

export interface ParsedImportPeriodSummary {
  period_key: string;
  display_label: string;
  planned_income: number;
  pocket_count: number;
  tx_count: number;
  total_expense: number;
  total_extra_income: number;
}

export interface ExcelImportPreview {
  periods: ParsedImportPeriodSummary[];
  pockets: ParsedImportPocket[];
  transactions: ParsedImportTransaction[];
  plannedIncomeByPeriod: Record<string, number>;
  totalPockets: number;
  totalTransactions: number;
  totalExpense: number;
  totalExtraIncome: number;
  autoAdjustedCount: number;
  warnings: string[];
}

export interface ExcelImportCommitResult {
  importedPeriods: number;
  importedTransactions: number;
  latestPeriodId: string;
  latestPeriodLabel: string;
}

const SHEET_PERIODE = 'Periode';
const SHEET_KANTONG = 'Kantong';
const SHEET_TRANSAKSI = 'Transaksi';
const SHEET_PANDUAN = 'Panduan';

const PALETTE = {
  emeraldVault: 'FF062C20',
  emeraldMid: 'FF0B4331',
  emeraldSoft: 'FFECFDF5',
  cream: 'FFFAF9F6',
  white: 'FFFFFFFF',
  border: 'FFE2E8F0',
  ink: 'FF181B24',
  inkMuted: 'FF64748B',
};

const CURRENCY_FMT = '"Rp "#,##0;-"Rp "#,##0;"Rp 0"';

const NATURE_DEFAULTS: Record<BucketNatureCode, { color: string; icon: string }> = {
  SAVINGS: { color: '#10B981', icon: 'piggy' },
  SOCIAL: { color: '#7C3AED', icon: 'heart' },
  NEEDS: { color: '#2563EB', icon: 'home' },
  WANTS: { color: '#D97706', icon: 'coffee' },
};

function unwrapCellValue(val: unknown): unknown {
  if (val === null || val === undefined) return '';
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if ('result' in obj && obj.result !== undefined) return obj.result;
    if ('richText' in obj && Array.isArray(obj.richText)) {
      return obj.richText.map((part) => String((part as { text?: string }).text ?? '')).join('');
    }
    if ('text' in obj && typeof obj.text === 'string') return obj.text;
  }
  return val;
}

function parseCellString(val: unknown): string {
  const raw = unwrapCellValue(val);
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const y = raw.getUTCFullYear();
    const m = String(raw.getUTCMonth() + 1).padStart(2, '0');
    const d = String(raw.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return String(raw ?? '').trim();
}

function parseCellAmount(val: unknown): number {
  const raw = unwrapCellValue(val);
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.round(Math.abs(raw));
  }
  const str = String(raw ?? '').trim();
  if (!str) return 0;
  // Strip trailing decimal cents like ",00" or ".00" (1-2 decimal digits) while keeping thousand separators (".000" / ",000")
  const withoutDecimals = str.replace(/[.,]\d{1,2}$/, '');
  // Support Indonesian "Rp 1.500.000", "1,500,000", or plain "1500000"
  const cleaned = withoutDecimals.replace(/[^0-9-]/g, '');
  if (!cleaned) return 0;
  const parsed = Number.parseInt(cleaned, 10);
  return Number.isSafeInteger(parsed) ? Math.abs(parsed) : 0;
}

function parsePeriodKeyCell(val: unknown): string | null {
  const raw = unwrapCellValue(val);
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const y = raw.getUTCFullYear();
    const m = String(raw.getUTCMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }
  const str = String(raw ?? '').trim();
  if (!str) return null;

  // YYYY-MM or YYYY/MM or YYYY-MM-DD
  const isoMatch = /^(\d{4})[-/](\d{1,2})(?:[-/]\d{1,2})?$/.exec(str);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    if (year >= 2000 && year <= 2100 && month >= 1 && month <= 12) {
      return `${year}-${String(month).padStart(2, '0')}`;
    }
  }

  // MM/YYYY or MM-YYYY
  const myMatch = /^(\d{1,2})[-/](\d{4})$/.exec(str);
  if (myMatch) {
    const month = Number(myMatch[1]);
    const year = Number(myMatch[2]);
    if (year >= 2000 && year <= 2100 && month >= 1 && month <= 12) {
      return `${year}-${String(month).padStart(2, '0')}`;
    }
  }

  return null;
}

function parseIsoDateCell(val: unknown): string | null {
  const raw = unwrapCellValue(val);
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const y = raw.getUTCFullYear();
    const m = String(raw.getUTCMonth() + 1).padStart(2, '0');
    const d = String(raw.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof raw === 'number' && raw > 25000 && raw < 80000) {
    // Excel serial date (epoch 1899-12-30)
    const ms = Math.round((raw - 25569) * 86400 * 1000);
    const dt = new Date(ms);
    if (!Number.isNaN(dt.getTime())) {
      const y = dt.getUTCFullYear();
      const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
      const d = String(dt.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }

  const str = String(raw ?? '').trim();
  if (!str) return null;

  // YYYY-MM-DD or YYYY/MM/DD
  const ymd = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(str);
  if (ymd) {
    const y = Number(ymd[1]);
    const m = Number(ymd[2]);
    const d = Number(ymd[3]);
    if (y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(str);
  if (dmy) {
    const d = Number(dmy[1]);
    const m = Number(dmy[2]);
    const y = Number(dmy[3]);
    if (y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }

  return null;
}

function parseBucketNature(raw: string): BucketNatureCode | null {
  const s = raw.trim().toLowerCase();
  if (!s || s === 'bebas' || s === '-' || s.includes('tidak diklasifikasi')) return null;
  if (s.includes('simpan') || s.includes('tabung') || s === 'savings') return 'SAVINGS';
  if (s.includes('sosial') || s.includes('keluarga') || s === 'social') return 'SOCIAL';
  if (s.includes('keingin') || s.includes('gaya hidup') || s === 'wants') return 'WANTS';
  if (s.includes('kebutuhan') || s.includes('wajib') || s.includes('pokok') || s === 'needs') return 'NEEDS';
  return null;
}

function parseTransactionType(raw: string): TransactionType | null {
  const s = raw.trim().toLowerCase();
  if (!s) return null;
  if (s.includes('masuk') || s === 'income' || s === 'in') return 'INCOME';
  if (s.includes('luar') || s.includes('keluar') || s === 'expense' || s === 'out') return 'EXPENSE';
  return null;
}

async function blobToBase64(blob: Blob): Promise<string> {
  const arrayBuffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function findHeaderRowIndex(ws: ExcelJS.Worksheet, expectedFirstColPrefix: string): number {
  const limit = Math.min(ws.rowCount, 8);
  const needle = expectedFirstColPrefix.toLowerCase();
  for (let r = 1; r <= limit; r++) {
    const c1 = parseCellString(ws.getRow(r).getCell(1).value).toLowerCase();
    if (c1.startsWith(needle)) return r;
  }
  return -1;
}

export const excelImportService = {
  /**
   * Generates the official Saku Bebas multi-month Excel import template (.xlsx)
   * with 4 structured sheets: Periode, Kantong, Transaksi, and Panduan.
   */
  async buildTemplateWorkbookBlob(): Promise<{ blob: Blob; fileName: string }> {
    const excelMod = await import('exceljs');
    const WorkbookCtor = (excelMod.default?.Workbook ?? excelMod.Workbook) as typeof ExcelJS.Workbook;
    const workbook = new WorkbookCtor();
    workbook.creator = 'Saku Bebas';
    workbook.subject = 'SakuBebasImportTemplate v1';
    workbook.created = new Date();

    const thinBorder: Partial<ExcelJS.Borders> = {
      top: { style: 'thin', color: { argb: PALETTE.border } },
      bottom: { style: 'thin', color: { argb: PALETTE.border } },
      left: { style: 'thin', color: { argb: PALETTE.border } },
      right: { style: 'thin', color: { argb: PALETTE.border } },
    };

    const styleBanner = (ws: ExcelJS.Worksheet, title: string, subtitle: string, endCol: string) => {
      ws.mergeCells(`A1:${endCol}1`);
      const c1 = ws.getCell('A1');
      c1.value = title;
      c1.font = { name: 'Calibri', size: 12, bold: true, color: { argb: PALETTE.white } };
      c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.emeraldVault } };
      c1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      ws.getRow(1).height = 28;

      ws.mergeCells(`A2:${endCol}2`);
      const c2 = ws.getCell('A2');
      c2.value = subtitle;
      c2.font = { name: 'Calibri', size: 10, color: { argb: PALETTE.white } };
      c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.emeraldMid } };
      c2.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      ws.getRow(2).height = 21;
    };

    const styleHeader = (row: ExcelJS.Row, colCount: number, aligns: ('left' | 'center' | 'right')[]) => {
      row.height = 24;
      for (let i = 1; i <= colCount; i++) {
        const cell = row.getCell(i);
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: PALETTE.emeraldVault } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.emeraldSoft } };
        cell.alignment = { vertical: 'middle', horizontal: aligns[i - 1] ?? 'left' };
        cell.border = thinBorder;
      }
    };

    // ==================== SHEET 1: PERIODE ====================
    const wsPeriode = workbook.addWorksheet(SHEET_PERIODE, {
      properties: { tabColor: { argb: '062C20' } },
      views: [{ state: 'frozen', ySplit: 3 }],
    });
    wsPeriode.columns = [{ width: 20 }, { width: 26 }];
    styleBanner(
      wsPeriode,
      'SAKU BEBAS — TEMPLATE IMPOR PERIODE & PEMASUKAN (v1)',
      'Isi sebanyak mungkin bulan (termasuk bulan lampau/backfill, mis. 2026-01, 2026-02, 2026-03).',
      'B',
    );
    styleHeader(wsPeriode.addRow(['Bulan (YYYY-MM)', 'Pemasukan Bulanan (Rp)']), 2, ['center', 'right']);

    const samplePeriods: [string, number][] = [
      ['2026-01', 8_000_000],
      ['2026-02', 8_000_000],
      ['2026-03', 8_500_000],
    ];
    samplePeriods.forEach(([pk, inc], idx) => {
      const r = wsPeriode.addRow([pk, inc]);
      const bg = idx % 2 === 1 ? PALETTE.cream : PALETTE.white;
      r.getCell(1).alignment = { horizontal: 'center' };
      r.getCell(1).numFmt = '@';
      r.getCell(2).alignment = { horizontal: 'right' };
      r.getCell(2).numFmt = CURRENCY_FMT;
      for (let i = 1; i <= 2; i++) {
        r.getCell(i).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
        r.getCell(i).border = thinBorder;
      }
    });

    // ==================== SHEET 2: KANTONG ====================
    const wsKantong = workbook.addWorksheet(SHEET_KANTONG, {
      properties: { tabColor: { argb: '0B4331' } },
      views: [{ state: 'frozen', ySplit: 3 }],
    });
    wsKantong.columns = [{ width: 20 }, { width: 28 }, { width: 22 }, { width: 22 }];
    styleBanner(
      wsKantong,
      'SAKU BEBAS — TEMPLATE IMPOR KANTONG ANGGARAN (v1)',
      'Kelompok: Kebutuhan Wajib | Simpanan | Keinginan | Sosial & Keluarga | Bebas.',
      'D',
    );
    styleHeader(wsKantong.addRow(['Bulan (YYYY-MM)', 'Nama Kantong', 'Kelompok', 'Dialokasikan (Rp)']), 4, [
      'center',
      'left',
      'left',
      'right',
    ]);

    const samplePockets: [string, string, string, number][] = [
      ['2026-01', 'Tabungan & Investasi', 'Simpanan', 1_600_000],
      ['2026-01', 'Kos & Tagihan Rutin', 'Kebutuhan Wajib', 2_400_000],
      ['2026-01', 'Makan & Transport', 'Kebutuhan Wajib', 2_200_000],
      ['2026-01', 'Kopi & Nongkrong', 'Keinginan', 800_000],
      ['2026-01', 'Dana Sosial & Orang Tua', 'Sosial & Keluarga', 1_000_000],
      ['2026-02', 'Tabungan & Investasi', 'Simpanan', 1_600_000],
      ['2026-02', 'Kos & Tagihan Rutin', 'Kebutuhan Wajib', 2_400_000],
      ['2026-02', 'Makan & Transport', 'Kebutuhan Wajib', 2_200_000],
      ['2026-03', 'Tabungan & Investasi', 'Simpanan', 2_000_000],
      ['2026-03', 'Makan & Transport', 'Kebutuhan Wajib', 2_500_000],
    ];
    samplePockets.forEach(([pk, name, group, alloc], idx) => {
      const r = wsKantong.addRow([pk, name, group, alloc]);
      const bg = idx % 2 === 1 ? PALETTE.cream : PALETTE.white;
      r.getCell(1).alignment = { horizontal: 'center' };
      r.getCell(1).numFmt = '@';
      r.getCell(4).alignment = { horizontal: 'right' };
      r.getCell(4).numFmt = CURRENCY_FMT;
      for (let i = 1; i <= 4; i++) {
        r.getCell(i).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
        r.getCell(i).border = thinBorder;
      }
    });

    // ==================== SHEET 3: TRANSAKSI ====================
    const wsTx = workbook.addWorksheet(SHEET_TRANSAKSI, {
      properties: { tabColor: { argb: '059669' } },
      views: [{ state: 'frozen', ySplit: 3 }],
    });
    wsTx.columns = [{ width: 20 }, { width: 16 }, { width: 26 }, { width: 20 }, { width: 34 }];
    styleBanner(
      wsTx,
      'SAKU BEBAS — TEMPLATE IMPOR DAFTAR TRANSAKSI (v1)',
      'Tipe: Pengeluaran (wajib isi Nama Kantong) atau Pemasukan (kosongkan Nama Kantong).',
      'E',
    );
    styleHeader(wsTx.addRow(['Tanggal (YYYY-MM-DD)', 'Tipe', 'Nama Kantong', 'Nominal (Rp)', 'Keterangan']), 5, [
      'center',
      'center',
      'left',
      'right',
      'left',
    ]);

    const sampleTxs: [string, string, string, number, string][] = [
      ['2026-01-02', 'Pengeluaran', 'Tabungan & Investasi', 1_200_000, 'Sisihkan Tabungan Januari'],
      ['2026-01-04', 'Pengeluaran', 'Kos & Tagihan Rutin', 2_200_000, 'Bayar Kos + Listrik'],
      ['2026-01-12', 'Pengeluaran', 'Makan & Transport', 1_400_000, 'Makan & Transport Harian'],
      ['2026-01-20', 'Pemasukan', '', 1_000_000, 'Bonus Proyek Januari'],
      ['2026-02-03', 'Pengeluaran', 'Tabungan & Investasi', 1_500_000, 'Sisihkan Tabungan Februari'],
      ['2026-02-05', 'Pengeluaran', 'Kos & Tagihan Rutin', 2_200_000, 'Bayar Kos Februari'],
      ['2026-02-14', 'Pengeluaran', 'Makan & Transport', 1_650_000, 'Belanja & Makan Februari'],
      ['2026-03-02', 'Pengeluaran', 'Tabungan & Investasi', 1_800_000, 'Reksadana & Tabungan Maret'],
      ['2026-03-10', 'Pengeluaran', 'Makan & Transport', 1_500_000, 'Kebutuhan Makan Maret'],
    ];
    sampleTxs.forEach(([dt, type, cat, amt, note], idx) => {
      const r = wsTx.addRow([dt, type, cat, amt, note]);
      const bg = idx % 2 === 1 ? PALETTE.cream : PALETTE.white;
      r.getCell(1).alignment = { horizontal: 'center' };
      r.getCell(1).numFmt = '@';
      r.getCell(2).alignment = { horizontal: 'center' };
      r.getCell(4).alignment = { horizontal: 'right' };
      r.getCell(4).numFmt = CURRENCY_FMT;
      for (let i = 1; i <= 5; i++) {
        r.getCell(i).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
        r.getCell(i).border = thinBorder;
      }
    });

    // ==================== SHEET 4: PANDUAN ====================
    const wsGuide = workbook.addWorksheet(SHEET_PANDUAN, {
      properties: { tabColor: { argb: '64748B' } },
    });
    wsGuide.columns = [{ width: 24 }, { width: 72 }];
    styleBanner(
      wsGuide,
      'PANDUAN PENGISIAN TEMPLATE IMPOR SAKU BEBAS',
      'Ikuti aturan singkat di bawah agar impor banyak bulan berjalan mulus 100% offline.',
      'B',
    );
    const guideRows: [string, string][] = [
      [
        '1. Multi-Bulan / Backfill',
        'Anda bebas memasukkan banyak bulan sekaligus (mis. 2026-01, 2026-02, 2026-03) walaupun sekarang bulan Desember.',
      ],
      [
        '2. Sheet "Periode"',
        'Isi kolom Bulan dengan format YYYY-MM (contoh: 2026-01) dan Pemasukan Bulanan berupa angka tanpa titik/koma atau format Rupiah.',
      ],
      [
        '3. Sheet "Kantong"',
        'Isi daftar kantong per bulan. Nama kantong yang sama di bulan berbeda otomatis disatukan dengan rapi di database SQLite.',
      ],
      ['4. Pilihan Kelompok', 'Isi salah satu: Kebutuhan Wajib, Simpanan, Keinginan, Sosial & Keluarga, atau Bebas.'],
      [
        '5. Sheet "Transaksi"',
        'Tanggal pakai YYYY-MM-DD (atau format tanggal Excel). Tipe: "Pengeluaran" (wajib isi Nama Kantong) atau "Pemasukan" (kosongkan Nama Kantong).',
      ],
      [
        '6. Anti-Saldo-Minus',
        'Jika total pengeluaran kantong melebihi alokasi di Sheet Kantong, Saku Bebas otomatis menyesuaikan alokasi minimal sesuai pengeluaran agar saldo tetap tidak minus.',
      ],
      [
        '7. Hapus Baris Contoh',
        'Ganti atau hapus baris contoh di Sheet Periode, Kantong, dan Transaksi sebelum mengimpor data asli Anda.',
      ],
    ];
    guideRows.forEach(([k, v], idx) => {
      const r = wsGuide.addRow([k, v]);
      r.height = 26;
      const bg = idx % 2 === 1 ? PALETTE.cream : PALETTE.white;
      r.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: PALETTE.emeraldVault } };
      r.getCell(2).font = { name: 'Calibri', size: 10, color: { argb: PALETTE.ink } };
      r.getCell(2).alignment = { wrapText: true, vertical: 'middle' };
      r.getCell(1).alignment = { vertical: 'middle' };
      for (let i = 1; i <= 2; i++) {
        r.getCell(i).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
        r.getCell(i).border = thinBorder;
      }
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    return { blob, fileName: 'Template-Impor-SakuBebas.xlsx' };
  },

  async downloadOrShareTemplate(): Promise<string> {
    const { blob, fileName } = await this.buildTemplateWorkbookBlob();
    if (Capacitor.isNativePlatform()) {
      const base64Data = await blobToBase64(blob);
      const saved = await Filesystem.writeFile({
        path: fileName,
        data: base64Data,
        directory: Directory.Cache,
      });
      await Share.share({
        title: 'Template Impor Excel Saku Bebas',
        text: 'Template resmi impor multi-bulan Saku Bebas (.xlsx)',
        url: saved.uri,
        dialogTitle: 'Simpan / Bagikan Template Excel',
      });
      return fileName;
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return fileName;
  },

  /**
   * Parses and strictly validates an uploaded official Saku Bebas Excel template (.xlsx).
   * Supports multi-month backfill and automatically reconciles pocket allocations for anti-saldo-minus.
   */
  async parseExcelImportBuffer(buffer: ArrayBuffer): Promise<ExcelImportPreview> {
    const excelMod = await import('exceljs');
    const WorkbookCtor = (excelMod.default?.Workbook ?? excelMod.Workbook) as typeof ExcelJS.Workbook;
    const workbook = new WorkbookCtor();

    try {
      await workbook.xlsx.load(buffer);
    } catch {
      throw new Error('File tidak dapat dibaca sebagai dokumen Excel (.xlsx) yang valid.');
    }

    const wsPeriode = workbook.getWorksheet(SHEET_PERIODE);
    const wsKantong = workbook.getWorksheet(SHEET_KANTONG);
    const wsTx = workbook.getWorksheet(SHEET_TRANSAKSI);

    if (!wsPeriode && !wsKantong && !wsTx) {
      throw new Error(
        'Format file Excel tidak sesuai template resmi Saku Bebas (sheet Periode / Kantong / Transaksi tidak ditemukan). Silakan unduh Template Excel terlebih dahulu.',
      );
    }

    const plannedIncomeByPeriod: Record<string, number> = {};
    const pocketMap = new Map<string, ParsedImportPocket>(); // key: `${period_key}::${name.toLowerCase()}`
    const transactions: ParsedImportTransaction[] = [];
    const warnings: string[] = [];

    // 1. Parse Sheet Periode
    if (wsPeriode) {
      const headerRow = findHeaderRowIndex(wsPeriode, 'bulan');
      if (headerRow === -1) {
        throw new Error('Header sheet "Periode" tidak sesuai template resmi (kolom A harus "Bulan (YYYY-MM)").');
      }
      for (let r = headerRow + 1; r <= wsPeriode.rowCount; r++) {
        const row = wsPeriode.getRow(r);
        const rawMonth = parseCellString(row.getCell(1).value);
        const rawIncome = parseCellString(row.getCell(2).value);
        if (!rawMonth && !rawIncome) continue;

        const periodKey = parsePeriodKeyCell(row.getCell(1).value);
        if (!periodKey) {
          throw new Error(`Sheet "Periode" baris ${r}: format Bulan "${rawMonth}" harus YYYY-MM (contoh: 2026-01).`);
        }
        const income = sanitizeRupiahAmount(parseCellAmount(row.getCell(2).value), true);
        plannedIncomeByPeriod[periodKey] = income;
      }
    }

    // 2. Parse Sheet Kantong
    if (wsKantong) {
      const headerRow = findHeaderRowIndex(wsKantong, 'bulan');
      if (headerRow === -1) {
        throw new Error('Header sheet "Kantong" tidak sesuai template resmi (kolom A harus "Bulan (YYYY-MM)").');
      }
      for (let r = headerRow + 1; r <= wsKantong.rowCount; r++) {
        const row = wsKantong.getRow(r);
        const rawMonth = parseCellString(row.getCell(1).value);
        const name = parseCellString(row.getCell(2).value);
        const rawGroup = parseCellString(row.getCell(3).value);
        const rawAlloc = parseCellString(row.getCell(4).value);
        if (!rawMonth && !name && !rawGroup && !rawAlloc) continue;

        const periodKey = parsePeriodKeyCell(row.getCell(1).value);
        if (!periodKey) {
          throw new Error(`Sheet "Kantong" baris ${r}: format Bulan "${rawMonth}" harus YYYY-MM (contoh: 2026-01).`);
        }
        if (!name) {
          throw new Error(`Sheet "Kantong" baris ${r}: Nama Kantong wajib diisi.`);
        }
        const allocated = sanitizeRupiahAmount(parseCellAmount(row.getCell(4).value), true);
        const nature = parseBucketNature(rawGroup);

        const mapKey = `${periodKey}::${name.toLowerCase()}`;
        pocketMap.set(mapKey, {
          period_key: periodKey,
          name,
          bucket_nature_code: nature,
          allocated_amount: allocated,
        });
        if (!(periodKey in plannedIncomeByPeriod)) {
          plannedIncomeByPeriod[periodKey] = 0;
        }
      }
    }

    // 3. Parse Sheet Transaksi
    if (wsTx) {
      const headerRow = findHeaderRowIndex(wsTx, 'tanggal');
      if (headerRow === -1) {
        throw new Error('Header sheet "Transaksi" tidak sesuai template resmi (kolom A harus "Tanggal (YYYY-MM-DD)").');
      }
      for (let r = headerRow + 1; r <= wsTx.rowCount; r++) {
        const row = wsTx.getRow(r);
        const rawDate = parseCellString(row.getCell(1).value);
        const rawType = parseCellString(row.getCell(2).value);
        const catName = parseCellString(row.getCell(3).value);
        const rawAmt = parseCellString(row.getCell(4).value);
        const note = parseCellString(row.getCell(5).value);
        if (!rawDate && !rawType && !catName && !rawAmt && !note) continue;

        const isoDate = parseIsoDateCell(row.getCell(1).value);
        if (!isoDate) {
          throw new Error(
            `Sheet "Transaksi" baris ${r}: format Tanggal "${rawDate}" tidak valid (gunakan YYYY-MM-DD).`,
          );
        }
        const txType = parseTransactionType(rawType);
        if (!txType) {
          throw new Error(`Sheet "Transaksi" baris ${r}: Tipe "${rawType}" harus "Pengeluaran" atau "Pemasukan".`);
        }
        const amount = parseCellAmount(row.getCell(4).value);
        if (amount <= 0) {
          throw new Error(`Sheet "Transaksi" baris ${r}: Nominal harus lebih dari Rp 0.`);
        }
        if (txType === 'EXPENSE' && !catName) {
          throw new Error(`Sheet "Transaksi" baris ${r}: Nama Kantong wajib diisi untuk transaksi Pengeluaran.`);
        }

        const periodKey = isoDate.slice(0, 7);
        if (!(periodKey in plannedIncomeByPeriod)) {
          plannedIncomeByPeriod[periodKey] = 0;
        }

        transactions.push({
          period_key: periodKey,
          transaction_date: isoDate,
          type: txType,
          category_name: txType === 'EXPENSE' ? catName : null,
          amount: sanitizeRupiahAmount(amount, false),
          note: note || null,
        });
      }
    }

    const periodKeys = Object.keys(plannedIncomeByPeriod).sort((a, b) => a.localeCompare(b));
    if (periodKeys.length === 0) {
      throw new Error('File Excel kosong — belum ada data periode, kantong, atau transaksi untuk diimpor.');
    }

    // 4. Anti-Saldo-Minus Reconciliation per (period_key, pocketName)
    const expenseByPocket = new Map<string, { period_key: string; name: string; total: number }>();
    for (const tx of transactions) {
      if (tx.type === 'EXPENSE' && tx.category_name) {
        const key = `${tx.period_key}::${tx.category_name.toLowerCase()}`;
        const prev = expenseByPocket.get(key);
        if (prev) {
          prev.total += tx.amount;
        } else {
          expenseByPocket.set(key, { period_key: tx.period_key, name: tx.category_name, total: tx.amount });
        }
      }
    }

    let autoAdjustedCount = 0;
    for (const [key, entry] of expenseByPocket.entries()) {
      const existing = pocketMap.get(key);
      if (!existing) {
        pocketMap.set(key, {
          period_key: entry.period_key,
          name: entry.name,
          bucket_nature_code: null,
          allocated_amount: entry.total,
          autoAdjusted: true,
        });
        autoAdjustedCount += 1;
      } else if (existing.allocated_amount < entry.total) {
        existing.allocated_amount = entry.total;
        existing.autoAdjusted = true;
        autoAdjustedCount += 1;
      }
    }

    if (autoAdjustedCount > 0) {
      warnings.push(
        `${autoAdjustedCount} kantong otomatis disesuaikan/dibuatkan alokasinya minimal sebesar total pengeluaran agar tetap anti-saldo-minus.`,
      );
    }

    const pockets = Array.from(pocketMap.values());
    let inferredIncomePeriods = 0;
    const periods: ParsedImportPeriodSummary[] = periodKeys.map((pk) => {
      const bounds = getPeriodBounds(pk);
      const pPockets = pockets.filter((p) => p.period_key === pk);
      const pTxs = transactions.filter((t) => t.period_key === pk);
      const totalAllocated = pPockets.reduce((s, p) => s + p.allocated_amount, 0);
      const totalExpense = pTxs.filter((t) => t.type === 'EXPENSE').reduce((s, t) => s + t.amount, 0);
      const totalExtraIncome = pTxs.filter((t) => t.type === 'INCOME').reduce((s, t) => s + t.amount, 0);

      let plannedIncome = plannedIncomeByPeriod[pk] ?? 0;
      if (plannedIncome === 0 && totalAllocated > 0) {
        plannedIncome = totalAllocated;
        plannedIncomeByPeriod[pk] = totalAllocated;
        inferredIncomePeriods += 1;
      }

      return {
        period_key: pk,
        display_label: bounds.displayLabel,
        planned_income: plannedIncome,
        pocket_count: pPockets.length,
        tx_count: pTxs.length,
        total_expense: totalExpense,
        total_extra_income: totalExtraIncome,
      };
    });

    if (inferredIncomePeriods > 0) {
      warnings.push(
        `Pemasukan bulanan untuk ${inferredIncomePeriods} bulan yang tidak tercantum di Sheet "Periode" otomatis disamakan dengan total alokasi kantong.`,
      );
    }

    const totalExpense = periods.reduce((s, p) => s + p.total_expense, 0);
    const totalExtraIncome = periods.reduce((s, p) => s + p.total_extra_income, 0);

    return {
      periods,
      pockets,
      transactions,
      plannedIncomeByPeriod,
      totalPockets: pockets.length,
      totalTransactions: transactions.length,
      totalExpense,
      totalExtraIncome,
      autoAdjustedCount,
      warnings,
    };
  },

  /**
   * Commits a validated ExcelImportPreview atomically into local SQLite.
   * Works for single or multi-month backfill periods (e.g. Jan, Feb, Mar while active is Dec).
   */
  async commitExcelImport(
    preview: ExcelImportPreview,
    mode: ExcelImportMode = 'merge',
  ): Promise<ExcelImportCommitResult> {
    const db = await getDatabase();
    let latestPeriodId = '';
    let latestPeriodKey = '';

    await db.transaction(async () => {
      // Load existing categories keyed by lowercase name for clean cross-month reuse
      const existingCats = await db.query<Category>('SELECT * FROM categories WHERE deleted_at IS NULL');
      const catIdByLowerName = new Map<string, string>();
      let maxSort = 0;
      for (const c of existingCats) {
        catIdByLowerName.set(c.name.trim().toLowerCase(), c.id);
        if (Number(c.sort_order) > maxSort) maxSort = Number(c.sort_order);
      }

      const ensureCategoryId = async (name: string, nature: BucketNatureCode | null): Promise<string> => {
        const lower = name.trim().toLowerCase();
        const existingId = catIdByLowerName.get(lower);
        if (existingId) {
          // Ensure it is unarchived so imported period pockets appear cleanly
          await db.run(`UPDATE categories SET is_archived = 0, updated_at = datetime('now') WHERE id = ?`, [
            existingId,
          ]);
          return existingId;
        }

        const newId = uuidv4();
        maxSort += 1;
        const defaults = nature ? NATURE_DEFAULTS[nature] : { color: '#0891B2', icon: 'wallet' };
        await db.run(
          `INSERT INTO categories (id, name, icon, color_hex, bucket_nature_code, sort_order, is_archived)
           VALUES (?, ?, ?, ?, ?, ?, 0)`,
          [newId, name.trim(), defaults.icon, defaults.color, nature, maxSort],
        );
        catIdByLowerName.set(lower, newId);
        return newId;
      };

      // Upsert each imported period
      const periodIdByKey = new Map<string, string>();
      for (const pSummary of preview.periods) {
        const pk = pSummary.period_key;
        const bounds = getPeriodBounds(pk);
        const existingPeriod = await db.query<BudgetPeriod>('SELECT * FROM budget_periods WHERE period_key = ?', [pk]);

        let periodId: string;
        if (existingPeriod[0]) {
          periodId = existingPeriod[0].id;
          if (mode === 'replace_periods') {
            await db.run(
              'DELETE FROM transaction_tags WHERE transaction_id IN (SELECT id FROM transactions WHERE period_id = ?)',
              [periodId],
            );
            await db.run('DELETE FROM transactions WHERE period_id = ?', [periodId]);
            await db.run('DELETE FROM category_budgets WHERE period_id = ?', [periodId]);
            await db.run(`UPDATE budget_periods SET planned_income = ?, updated_at = datetime('now') WHERE id = ?`, [
              pSummary.planned_income,
              periodId,
            ]);
          } else if (pSummary.planned_income > 0) {
            await db.run(`UPDATE budget_periods SET planned_income = ?, updated_at = datetime('now') WHERE id = ?`, [
              pSummary.planned_income,
              periodId,
            ]);
          }
        } else {
          periodId = uuidv4();
          await db.run(
            `INSERT INTO budget_periods (id, period_key, start_date, end_date, planned_income, starter_pack_id, currency_code)
             VALUES (?, ?, ?, ?, ?, 'pack_custom', 'IDR')`,
            [periodId, pk, bounds.startDate, bounds.endDate, pSummary.planned_income],
          );
        }

        periodIdByKey.set(pk, periodId);
        if (!latestPeriodKey || pk > latestPeriodKey) {
          latestPeriodKey = pk;
          latestPeriodId = periodId;
        }
      }

      // Upsert pockets & allocations per period
      for (const pocket of preview.pockets) {
        const periodId = periodIdByKey.get(pocket.period_key);
        if (!periodId) continue;
        const catId = await ensureCategoryId(pocket.name, pocket.bucket_nature_code);

        if (mode === 'merge') {
          // Ensure existing + imported expenses never exceed allocation
          const existingBudget = await db.query<{ allocated_amount: number }>(
            'SELECT allocated_amount FROM category_budgets WHERE period_id = ? AND category_id = ?',
            [periodId, catId],
          );
          const existingSpent = await db.query<{ spent: number }>(
            `SELECT COALESCE(SUM(amount), 0) AS spent FROM transactions
             WHERE period_id = ? AND category_id = ? AND type = 'EXPENSE' AND deleted_at IS NULL`,
            [periodId, catId],
          );
          const importedSpentForPocket = preview.transactions
            .filter(
              (t) =>
                t.period_key === pocket.period_key &&
                t.type === 'EXPENSE' &&
                t.category_name?.toLowerCase() === pocket.name.toLowerCase(),
            )
            .reduce((s, t) => s + t.amount, 0);

          const minSafeAlloc = Number(existingSpent[0]?.spent ?? 0) + importedSpentForPocket;
          const finalAlloc = Math.max(
            Number(existingBudget[0]?.allocated_amount ?? 0),
            pocket.allocated_amount,
            minSafeAlloc,
          );

          await db.run(
            `INSERT INTO category_budgets (id, period_id, category_id, allocated_amount)
             VALUES (?, ?, ?, ?)
             ON CONFLICT(period_id, category_id) DO UPDATE SET allocated_amount = excluded.allocated_amount, updated_at = datetime('now')`,
            [uuidv4(), periodId, catId, finalAlloc],
          );
        } else {
          await db.run(
            `INSERT INTO category_budgets (id, period_id, category_id, allocated_amount)
             VALUES (?, ?, ?, ?)
             ON CONFLICT(period_id, category_id) DO UPDATE SET allocated_amount = excluded.allocated_amount, updated_at = datetime('now')`,
            [uuidv4(), periodId, catId, pocket.allocated_amount],
          );
        }
      }

      // Insert transactions
      for (const tx of preview.transactions) {
        const periodId = periodIdByKey.get(tx.period_key);
        if (!periodId) continue;
        const catId = tx.type === 'EXPENSE' && tx.category_name ? await ensureCategoryId(tx.category_name, null) : null;

        await db.run(
          `INSERT INTO transactions (id, period_id, category_id, type, amount, transaction_date, note)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [uuidv4(), periodId, catId, tx.type, tx.amount, tx.transaction_date, tx.note],
        );
      }

      // Mark app ready & activate latest imported period
      const settingPairs: [string, string][] = [
        ['has_completed_onboarding', '1'],
        ['is_dummy_data', '0'],
      ];
      if (latestPeriodId) {
        settingPairs.push(['active_period_id', latestPeriodId]);
      }
      for (const [k, v] of settingPairs) {
        await db.run(
          `INSERT INTO app_settings (key, value, updated_at)
           VALUES (?, ?, datetime('now'))
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
          [k, v],
        );
      }
    });

    const latestBounds = getPeriodBounds(latestPeriodKey);
    return {
      importedPeriods: preview.periods.length,
      importedTransactions: preview.transactions.length,
      latestPeriodId,
      latestPeriodLabel: latestBounds.displayLabel,
    };
  },
};
