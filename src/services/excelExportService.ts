import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { CellObject, Row, Sheet, SheetData } from 'write-excel-file/universal';

import type {
  ActualCashflow,
  CategoryCardStatus,
  NatureBreakdownItem,
  PeriodDashboard,
  ReallocationLogItem,
  TransactionListItem,
} from '../types/budget';
import { getPeriodBounds } from '../utils/format';

import { budgetService } from './budgetService';

const CURRENCY_FORMAT = '"Rp "#,##0;-"Rp "#,##0;"Rp 0"';
const SIGNED_CURRENCY_FORMAT = '+"Rp "#,##0;-"Rp "#,##0;"Rp 0"';
const PERCENT_FORMAT = '0"%"';

const COLORS = {
  obsidian: '#181B24',
  indigo: '#4338CA',
  indigoSoft: '#EEF2FF',
  white: '#FFFFFF',
  paper: '#FAF9F6',
  paperMuted: '#F3F2ED',
  border: '#E7E5E0',
  ink: '#181B24',
  inkMuted: '#64748B',
  emerald: '#059669',
  emeraldSoft: '#ECFDF5',
  amber: '#D97706',
  amberSoft: '#FFFBEB',
  rose: '#E11D48',
  roseSoft: '#FFF1F2',
};

const BORDER_THIN = {
  borderColor: COLORS.border,
  borderStyle: 'thin' as const,
};

function bannerRow(title: string, span: number): Row {
  return [
    {
      value: title,
      type: String,
      fontWeight: 'bold',
      fontSize: 13,
      textColor: COLORS.white,
      backgroundColor: COLORS.obsidian,
      align: 'left',
      alignVertical: 'center',
      height: 30,
      columnSpan: span,
    },
  ];
}

function subtitleRow(subtitle: string, span: number): Row {
  return [
    {
      value: subtitle,
      type: String,
      fontSize: 10,
      textColor: COLORS.inkMuted,
      backgroundColor: COLORS.paperMuted,
      align: 'left',
      alignVertical: 'center',
      height: 22,
      columnSpan: span,
    },
  ];
}

function sectionHeaderRow(title: string, span: number): Row {
  return [
    {
      value: title,
      type: String,
      fontWeight: 'bold',
      fontSize: 11,
      textColor: COLORS.indigo,
      backgroundColor: COLORS.indigoSoft,
      align: 'left',
      alignVertical: 'center',
      height: 24,
      columnSpan: span,
      ...BORDER_THIN,
    },
  ];
}

function tableHeaderRow(labels: string[], alignments?: ('left' | 'center' | 'right')[]): Row {
  return labels.map<CellObject>((label, idx) => ({
    value: label,
    type: String,
    fontWeight: 'bold',
    fontSize: 10,
    textColor: COLORS.white,
    backgroundColor: COLORS.indigo,
    align: alignments?.[idx] ?? 'left',
    alignVertical: 'center',
    height: 25,
    borderColor: COLORS.indigo,
    borderStyle: 'thin',
  }));
}

function statusStyle(status: CategoryCardStatus): {
  label: string;
  bg: string;
  color: string;
  bold?: boolean;
} {
  switch (status) {
    case 'savings_complete':
      return {
        label: 'Target tercapai',
        bg: COLORS.emeraldSoft,
        color: COLORS.emerald,
        bold: true,
      };
    case 'over':
      return { label: 'Lewat batas', bg: COLORS.roseSoft, color: COLORS.rose, bold: true };
    case 'warning':
      return { label: 'Hampir penuh', bg: COLORS.amberSoft, color: COLORS.amber, bold: true };
    default:
      return { label: 'Tersisa', bg: COLORS.paper, color: COLORS.inkMuted };
  }
}

export interface ActiveMonthExportData {
  dashboard: PeriodDashboard;
  cashflow: ActualCashflow;
  breakdown: NatureBreakdownItem[];
  transactions: TransactionListItem[];
  reallocations: ReallocationLogItem[];
}

function buildRingkasanSheet(data: ActiveMonthExportData): Sheet<never> {
  const { dashboard, cashflow, breakdown } = data;
  const bounds = getPeriodBounds(dashboard.period.period_key);
  const cols = 10;

  const rows: SheetData = [
    bannerRow(`SakuBebas — Laporan Anggaran ${bounds.displayLabel}`, cols),
    subtitleRow(`${bounds.rangeLabel} • Sisa Anggaran: ${dashboard.used_percent}% terpakai • Offline-First`, cols),
    [],
    sectionHeaderRow('ARUS KAS AKTUAL (TERMASUK BONUS / FREELANCE)', 4),
    tableHeaderRow(['Komponen', 'Keterangan', 'Nominal', 'Status'], ['left', 'left', 'right', 'center']),
    [
      { value: 'Plafon Bulanan', type: String, textColor: COLORS.ink, ...BORDER_THIN },
      { value: 'Acuan siklus 1–31', type: String, textColor: COLORS.inkMuted, ...BORDER_THIN },
      {
        value: cashflow.planned_income,
        type: Number,
        format: CURRENCY_FORMAT,
        align: 'right',
        textColor: COLORS.ink,
        ...BORDER_THIN,
      },
      { value: 'Target', type: String, align: 'center', textColor: COLORS.inkMuted, ...BORDER_THIN },
    ],
    [
      { value: 'Pemasukan Tambahan', type: String, textColor: COLORS.ink, ...BORDER_THIN },
      { value: 'Bonus / Freelance', type: String, textColor: COLORS.inkMuted, ...BORDER_THIN },
      {
        value: cashflow.extra_income,
        type: Number,
        format: CURRENCY_FORMAT,
        align: 'right',
        textColor: COLORS.emerald,
        ...BORDER_THIN,
      },
      {
        value: 'Tambahan',
        type: String,
        align: 'center',
        textColor: COLORS.emerald,
        backgroundColor: COLORS.emeraldSoft,
        ...BORDER_THIN,
      },
    ],
    [
      {
        value: 'Total Masuk',
        type: String,
        fontWeight: 'bold',
        textColor: COLORS.ink,
        backgroundColor: COLORS.paper,
        ...BORDER_THIN,
      },
      {
        value: 'Plafon + Pemasukan Tambahan',
        type: String,
        textColor: COLORS.inkMuted,
        backgroundColor: COLORS.paper,
        ...BORDER_THIN,
      },
      {
        value: cashflow.total_income,
        type: Number,
        format: CURRENCY_FORMAT,
        fontWeight: 'bold',
        align: 'right',
        textColor: COLORS.emerald,
        backgroundColor: COLORS.paper,
        ...BORDER_THIN,
      },
      {
        value: 'Masuk',
        type: String,
        align: 'center',
        fontWeight: 'bold',
        textColor: COLORS.emerald,
        backgroundColor: COLORS.emeraldSoft,
        ...BORDER_THIN,
      },
    ],
    [
      {
        value: 'Total Keluar',
        type: String,
        fontWeight: 'bold',
        textColor: COLORS.ink,
        ...BORDER_THIN,
      },
      { value: 'Seluruh pengeluaran bulan ini', type: String, textColor: COLORS.inkMuted, ...BORDER_THIN },
      {
        value: cashflow.total_expense,
        type: Number,
        format: CURRENCY_FORMAT,
        fontWeight: 'bold',
        align: 'right',
        textColor: COLORS.ink,
        ...BORDER_THIN,
      },
      { value: 'Keluar', type: String, align: 'center', textColor: COLORS.inkMuted, ...BORDER_THIN },
    ],
    [
      {
        value: 'Selisih Bersih Bulan Ini',
        type: String,
        fontWeight: 'bold',
        textColor: COLORS.ink,
        backgroundColor: cashflow.net_balance >= 0 ? COLORS.emeraldSoft : COLORS.roseSoft,
        ...BORDER_THIN,
      },
      {
        value: cashflow.net_balance >= 0 ? 'Surplus bulan berjalan' : 'Defisit bulan berjalan',
        type: String,
        textColor: COLORS.inkMuted,
        backgroundColor: cashflow.net_balance >= 0 ? COLORS.emeraldSoft : COLORS.roseSoft,
        ...BORDER_THIN,
      },
      {
        value: cashflow.net_balance,
        type: Number,
        format: SIGNED_CURRENCY_FORMAT,
        fontWeight: 'bold',
        align: 'right',
        textColor: cashflow.net_balance >= 0 ? COLORS.emerald : COLORS.rose,
        backgroundColor: cashflow.net_balance >= 0 ? COLORS.emeraldSoft : COLORS.roseSoft,
        ...BORDER_THIN,
      },
      {
        value: cashflow.net_balance >= 0 ? 'Surplus' : 'Defisit',
        type: String,
        fontWeight: 'bold',
        align: 'center',
        textColor: cashflow.net_balance >= 0 ? COLORS.emerald : COLORS.rose,
        backgroundColor: cashflow.net_balance >= 0 ? COLORS.emeraldSoft : COLORS.roseSoft,
        ...BORDER_THIN,
      },
    ],
    [],
    sectionHeaderRow(`KANTONG ANGGARAN (${dashboard.categories.length})`, cols),
    tableHeaderRow(
      [
        'No',
        'Kantong Anggaran',
        'Sifat Pos',
        'Jatah Awal',
        'Geser Jatah',
        'Jatah Efektif',
        'Terpakai',
        'Sisa',
        'Terpakai (%)',
        'Status',
      ],
      ['center', 'left', 'left', 'right', 'right', 'right', 'right', 'right', 'center', 'center'],
    ),
  ];

  if (dashboard.categories.length === 0) {
    rows.push([
      {
        value: 'Belum ada kantong anggaran di bulan ini.',
        type: String,
        textColor: COLORS.inkMuted,
        columnSpan: cols,
        ...BORDER_THIN,
      },
    ]);
  } else {
    dashboard.categories.forEach((cat, idx) => {
      const zebra = idx % 2 === 1 ? COLORS.paper : COLORS.white;
      const st = statusStyle(cat.status);
      const netRealloc = cat.realloc_in - cat.realloc_out;
      rows.push([
        {
          value: idx + 1,
          type: Number,
          align: 'center',
          textColor: COLORS.inkMuted,
          backgroundColor: zebra,
          ...BORDER_THIN,
        },
        {
          value: cat.name,
          type: String,
          fontWeight: 'bold',
          textColor: COLORS.ink,
          backgroundColor: zebra,
          ...BORDER_THIN,
        },
        {
          value: cat.bucket_nature_label || 'Bebas',
          type: String,
          textColor: COLORS.inkMuted,
          backgroundColor: zebra,
          ...BORDER_THIN,
        },
        {
          value: cat.allocated_amount,
          type: Number,
          format: CURRENCY_FORMAT,
          align: 'right',
          textColor: COLORS.ink,
          backgroundColor: zebra,
          ...BORDER_THIN,
        },
        {
          value: netRealloc,
          type: Number,
          format: SIGNED_CURRENCY_FORMAT,
          align: 'right',
          textColor: netRealloc === 0 ? COLORS.inkMuted : COLORS.indigo,
          backgroundColor: zebra,
          ...BORDER_THIN,
        },
        {
          value: cat.effective_budget,
          type: Number,
          format: CURRENCY_FORMAT,
          align: 'right',
          fontWeight: 'bold',
          textColor: COLORS.ink,
          backgroundColor: zebra,
          ...BORDER_THIN,
        },
        {
          value: cat.total_spent,
          type: Number,
          format: CURRENCY_FORMAT,
          align: 'right',
          textColor: COLORS.ink,
          backgroundColor: zebra,
          ...BORDER_THIN,
        },
        {
          value: cat.remaining_balance,
          type: Number,
          format: CURRENCY_FORMAT,
          align: 'right',
          fontWeight: 'bold',
          textColor: cat.remaining_balance < 0 ? COLORS.rose : COLORS.ink,
          backgroundColor: zebra,
          ...BORDER_THIN,
        },
        {
          value: cat.percent_used,
          type: Number,
          format: PERCENT_FORMAT,
          align: 'center',
          fontWeight: 'bold',
          textColor: st.color,
          backgroundColor: zebra,
          ...BORDER_THIN,
        },
        {
          value: st.label,
          type: String,
          align: 'center',
          fontWeight: st.bold ? 'bold' : undefined,
          textColor: st.color,
          backgroundColor: st.bg,
          ...BORDER_THIN,
        },
      ]);
    });

    // Total Row
    rows.push([
      {
        value: '',
        type: String,
        backgroundColor: COLORS.indigoSoft,
        ...BORDER_THIN,
      },
      {
        value: 'TOTAL KANTONG',
        type: String,
        fontWeight: 'bold',
        textColor: COLORS.ink,
        backgroundColor: COLORS.indigoSoft,
        ...BORDER_THIN,
      },
      {
        value: '',
        type: String,
        backgroundColor: COLORS.indigoSoft,
        ...BORDER_THIN,
      },
      {
        value: dashboard.total_allocated,
        type: Number,
        format: CURRENCY_FORMAT,
        align: 'right',
        fontWeight: 'bold',
        textColor: COLORS.ink,
        backgroundColor: COLORS.indigoSoft,
        ...BORDER_THIN,
      },
      {
        value: 0,
        type: Number,
        format: SIGNED_CURRENCY_FORMAT,
        align: 'right',
        textColor: COLORS.inkMuted,
        backgroundColor: COLORS.indigoSoft,
        ...BORDER_THIN,
      },
      {
        value: dashboard.total_effective_budget,
        type: Number,
        format: CURRENCY_FORMAT,
        align: 'right',
        fontWeight: 'bold',
        textColor: COLORS.ink,
        backgroundColor: COLORS.indigoSoft,
        ...BORDER_THIN,
      },
      {
        value: dashboard.total_spent,
        type: Number,
        format: CURRENCY_FORMAT,
        align: 'right',
        fontWeight: 'bold',
        textColor: COLORS.ink,
        backgroundColor: COLORS.indigoSoft,
        ...BORDER_THIN,
      },
      {
        value: dashboard.remaining_budget,
        type: Number,
        format: CURRENCY_FORMAT,
        align: 'right',
        fontWeight: 'bold',
        textColor: dashboard.remaining_budget < 0 ? COLORS.rose : COLORS.emerald,
        backgroundColor: COLORS.indigoSoft,
        ...BORDER_THIN,
      },
      {
        value: dashboard.used_percent,
        type: Number,
        format: PERCENT_FORMAT,
        align: 'center',
        fontWeight: 'bold',
        textColor: COLORS.indigo,
        backgroundColor: COLORS.indigoSoft,
        ...BORDER_THIN,
      },
      {
        value: `Belum alokasi: Rp ${dashboard.unallocated_amount.toLocaleString('id-ID')}`,
        type: String,
        align: 'center',
        textColor: COLORS.inkMuted,
        backgroundColor: COLORS.indigoSoft,
        ...BORDER_THIN,
      },
    ]);
  }

  // Proporsi per Sifat Pos
  if (breakdown.length > 0) {
    rows.push([]);
    rows.push(sectionHeaderRow('PROPORSI PENGELUARAN PER SIFAT POS', 3));
    rows.push(tableHeaderRow(['Sifat Pos', 'Total Pengeluaran', 'Proporsi (%)'], ['left', 'right', 'center']));
    breakdown.forEach((item, idx) => {
      const zebra = idx % 2 === 1 ? COLORS.paper : COLORS.white;
      rows.push([
        {
          value: item.label,
          type: String,
          fontWeight: 'bold',
          textColor: COLORS.ink,
          backgroundColor: zebra,
          ...BORDER_THIN,
        },
        {
          value: item.amount,
          type: Number,
          format: CURRENCY_FORMAT,
          align: 'right',
          textColor: COLORS.ink,
          backgroundColor: zebra,
          ...BORDER_THIN,
        },
        {
          value: item.percent,
          type: Number,
          format: PERCENT_FORMAT,
          align: 'center',
          fontWeight: 'bold',
          textColor: COLORS.indigo,
          backgroundColor: zebra,
          ...BORDER_THIN,
        },
      ]);
    });
  }

  return {
    sheet: 'Ringkasan',
    data: rows,
    columns: [
      { width: 6 },
      { width: 26 },
      { width: 20 },
      { width: 18 },
      { width: 16 },
      { width: 18 },
      { width: 18 },
      { width: 18 },
      { width: 14 },
      { width: 24 },
    ],
  };
}

function buildTransaksiSheet(data: ActiveMonthExportData): Sheet<never> {
  const { dashboard, transactions } = data;
  const bounds = getPeriodBounds(dashboard.period.period_key);
  const cols = 7;

  const rows: SheetData = [
    bannerRow(`Riwayat Transaksi — ${bounds.displayLabel}`, cols),
    subtitleRow(`${bounds.rangeLabel} • Total ${transactions.length} transaksi tercatat`, cols),
    tableHeaderRow(
      ['No', 'Tanggal', 'Catatan', 'Kantong / Kategori', 'Tipe', 'Nominal', 'Tag'],
      ['center', 'center', 'left', 'left', 'center', 'right', 'left'],
    ),
  ];

  if (transactions.length === 0) {
    rows.push([
      {
        value: 'Belum ada transaksi tercatat di bulan ini.',
        type: String,
        textColor: COLORS.inkMuted,
        columnSpan: cols,
        ...BORDER_THIN,
      },
    ]);
  } else {
    transactions.forEach((tx, idx) => {
      const isIncome = tx.type === 'INCOME';
      const zebra = idx % 2 === 1 ? COLORS.paper : COLORS.white;
      const title = tx.note?.trim() || (isIncome ? 'Pemasukan / Bonus' : tx.category_name || 'Pengeluaran');
      const signedAmount = isIncome ? tx.amount : -tx.amount;
      const tagsLabel = tx.tags.length > 0 ? tx.tags.map((t) => `#${t}`).join(', ') : '-';

      rows.push([
        {
          value: idx + 1,
          type: Number,
          align: 'center',
          textColor: COLORS.inkMuted,
          backgroundColor: zebra,
          ...BORDER_THIN,
        },
        {
          value: tx.transaction_date,
          type: String,
          align: 'center',
          textColor: COLORS.ink,
          backgroundColor: zebra,
          ...BORDER_THIN,
        },
        {
          value: title,
          type: String,
          fontWeight: 'bold',
          textColor: COLORS.ink,
          backgroundColor: zebra,
          wrap: true,
          ...BORDER_THIN,
        },
        {
          value: isIncome ? 'Pemasukan' : tx.category_name || 'Tanpa Kategori',
          type: String,
          textColor: COLORS.inkMuted,
          backgroundColor: zebra,
          ...BORDER_THIN,
        },
        {
          value: isIncome ? 'Pemasukan' : 'Pengeluaran',
          type: String,
          align: 'center',
          fontWeight: isIncome ? 'bold' : undefined,
          textColor: isIncome ? COLORS.emerald : COLORS.inkMuted,
          backgroundColor: isIncome ? COLORS.emeraldSoft : zebra,
          ...BORDER_THIN,
        },
        {
          value: signedAmount,
          type: Number,
          format: SIGNED_CURRENCY_FORMAT,
          align: 'right',
          fontWeight: 'bold',
          textColor: isIncome ? COLORS.emerald : COLORS.ink,
          backgroundColor: zebra,
          ...BORDER_THIN,
        },
        {
          value: tagsLabel,
          type: String,
          textColor: tx.tags.length > 0 ? COLORS.indigo : COLORS.inkMuted,
          backgroundColor: zebra,
          ...BORDER_THIN,
        },
      ]);
    });
  }

  return {
    sheet: 'Riwayat Transaksi',
    data: rows,
    stickyRowsCount: 3,
    columns: [{ width: 6 }, { width: 14 }, { width: 32 }, { width: 24 }, { width: 15 }, { width: 20 }, { width: 22 }],
  };
}

function buildReallocateSheet(data: ActiveMonthExportData): Sheet<never> {
  const { dashboard, reallocations } = data;
  const bounds = getPeriodBounds(dashboard.period.period_key);
  const cols = 6;

  const rows: SheetData = [
    bannerRow(`Log Geser Jatah (Reallocate) — ${bounds.displayLabel}`, cols),
    subtitleRow(`${bounds.rangeLabel} • Total ${reallocations.length} catatan pindah jatah`, cols),
    tableHeaderRow(
      ['No', 'Tanggal', 'Dari Kantong', 'Ke Kantong', 'Nominal Dipindahkan', 'Alasan'],
      ['center', 'center', 'left', 'left', 'right', 'left'],
    ),
  ];

  if (reallocations.length === 0) {
    rows.push([
      {
        value: 'Belum ada pergeseran jatah antar kategori bulan ini.',
        type: String,
        textColor: COLORS.inkMuted,
        columnSpan: cols,
        ...BORDER_THIN,
      },
    ]);
  } else {
    reallocations.forEach((log, idx) => {
      const zebra = idx % 2 === 1 ? COLORS.paper : COLORS.white;
      rows.push([
        {
          value: idx + 1,
          type: Number,
          align: 'center',
          textColor: COLORS.inkMuted,
          backgroundColor: zebra,
          ...BORDER_THIN,
        },
        {
          value: log.created_at.slice(0, 10),
          type: String,
          align: 'center',
          textColor: COLORS.ink,
          backgroundColor: zebra,
          ...BORDER_THIN,
        },
        {
          value: log.from_category_name,
          type: String,
          fontWeight: 'bold',
          textColor: COLORS.ink,
          backgroundColor: zebra,
          ...BORDER_THIN,
        },
        {
          value: log.to_category_name,
          type: String,
          fontWeight: 'bold',
          textColor: COLORS.indigo,
          backgroundColor: zebra,
          ...BORDER_THIN,
        },
        {
          value: log.amount,
          type: Number,
          format: CURRENCY_FORMAT,
          align: 'right',
          fontWeight: 'bold',
          textColor: COLORS.indigo,
          backgroundColor: zebra,
          ...BORDER_THIN,
        },
        {
          value: log.reason || '-',
          type: String,
          textColor: COLORS.inkMuted,
          backgroundColor: zebra,
          wrap: true,
          ...BORDER_THIN,
        },
      ]);
    });
  }

  return {
    sheet: 'Log Geser Jatah',
    data: rows,
    stickyRowsCount: 3,
    columns: [{ width: 6 }, { width: 14 }, { width: 24 }, { width: 24 }, { width: 22 }, { width: 32 }],
  };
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

export const excelExportService = {
  /**
   * Builds a styled 3-sheet Excel (.xlsx) Blob for the active month.
   */
  async buildActiveMonthWorkbookBlob(periodId: string): Promise<{
    blob: Blob;
    fileName: string;
    periodLabel: string;
  }> {
    const [dashboard, cashflow, breakdown, transactions, reallocations, writeXlsxModule] = await Promise.all([
      budgetService.getPeriodDashboard(periodId),
      budgetService.getActualCashflow(periodId),
      budgetService.getNatureBreakdown(periodId),
      budgetService.queryTransactions(periodId),
      budgetService.getReallocations(periodId),
      import('write-excel-file/universal'),
    ]);

    const data: ActiveMonthExportData = {
      dashboard,
      cashflow,
      breakdown,
      transactions,
      reallocations,
    };

    const sheets: Sheet<never>[] = [buildRingkasanSheet(data), buildTransaksiSheet(data), buildReallocateSheet(data)];

    const writeXlsxFile = writeXlsxModule.default;
    const result = writeXlsxFile(sheets, {
      fontFamily: 'Calibri',
      fontSize: 10,
    });
    const blob = await result.toBlob();
    const bounds = getPeriodBounds(dashboard.period.period_key);
    const fileName = `SakuBebas-Laporan-${dashboard.period.period_key}.xlsx`;

    return { blob, fileName, periodLabel: bounds.displayLabel };
  },

  /**
   * Generates & shares (Android/iOS) or downloads (Web/PWA) the active month Excel report.
   */
  async exportActiveMonthExcel(periodId: string): Promise<string> {
    const { blob, fileName, periodLabel } = await this.buildActiveMonthWorkbookBlob(periodId);

    if (Capacitor.isNativePlatform()) {
      const base64Data = await blobToBase64(blob);
      const written = await Filesystem.writeFile({
        path: fileName,
        data: base64Data,
        directory: Directory.Cache,
      });

      await Share.share({
        title: `Laporan SakuBebas ${periodLabel}`,
        text: `Laporan anggaran & transaksi SakuBebas bulan ${periodLabel} (.xlsx)`,
        url: written.uri,
        dialogTitle: 'Simpan / Bagikan Laporan Excel',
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
    URL.revokeObjectURL(url);
    return fileName;
  },
};
