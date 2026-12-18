import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type ExcelJS from 'exceljs';

import type { CategoryCardStatus, ExportFormat, ReportSnapshot } from '../types/budget';
import { formatCompactRupiah, formatRupiah, formatShortDateId, getPeriodBounds } from '../utils/format';

import { budgetService } from './budgetService';

const CURRENCY_FMT = '"Rp "#,##0;-"Rp "#,##0;"Rp 0"';
const SIGNED_CURRENCY_FMT = '+"Rp "#,##0;-"Rp "#,##0;"Rp 0"';
const PERCENT_FMT = '0%';
const SIGNED_PERCENT_FMT = '+0%;-0%;0%';

const PALETTE = {
  emeraldVault: 'FF062C20',
  emeraldMid: 'FF0B4331',
  cream: 'FFFAF9F6',
  emeraldSoft: 'FFECFDF5',
  white: 'FFFFFFFF',
  border: 'FFE2E8F0',
  ink: 'FF181B24',
  inkMuted: 'FF64748B',
  surplus: 'FF059669',
  amber: 'FFD97706',
  amberSoft: 'FFFFFBEB',
  rose: 'FFE11D48',
  roseSoft: 'FFFFF1F2',
};

function getPocketStatusText(status: CategoryCardStatus, remaining: number): string {
  if (status === 'savings_complete') return 'Tercapai';
  if (remaining === 0) return 'Habis';
  if (status === 'warning') return 'Hampir Penuh';
  return 'Aman';
}

function escapeCsvCell(val: string | number): string {
  const s = String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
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

async function triggerBlobDownloadOrShare(params: {
  blob: Blob;
  fileName: string;
  title: string;
  text: string;
}): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    const base64Data = await blobToBase64(params.blob);
    const saved = await Filesystem.writeFile({
      path: params.fileName,
      data: base64Data,
      directory: Directory.Cache,
    });
    await Share.share({
      title: params.title,
      text: params.text,
      url: saved.uri,
      dialogTitle: params.title,
    });
    return params.fileName;
  }

  const url = URL.createObjectURL(params.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = params.fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return params.fileName;
}

export const reportExportService = {
  async loadReportSnapshot(periodId: string): Promise<ReportSnapshot> {
    const [dashboard, cashflow, breakdown, analysis, transactions] = await Promise.all([
      budgetService.getPeriodDashboard(periodId),
      budgetService.getActualCashflow(periodId),
      budgetService.getNatureBreakdown(periodId),
      budgetService.getFinancialAnalysis(periodId),
      budgetService.queryTransactions(periodId),
    ]);
    return { dashboard, cashflow, breakdown, analysis, transactions };
  },

  /**
   * Format 1: Excel (.xlsx) via ExcelJS with emerald palette, dynamic SUM formulas,
   * frozen header (ySplit: 4), AutoFilter (A4:F4), and graceful .xls fallback.
   */
  async buildExcelBlob(snapshot: ReportSnapshot): Promise<{ blob: Blob; fileName: string }> {
    const { dashboard, cashflow, breakdown, analysis, transactions } = snapshot;
    const bounds = getPeriodBounds(dashboard.period.period_key);

    try {
      const excelMod = await import('exceljs');
      const WorkbookCtor = (excelMod.default?.Workbook ?? excelMod.Workbook) as typeof ExcelJS.Workbook;
      const workbook = new WorkbookCtor();
      workbook.creator = 'Saku Bebas';
      workbook.created = new Date();

      const thinBorder: Partial<ExcelJS.Borders> = {
        top: { style: 'thin', color: { argb: PALETTE.border } },
        bottom: { style: 'thin', color: { argb: PALETTE.border } },
        left: { style: 'thin', color: { argb: PALETTE.border } },
        right: { style: 'thin', color: { argb: PALETTE.border } },
      };

      // ================= SHEET 1: RINGKASAN =================
      const ws1 = workbook.addWorksheet('Ringkasan', {
        properties: { tabColor: { argb: '062C20' } },
        views: [{ showGridLines: true }],
      });

      ws1.columns = [
        { width: 6 },
        { width: 28 },
        { width: 20 },
        { width: 18 },
        { width: 18 },
        { width: 18 },
        { width: 14 },
        { width: 16 },
      ];

      // Banner
      ws1.mergeCells('A1:H1');
      const titleCell = ws1.getCell('A1');
      titleCell.value = `SAKU BEBAS — LAPORAN KEUANGAN ${bounds.displayLabel.toUpperCase()}`;
      titleCell.font = { name: 'Calibri', size: 13, bold: true, color: { argb: PALETTE.white } };
      titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.emeraldVault } };
      titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      ws1.getRow(1).height = 30;

      ws1.mergeCells('A2:H2');
      const subCell = ws1.getCell('A2');
      subCell.value = `${bounds.rangeLabel} • Skor Kesehatan: ${analysis.score}/100 (${analysis.status}) • Offline-First`;
      subCell.font = { name: 'Calibri', size: 10, color: { argb: PALETTE.white } };
      subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.emeraldMid } };
      subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      ws1.getRow(2).height = 22;

      ws1.addRow([]);

      // Block 1: Ringkasan Uang
      const addSectionHeader = (ws: ExcelJS.Worksheet, text: string, endCol: string) => {
        const r = ws.addRow([text]);
        ws.mergeCells(`A${r.number}:${endCol}${r.number}`);
        const c = ws.getCell(`A${r.number}`);
        c.font = { name: 'Calibri', size: 11, bold: true, color: { argb: PALETTE.emeraldVault } };
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.emeraldSoft } };
        c.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
        r.height = 24;
      };

      const styleTableHeader = (row: ExcelJS.Row, colCount: number, aligns: ('left' | 'center' | 'right')[]) => {
        row.height = 24;
        for (let i = 1; i <= colCount; i++) {
          const cell = row.getCell(i);
          cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: PALETTE.white } };
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.emeraldMid } };
          cell.alignment = { vertical: 'middle', horizontal: aligns[i - 1] ?? 'left' };
          cell.border = thinBorder;
        }
      };

      addSectionHeader(ws1, '[1] RINGKASAN UANG', 'D');
      styleTableHeader(ws1.addRow(['No', 'Komponen', 'Keterangan', 'Nominal']), 4, ['center', 'left', 'left', 'right']);

      const summaryRows: [number, string, string, number, boolean][] = [
        [1, 'Pemasukan Bulanan', 'Acuan anggaran periode', cashflow.planned_income, false],
        [2, 'Pemasukan Tambahan', `${cashflow.income_count} transaksi pemasukan`, cashflow.extra_income, false],
        [3, 'Total Pemasukan', 'Bulanan + Tambahan', cashflow.total_income, false],
        [4, 'Total Pengeluaran', `${cashflow.expense_count} transaksi pengeluaran`, cashflow.total_expense, false],
        [5, 'Total Tersisa (Sisa Uang)', 'Total Pemasukan - Total Pengeluaran', cashflow.net_balance, true],
      ];

      summaryRows.forEach(([no, label, note, val, highlight], idx) => {
        const r = ws1.addRow([no, label, note, val]);
        const bg = highlight ? PALETTE.emeraldSoft : idx % 2 === 1 ? PALETTE.cream : PALETTE.white;
        for (let i = 1; i <= 4; i++) {
          const cell = r.getCell(i);
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
          cell.border = thinBorder;
          cell.font = {
            name: 'Calibri',
            size: 10,
            bold: highlight || i === 2,
            color: { argb: highlight ? PALETTE.surplus : i === 3 ? PALETTE.inkMuted : PALETTE.ink },
          };
        }
        r.getCell(1).alignment = { horizontal: 'center' };
        r.getCell(4).numFmt = CURRENCY_FMT;
        r.getCell(4).alignment = { horizontal: 'right' };
      });

      ws1.addRow([]);

      // Block 2: Analisis Keuangan
      addSectionHeader(ws1, '[2] ANALISIS KEUANGAN', 'D');
      styleTableHeader(ws1.addRow(['No', 'Indikator', 'Nilai', 'Keterangan']), 4, ['center', 'left', 'right', 'left']);

      const vsDecimal = analysis.vs_last_month_percent !== null ? analysis.vs_last_month_percent / 100 : null;
      const analysisRows: [number, string, number | string, string, string | null][] = [
        [1, 'Skor Kesehatan Keuangan', `${analysis.score}/100`, analysis.status, null],
        [2, 'Rasio Tabungan', analysis.savings_ratio / 100, formatRupiah(analysis.savings_amount), PERCENT_FMT],
        [
          3,
          'Rata-rata Pengeluaran / Hari',
          analysis.daily_average,
          `Estimasi ${analysis.days_in_month} hari`,
          CURRENCY_FMT,
        ],
        [
          4,
          'Perubahan vs Bulan Lalu',
          vsDecimal !== null ? vsDecimal : 'Bulan pertama',
          analysis.prev_month_label ?? '-',
          vsDecimal !== null ? SIGNED_PERCENT_FMT : null,
        ],
        [
          5,
          'Kantong Aman',
          `${analysis.safe_pockets_count}/${analysis.total_pockets_count}`,
          analysis.summary_text,
          null,
        ],
      ];

      analysisRows.forEach(([no, label, val, desc, fmt], idx) => {
        const r = ws1.addRow([no, label, val, desc]);
        const bg = idx % 2 === 1 ? PALETTE.cream : PALETTE.white;
        for (let i = 1; i <= 4; i++) {
          const cell = r.getCell(i);
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
          cell.border = thinBorder;
          cell.font = {
            name: 'Calibri',
            size: 10,
            bold: i === 2 || i === 3,
            color: { argb: i === 4 ? PALETTE.inkMuted : PALETTE.ink },
          };
        }
        r.getCell(1).alignment = { horizontal: 'center' };
        r.getCell(3).alignment = { horizontal: 'right' };
        if (fmt) r.getCell(3).numFmt = fmt;
      });

      ws1.addRow([]);

      // Block 3: Kantong Anggaran + Dynamic SUM
      addSectionHeader(ws1, `[3] KANTONG ANGGARAN (${dashboard.categories.length})`, 'H');
      styleTableHeader(
        ws1.addRow(['No', 'Nama Kantong', 'Kelompok', 'Dialokasikan', 'Terpakai', 'Tersisa', '% Pemakaian', 'Status']),
        8,
        ['center', 'left', 'left', 'right', 'right', 'right', 'center', 'center'],
      );

      const catStartRow = ws1.lastRow!.number + 1;
      if (dashboard.categories.length === 0) {
        const emptyRow = ws1.addRow(['', 'Belum ada kantong anggaran di periode ini.']);
        ws1.mergeCells(`B${emptyRow.number}:H${emptyRow.number}`);
      } else {
        dashboard.categories.forEach((cat, idx) => {
          const ratio = cat.allocated_amount > 0 ? cat.total_spent / cat.allocated_amount : 0;
          const statusLabel = getPocketStatusText(cat.status, cat.remaining_balance);
          const r = ws1.addRow([
            idx + 1,
            cat.name,
            cat.bucket_nature_label || 'Lainnya',
            cat.allocated_amount,
            cat.total_spent,
            cat.remaining_balance,
            ratio,
            statusLabel,
          ]);
          const bg = idx % 2 === 1 ? PALETTE.cream : PALETTE.white;
          for (let i = 1; i <= 8; i++) {
            const cell = r.getCell(i);
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
            cell.border = thinBorder;
            cell.font = { name: 'Calibri', size: 10, bold: i === 2 || i === 6, color: { argb: PALETTE.ink } };
          }
          r.getCell(1).alignment = { horizontal: 'center' };
          r.getCell(4).numFmt = CURRENCY_FMT;
          r.getCell(5).numFmt = CURRENCY_FMT;
          r.getCell(6).numFmt = CURRENCY_FMT;
          r.getCell(7).numFmt = PERCENT_FMT;
          r.getCell(7).alignment = { horizontal: 'center' };
          r.getCell(8).alignment = { horizontal: 'center' };
        });

        const catEndRow = ws1.lastRow!.number;
        const totalRow = ws1.addRow([
          '',
          'TOTAL KANTONG',
          '',
          { formula: `SUM(D${catStartRow}:D${catEndRow})`, result: dashboard.total_allocated },
          { formula: `SUM(E${catStartRow}:E${catEndRow})`, result: dashboard.total_spent },
          {
            formula: `SUM(F${catStartRow}:F${catEndRow})`,
            result: dashboard.categories.reduce((s, c) => s + c.remaining_balance, 0),
          },
          dashboard.total_allocated > 0 ? dashboard.total_spent / dashboard.total_allocated : 0,
          `${analysis.safe_pockets_count}/${analysis.total_pockets_count} Aman`,
        ]);
        for (let i = 1; i <= 8; i++) {
          const cell = totalRow.getCell(i);
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.emeraldSoft } };
          cell.border = thinBorder;
          cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: PALETTE.emeraldVault } };
        }
        totalRow.getCell(4).numFmt = CURRENCY_FMT;
        totalRow.getCell(5).numFmt = CURRENCY_FMT;
        totalRow.getCell(6).numFmt = CURRENCY_FMT;
        totalRow.getCell(7).numFmt = PERCENT_FMT;
        totalRow.getCell(7).alignment = { horizontal: 'center' };
        totalRow.getCell(8).alignment = { horizontal: 'center' };
      }

      ws1.addRow([]);

      // Block 4: Peta Penggunaan Uang
      addSectionHeader(ws1, '[4] PETA PENGGUNAAN UANG', 'D');
      styleTableHeader(ws1.addRow(['No', 'Kelompok Anggaran', 'Total Pengeluaran', 'Proporsi']), 4, [
        'center',
        'left',
        'right',
        'center',
      ]);

      if (breakdown.length === 0) {
        const emptyRow = ws1.addRow(['', 'Belum ada pengeluaran tercatat.']);
        ws1.mergeCells(`B${emptyRow.number}:D${emptyRow.number}`);
      } else {
        const bdStart = ws1.lastRow!.number + 1;
        breakdown.forEach((item, idx) => {
          const r = ws1.addRow([idx + 1, item.label, item.amount, item.percent / 100]);
          const bg = idx % 2 === 1 ? PALETTE.cream : PALETTE.white;
          for (let i = 1; i <= 4; i++) {
            const cell = r.getCell(i);
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
            cell.border = thinBorder;
            cell.font = { name: 'Calibri', size: 10, bold: i === 2, color: { argb: PALETTE.ink } };
          }
          r.getCell(1).alignment = { horizontal: 'center' };
          r.getCell(3).numFmt = CURRENCY_FMT;
          r.getCell(4).numFmt = PERCENT_FMT;
          r.getCell(4).alignment = { horizontal: 'center' };
        });
        const bdEnd = ws1.lastRow!.number;
        const bdTotal = ws1.addRow([
          '',
          'TOTAL PENGELUARAN',
          { formula: `SUM(C${bdStart}:C${bdEnd})`, result: cashflow.total_expense },
          1,
        ]);
        for (let i = 1; i <= 4; i++) {
          const cell = bdTotal.getCell(i);
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.emeraldSoft } };
          cell.border = thinBorder;
          cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: PALETTE.emeraldVault } };
        }
        bdTotal.getCell(3).numFmt = CURRENCY_FMT;
        bdTotal.getCell(4).numFmt = PERCENT_FMT;
        bdTotal.getCell(4).alignment = { horizontal: 'center' };
      }

      // ================= SHEET 2: DAFTAR TRANSAKSI =================
      const ws2 = workbook.addWorksheet('Daftar Transaksi', {
        properties: { tabColor: { argb: '062C20' } },
        views: [{ state: 'frozen', ySplit: 4 }],
      });

      ws2.columns = [{ width: 6 }, { width: 15 }, { width: 34 }, { width: 24 }, { width: 15 }, { width: 20 }];

      ws2.mergeCells('A1:F1');
      const t2 = ws2.getCell('A1');
      t2.value = `DAFTAR TRANSAKSI — ${bounds.displayLabel.toUpperCase()}`;
      t2.font = { name: 'Calibri', size: 13, bold: true, color: { argb: PALETTE.white } };
      t2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.emeraldVault } };
      t2.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      ws2.getRow(1).height = 30;

      ws2.mergeCells('A2:F2');
      const s2 = ws2.getCell('A2');
      s2.value = `${bounds.rangeLabel} • Total ${transactions.length} transaksi tercatat`;
      s2.font = { name: 'Calibri', size: 10, color: { argb: PALETTE.white } };
      s2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.emeraldMid } };
      s2.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      ws2.getRow(2).height = 22;

      ws2.addRow([]);

      // Row 4: Frozen table header + AutoFilter A4:F4
      styleTableHeader(ws2.addRow(['No', 'Tanggal', 'Keterangan', 'Kantong', 'Tipe', 'Nominal']), 6, [
        'center',
        'center',
        'left',
        'left',
        'center',
        'right',
      ]);
      ws2.autoFilter = 'A4:F4';

      if (transactions.length === 0) {
        const r = ws2.addRow(['', '', 'Belum ada transaksi di periode ini.']);
        ws2.mergeCells(`C${r.number}:F${r.number}`);
      } else {
        transactions.forEach((tx, idx) => {
          const isIncome = tx.type === 'INCOME';
          const title = tx.note?.trim() || (isIncome ? 'Pemasukan Tambahan' : tx.category_name || 'Pengeluaran');
          const signed = isIncome ? tx.amount : -tx.amount;
          const r = ws2.addRow([
            idx + 1,
            tx.transaction_date,
            title,
            isIncome ? 'Pemasukan' : tx.category_name || '-',
            isIncome ? 'Pemasukan' : 'Pengeluaran',
            signed,
          ]);
          const bg = idx % 2 === 1 ? PALETTE.cream : PALETTE.white;
          for (let i = 1; i <= 6; i++) {
            const cell = r.getCell(i);
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
            cell.border = thinBorder;
            cell.font = {
              name: 'Calibri',
              size: 10,
              bold: i === 3 || i === 6,
              color: { argb: isIncome && (i === 5 || i === 6) ? PALETTE.surplus : PALETTE.ink },
            };
          }
          r.getCell(1).alignment = { horizontal: 'center' };
          r.getCell(2).alignment = { horizontal: 'center' };
          r.getCell(5).alignment = { horizontal: 'center' };
          r.getCell(6).numFmt = SIGNED_CURRENCY_FMT;
          r.getCell(6).alignment = { horizontal: 'right' };
        });
      }

      ws2.addRow([]);
      const netRow = ws2.addRow(['', '', 'ARUS KAS BERSIH (TERMASUK PEMASUKAN BULANAN)', '', '', cashflow.net_balance]);
      ws2.mergeCells(`C${netRow.number}:E${netRow.number}`);
      for (let i = 1; i <= 6; i++) {
        const cell = netRow.getCell(i);
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.emeraldSoft } };
        cell.border = thinBorder;
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: PALETTE.emeraldVault } };
      }
      netRow.getCell(6).numFmt = SIGNED_CURRENCY_FMT;
      netRow.getCell(6).alignment = { horizontal: 'right' };

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      return { blob, fileName: `SakuBebas-Laporan-${dashboard.period.period_key}.xlsx` };
    } catch {
      // Fallback HTML-Excel (.xls) per Spec Page 10
      const html = this.buildPrintableHtml(snapshot, false);
      const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8' });
      return { blob, fileName: `SakuBebas-Laporan-${dashboard.period.period_key}.xls` };
    }
  },

  /**
   * Format 2: CSV (UTF-8 BOM + CRLF) with metadata + 5 numbered blocks ([1] - [5]).
   */
  buildCsvContent(snapshot: ReportSnapshot): { content: string; fileName: string } {
    const { dashboard, cashflow, breakdown, analysis, transactions } = snapshot;
    const bounds = getPeriodBounds(dashboard.period.period_key);
    const lines: string[] = [];
    const pushRow = (cols: (string | number)[]) => lines.push(cols.map(escapeCsvCell).join(','));

    // Metadata
    pushRow(['SAKU BEBAS — LAPORAN KEUANGAN BULANAN']);
    pushRow(['Periode', bounds.displayLabel, 'Rentang', bounds.rangeLabel]);
    pushRow(['Diekspor Pada', new Date().toISOString().slice(0, 19).replace('T', ' '), 'Mode', 'Offline-First']);
    lines.push('');

    // [1] Ringkasan Uang
    pushRow(['[1] RINGKASAN KEUANGAN']);
    pushRow(['Komponen', 'Nominal (Rp)', 'Keterangan']);
    pushRow(['Pemasukan Bulanan', cashflow.planned_income, 'Acuan bulanan']);
    pushRow(['Pemasukan Tambahan', cashflow.extra_income, `${cashflow.income_count} transaksi`]);
    pushRow(['Total Pemasukan', cashflow.total_income, 'Bulanan + Tambahan']);
    pushRow(['Total Pengeluaran', cashflow.total_expense, `${cashflow.expense_count} transaksi`]);
    pushRow(['Total Tersisa', cashflow.net_balance, 'Sisa Uang Bulan Ini']);
    lines.push('');

    // [2] Analisis Keuangan
    pushRow(['[2] ANALISIS KEUANGAN']);
    pushRow(['Indikator', 'Nilai', 'Keterangan']);
    pushRow(['Skor Kesehatan Keuangan', `${analysis.score}/100`, analysis.status]);
    pushRow(['Rasio Tabungan', `${analysis.savings_ratio}%`, formatRupiah(analysis.savings_amount)]);
    pushRow(['Rata-rata Pengeluaran/Hari', analysis.daily_average, `Estimasi ${analysis.days_in_month} hari`]);
    pushRow([
      'Perubahan vs Bulan Lalu',
      analysis.vs_last_month_percent !== null ? `${analysis.vs_last_month_percent}%` : 'Bulan pertama',
      analysis.prev_month_label ?? '-',
    ]);
    pushRow(['Kantong Aman', `${analysis.safe_pockets_count}/${analysis.total_pockets_count}`, analysis.summary_text]);
    lines.push('');

    // [3] Kantong Anggaran
    pushRow(['[3] RINCIAN KANTONG ANGGARAN']);
    pushRow(['No', 'Nama Kantong', 'Kelompok', 'Dialokasikan', 'Terpakai', 'Tersisa', '% Pemakaian', 'Status']);
    dashboard.categories.forEach((cat, idx) => {
      pushRow([
        idx + 1,
        cat.name,
        cat.bucket_nature_label || 'Lainnya',
        cat.allocated_amount,
        cat.total_spent,
        cat.remaining_balance,
        `${cat.percent_used}%`,
        getPocketStatusText(cat.status, cat.remaining_balance),
      ]);
    });
    const totalPocketRemaining = dashboard.categories.reduce((s, c) => s + c.remaining_balance, 0);
    const totalPocketPct =
      dashboard.total_allocated > 0 ? Math.round((dashboard.total_spent / dashboard.total_allocated) * 100) : 0;
    pushRow([
      '',
      'TOTAL',
      '',
      dashboard.total_allocated,
      dashboard.total_spent,
      totalPocketRemaining,
      `${totalPocketPct}%`,
      `${analysis.safe_pockets_count}/${analysis.total_pockets_count} Aman`,
    ]);
    lines.push('');

    // [4] Peta Penggunaan Uang
    pushRow(['[4] PETA PENGGUNAAN UANG']);
    pushRow(['Kelompok Anggaran', 'Nominal (Rp)', 'Proporsi']);
    breakdown.forEach((item) => {
      pushRow([item.label, item.amount, `${item.percent}%`]);
    });
    pushRow(['TOTAL', cashflow.total_expense, breakdown.length > 0 ? '100%' : '0%']);
    lines.push('');

    // [5] Daftar Transaksi
    pushRow(['[5] DAFTAR TRANSAKSI']);
    pushRow(['No', 'Tanggal', 'Keterangan', 'Kantong', 'Tipe', 'Nominal (Rp)']);
    transactions.forEach((tx, idx) => {
      const isIncome = tx.type === 'INCOME';
      pushRow([
        idx + 1,
        tx.transaction_date,
        tx.note?.trim() || (isIncome ? 'Pemasukan Tambahan' : tx.category_name || 'Pengeluaran'),
        isIncome ? 'Pemasukan' : tx.category_name || '-',
        isIncome ? 'Pemasukan' : 'Pengeluaran',
        isIncome ? tx.amount : -tx.amount,
      ]);
    });
    pushRow(['', '', 'TOTAL PEMASUKAN TAMBAHAN', '', 'Pemasukan', cashflow.extra_income]);
    pushRow(['', '', 'TOTAL PENGELUARAN', '', 'Pengeluaran', -cashflow.total_expense]);

    const content = `\uFEFF${lines.join('\r\n')}\r\n`;
    return { content, fileName: `SakuBebas-Laporan-${dashboard.period.period_key}.csv` };
  },

  /**
   * Format 3: PDF (Cetak A4 Portrait) with @page size A4, print-color-adjust: exact,
   * Emerald Hero + Health Score badge, 4 KPI cards, Financial Analysis grid,
   * stacked Peta Penggunaan Uang bar, pocket progress bar table, and transaction list.
   */
  buildPrintableHtml(snapshot: ReportSnapshot, includePrintButton = true): string {
    const { dashboard, cashflow, breakdown, analysis, transactions } = snapshot;
    const bounds = getPeriodBounds(dashboard.period.period_key);

    const stackedBarSegments = breakdown
      .map(
        (b) =>
          `<div style="width:${b.percent}%;background:${escapeHtml(b.color_hex)};height:100%;" title="${escapeHtml(b.label)} ${b.percent}%"></div>`,
      )
      .join('');

    const breakdownLegend = breakdown
      .map(
        (b) => `
        <div class="legend-item">
          <span class="dot" style="background:${escapeHtml(b.color_hex)}"></span>
          <span class="legend-name">${escapeHtml(b.label)}</span>
          <span class="legend-val">${escapeHtml(formatRupiah(b.amount))} <strong>${b.percent}%</strong></span>
        </div>`,
      )
      .join('');

    const pocketRows = dashboard.categories
      .map((cat) => {
        const status = getPocketStatusText(cat.status, cat.remaining_balance);
        return `
        <tr>
          <td><strong>${escapeHtml(cat.name)}</strong><div class="sub">${escapeHtml(cat.bucket_nature_label || 'Lainnya')}</div></td>
          <td class="num">${escapeHtml(formatRupiah(cat.allocated_amount))}</td>
          <td class="num">${escapeHtml(formatRupiah(cat.total_spent))}</td>
          <td class="num"><strong>${escapeHtml(formatRupiah(cat.remaining_balance))}</strong></td>
          <td>
            <div class="bar-wrap"><div class="bar-fill" style="width:${Math.min(100, cat.percent_used)}%;background:${escapeHtml(cat.color_hex)}"></div></div>
            <div class="sub center">${cat.percent_used}% • ${escapeHtml(status)}</div>
          </td>
        </tr>`;
      })
      .join('');

    const totalPocketRemaining = dashboard.categories.reduce((s, c) => s + c.remaining_balance, 0);

    const txRows = transactions
      .map((tx, idx) => {
        const isIncome = tx.type === 'INCOME';
        const title = tx.note?.trim() || (isIncome ? 'Pemasukan Tambahan' : tx.category_name || 'Pengeluaran');
        return `
        <tr>
          <td class="center">${idx + 1}</td>
          <td>${escapeHtml(formatShortDateId(tx.transaction_date))}</td>
          <td><strong>${escapeHtml(title)}</strong></td>
          <td>${escapeHtml(isIncome ? 'Pemasukan' : tx.category_name || '-')}</td>
          <td class="num ${isIncome ? 'green' : ''}">${isIncome ? '+' : '-'}${escapeHtml(formatRupiah(tx.amount))}</td>
        </tr>`;
      })
      .join('');

    const vsLabel =
      analysis.vs_last_month_percent !== null
        ? `${analysis.vs_last_month_percent > 0 ? '+' : ''}${analysis.vs_last_month_percent}%`
        : '—';

    return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Laporan Saku Bebas — ${escapeHtml(bounds.displayLabel)}</title>
<style>
  @page { size: A4 portrait; margin: 12mm; }
  * { box-sizing: border-box; print-color-adjust: exact !important; -webkit-print-color-adjust: exact !important; }
  body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #181B24; background: #F7F8FA; margin: 0; padding: 18px; font-size: 11px; line-height: 1.45; }
  .sheet { max-width: 794px; margin: 0 auto; background: #FFFFFF; border-radius: 16px; padding: 20px; border: 1px solid #E5E7EB; }
  .no-print { display: flex; justify-content: flex-end; gap: 10px; max-width: 794px; margin: 0 auto 12px; }
  .btn-print { background: #062C20; color: #FFFFFF; border: none; border-radius: 10px; padding: 10px 18px; font-weight: 700; font-size: 12px; cursor: pointer; }
  .hero { background: linear-gradient(135deg, #062C20 0%, #0B4331 100%); color: #FFFFFF; border-radius: 16px; padding: 18px 20px; display: flex; justify-content: space-between; align-items: center; }
  .hero-brand { font-size: 10px; text-transform: uppercase; letter-spacing: 0.12em; opacity: 0.78; font-weight: 700; }
  .hero h1 { margin: 4px 0 2px; font-size: 20px; font-weight: 800; }
  .hero-sub { font-size: 11px; opacity: 0.85; }
  .score-badge { background: rgba(255,255,255,0.14); border: 1px solid rgba(255,255,255,0.22); border-radius: 14px; padding: 10px 14px; text-align: right; }
  .score-num { font-size: 22px; font-weight: 800; font-variant-numeric: tabular-nums; }
  .score-lbl { font-size: 10px; font-weight: 700; color: #6EE7B7; }
  .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-top: 14px; }
  .kpi { border: 1px solid #E5E7EB; border-radius: 12px; padding: 10px 12px; background: #FAF9F6; }
  .kpi.highlight { background: #ECFDF5; border-color: #A7F3D0; }
  .kpi-lbl { font-size: 9.5px; color: #64748B; font-weight: 700; text-transform: uppercase; }
  .kpi-val { font-size: 14px; font-weight: 800; margin-top: 4px; font-variant-numeric: tabular-nums; }
  .green { color: #059669; }
  .rose { color: #E11D48; }
  .section { margin-top: 16px; }
  .section-title { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #062C20; margin-bottom: 8px; border-bottom: 1.5px solid #ECFDF5; padding-bottom: 4px; }
  .analysis-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .a-box { border: 1px solid #E5E7EB; border-radius: 10px; padding: 8px 10px; }
  .a-lbl { font-size: 9.5px; color: #64748B; font-weight: 600; }
  .a-val { font-size: 13px; font-weight: 800; margin-top: 2px; font-variant-numeric: tabular-nums; }
  .stacked-bar { display: flex; height: 12px; border-radius: 999px; overflow: hidden; background: #F1F5F9; margin-bottom: 8px; }
  .legend { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px 14px; }
  .legend-item { display: flex; align-items: center; gap: 6px; font-size: 10.5px; }
  .dot { width: 8px; height: 8px; border-radius: 999px; flex-shrink: 0; }
  .legend-name { flex: 1; color: #334155; }
  .legend-val { font-variant-numeric: tabular-nums; }
  table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
  th { background: #0B4331; color: #FFFFFF; text-align: left; padding: 7px 8px; font-weight: 700; }
  td { padding: 7px 8px; border-bottom: 1px solid #E5E7EB; vertical-align: middle; }
  tr:nth-child(even) td { background: #FAF9F6; }
  .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .center { text-align: center; }
  .sub { font-size: 9.5px; color: #64748B; }
  .bar-wrap { width: 100%; height: 6px; background: #E5E7EB; border-radius: 999px; overflow: hidden; }
  .bar-fill { height: 100%; border-radius: 999px; }
  tfoot td { background: #ECFDF5 !important; font-weight: 800; color: #062C20; border-top: 1.5px solid #059669; }
  .footer { margin-top: 16px; text-align: center; font-size: 9.5px; color: #64748B; }
  @media print {
    body { background: #FFFFFF; padding: 0; }
    .sheet { border: none; border-radius: 0; padding: 0; max-width: none; }
    .no-print { display: none !important; }
  }
</style>
</head>
<body>
  ${
    includePrintButton
      ? `<div class="no-print"><button class="btn-print" onclick="window.print()">Cetak / Simpan sebagai PDF</button></div>`
      : ''
  }
  <div class="sheet">
    <div class="hero">
      <div>
        <div class="hero-brand">Saku Bebas • Laporan Keuangan</div>
        <h1>${escapeHtml(bounds.displayLabel)}</h1>
        <div class="hero-sub">${escapeHtml(bounds.rangeLabel)} • ${dashboard.used_percent}% terpakai</div>
      </div>
      <div class="score-badge">
        <div class="score-num">${analysis.score}/100</div>
        <div class="score-lbl">Skor Kesehatan • ${escapeHtml(analysis.status)}</div>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi"><div class="kpi-lbl">Pemasukan Bulanan</div><div class="kpi-val">${escapeHtml(formatRupiah(cashflow.planned_income))}</div></div>
      <div class="kpi"><div class="kpi-lbl">Pemasukan Tambahan</div><div class="kpi-val green">${escapeHtml(formatRupiah(cashflow.extra_income))}</div></div>
      <div class="kpi"><div class="kpi-lbl">Total Pengeluaran</div><div class="kpi-val rose">${escapeHtml(formatRupiah(cashflow.total_expense))}</div></div>
      <div class="kpi highlight"><div class="kpi-lbl">Total Tersisa</div><div class="kpi-val green">${escapeHtml(formatRupiah(cashflow.net_balance))}</div></div>
    </div>

    <div class="section">
      <div class="section-title">Analisis Keuangan</div>
      <div class="analysis-grid">
        <div class="a-box"><div class="a-lbl">Rasio Tabungan</div><div class="a-val green">${analysis.savings_ratio}% <span class="sub">(${escapeHtml(formatCompactRupiah(analysis.savings_amount, { withPrefix: true }))})</span></div></div>
        <div class="a-box"><div class="a-lbl">Rata-rata / Hari</div><div class="a-val">${escapeHtml(formatCompactRupiah(analysis.daily_average, { withPrefix: true }))} <span class="sub">(${analysis.days_in_month} hr)</span></div></div>
        <div class="a-box"><div class="a-lbl">vs Bulan Lalu</div><div class="a-val">${escapeHtml(vsLabel)} <span class="sub">${escapeHtml(analysis.prev_month_label ?? '')}</span></div></div>
      </div>
      <p class="sub" style="margin-top:6px;">${escapeHtml(analysis.summary_text)}</p>
    </div>

    ${
      breakdown.length > 0
        ? `<div class="section">
            <div class="section-title">Peta Penggunaan Uang (100%)</div>
            <div class="stacked-bar">${stackedBarSegments}</div>
            <div class="legend">${breakdownLegend}</div>
          </div>`
        : ''
    }

    <div class="section">
      <div class="section-title">Rincian Kantong Anggaran (${dashboard.categories.length})</div>
      <table>
        <thead>
          <tr>
            <th>Kantong</th>
            <th class="num">Dialokasikan</th>
            <th class="num">Terpakai</th>
            <th class="num">Tersisa</th>
            <th class="center" style="width:140px;">Pemakaian</th>
          </tr>
        </thead>
        <tbody>${pocketRows || '<tr><td colspan="5" class="center sub">Belum ada kantong anggaran.</td></tr>'}</tbody>
        ${
          dashboard.categories.length > 0
            ? `<tfoot><tr>
                <td>TOTAL KANTONG</td>
                <td class="num">${escapeHtml(formatRupiah(dashboard.total_allocated))}</td>
                <td class="num">${escapeHtml(formatRupiah(dashboard.total_spent))}</td>
                <td class="num">${escapeHtml(formatRupiah(totalPocketRemaining))}</td>
                <td class="center">${analysis.safe_pockets_count}/${analysis.total_pockets_count} Aman</td>
              </tr></tfoot>`
            : ''
        }
      </table>
    </div>

    <div class="section">
      <div class="section-title">Daftar Transaksi (${transactions.length})</div>
      <table>
        <thead>
          <tr>
            <th class="center" style="width:32px;">No</th>
            <th style="width:92px;">Tanggal</th>
            <th>Keterangan</th>
            <th style="width:150px;">Kantong</th>
            <th class="num" style="width:110px;">Nominal</th>
          </tr>
        </thead>
        <tbody>${txRows || '<tr><td colspan="5" class="center sub">Belum ada transaksi tercatat.</td></tr>'}</tbody>
      </table>
    </div>

    <div class="footer">Saku Bebas — "Atur uang, tanpa kaku" • Offline-First Local Report</div>
  </div>
</body>
</html>`;
  },

  async exportReport(periodId: string, format: ExportFormat): Promise<string> {
    const snapshot = await this.loadReportSnapshot(periodId);
    const bounds = getPeriodBounds(snapshot.dashboard.period.period_key);

    if (format === 'excel') {
      const { blob, fileName } = await this.buildExcelBlob(snapshot);
      return triggerBlobDownloadOrShare({
        blob,
        fileName,
        title: `Laporan Saku Bebas (${bounds.displayLabel})`,
        text: `Laporan keuangan Excel Saku Bebas untuk ${bounds.displayLabel}`,
      });
    }

    if (format === 'csv') {
      const { content, fileName } = this.buildCsvContent(snapshot);
      const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
      return triggerBlobDownloadOrShare({
        blob,
        fileName,
        title: `Laporan CSV Saku Bebas (${bounds.displayLabel})`,
        text: `Laporan keuangan CSV (UTF-8 BOM) Saku Bebas untuk ${bounds.displayLabel}`,
      });
    }

    // PDF (Cetak A4 Portrait)
    const html = this.buildPrintableHtml(snapshot, true);
    const fileName = `SakuBebas-Laporan-${snapshot.dashboard.period.period_key}.pdf`;

    if (Capacitor.isNativePlatform()) {
      const htmlFileName = `SakuBebas-Laporan-${snapshot.dashboard.period.period_key}.html`;
      const saved = await Filesystem.writeFile({
        path: htmlFileName,
        data: html,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });
      await Share.share({
        title: `Laporan PDF A4 Saku Bebas (${bounds.displayLabel})`,
        text: 'Buka di browser lalu pilih Cetak / Simpan sebagai PDF',
        url: saved.uri,
        dialogTitle: 'Simpan / Cetak Laporan PDF',
      });
      return htmlFileName;
    }

    const printWin = window.open('', '_blank', 'width=860,height=920');
    if (printWin) {
      printWin.document.open();
      printWin.document.write(html);
      printWin.document.close();
      return fileName;
    }

    // Fallback if popup blocked: download printable HTML file
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    return triggerBlobDownloadOrShare({
      blob,
      fileName: `SakuBebas-Laporan-${snapshot.dashboard.period.period_key}.html`,
      title: `Laporan Cetak A4 (${bounds.displayLabel})`,
      text: 'Laporan siap cetak PDF A4',
    });
  },
};
