import JSZip from 'jszip';
import { beforeEach, describe, expect, it } from 'vitest';

import { resetDatabaseForTesting } from '../db/database';

import { budgetService } from './budgetService';
import { excelExportService } from './excelExportService';
import { reportExportService } from './reportExportService';

describe('reportExportService (3-Format Export: ExcelJS .xlsx, PDF A4, CSV UTF-8 BOM)', () => {
  beforeEach(async () => {
    await resetDatabaseForTesting();
  });

  it('generates styled 2-sheet ExcelJS .xlsx with emerald palette, SUM formula, ySplit:4, and AutoFilter A4:F4', async () => {
    await budgetService.seedDummyData('2026-11');
    const novPeriod = (await budgetService.getActivePeriod())!;

    // Add December to verify active-month isolation
    const decPeriod = await budgetService.copyPeriodToNextMonth(novPeriod.id);
    const decDash = await budgetService.getPeriodDashboard(decPeriod.id);
    await budgetService.createTransaction({
      periodId: decPeriod.id,
      type: 'EXPENSE',
      amount: 99_000,
      categoryId: decDash.categories[0].id,
      transactionDate: '2026-12-01',
      note: 'Transaksi Khusus Desember',
    });

    const { blob, fileName, periodLabel } = await excelExportService.buildActiveMonthWorkbookBlob(novPeriod.id);

    expect(fileName).toBe('SakuBebas-Laporan-2026-11.xlsx');
    expect(periodLabel).toBe('November 2026');
    expect(blob.size).toBeGreaterThan(2500);

    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(bytes[0]).toBe(0x50); // 'P'
    expect(bytes[1]).toBe(0x4b); // 'K'

    const zip = await JSZip.loadAsync(bytes);
    const workbookXml = await zip.file('xl/workbook.xml')!.async('string');
    const stylesXml = await zip.file('xl/styles.xml')!.async('string');
    const sharedStringsFile = zip.file('xl/sharedStrings.xml');
    const sharedStringsXml = sharedStringsFile ? await sharedStringsFile.async('string') : '';
    const sheet1Xml = await zip.file('xl/worksheets/sheet1.xml')!.async('string');
    const sheet2Xml = await zip.file('xl/worksheets/sheet2.xml')!.async('string');
    const allText = workbookXml + sharedStringsXml + sheet1Xml + sheet2Xml;

    // 2 sheets: Ringkasan + Daftar Transaksi (NO Log Geser Jatah)
    expect(workbookXml).toContain('Ringkasan');
    expect(workbookXml).toContain('Daftar Transaksi');
    expect(workbookXml).not.toContain('Log Geser Jatah');

    // Emerald Vault palette #062C20 & #0B4331
    expect(stylesXml.toUpperCase()).toContain('062C20');
    expect(stylesXml.toUpperCase()).toContain('0B4331');

    // Dynamic SUM formula on Ringkasan & frozen header ySplit="4" + autoFilter A4:F4 on Daftar Transaksi
    expect(sheet1Xml).toContain('SUM(');
    expect(sheet2Xml).toContain('ySplit="4"');
    expect(sheet2Xml).toContain('A4:F4');

    // Active month included, December excluded
    expect(allText).toContain('NOVEMBER 2026');
    expect(allText).toContain('Tabungan &amp; Investasi');
    expect(allText).not.toContain('Transaksi Khusus Desember');
  }, 20_000);

  it('generates UTF-8 BOM CSV with CRLF and 5 numbered blocks [1]-[5], plus A4 Portrait PDF HTML', async () => {
    await budgetService.seedDummyData('2026-11');
    const novPeriod = (await budgetService.getActivePeriod())!;
    const snapshot = await reportExportService.loadReportSnapshot(novPeriod.id);

    // CSV verification
    const { content, fileName } = reportExportService.buildCsvContent(snapshot);
    expect(fileName).toBe('SakuBebas-Laporan-2026-11.csv');
    expect(content.startsWith('\uFEFF')).toBe(true);
    expect(content).toContain('\r\n');
    expect(content).toContain('[1] RINGKASAN KEUANGAN');
    expect(content).toContain('[2] ANALISIS KEUANGAN');
    expect(content).toContain('[3] RINCIAN KANTONG ANGGARAN');
    expect(content).toContain('[4] PETA PENGGUNAAN UANG');
    expect(content).toContain('[5] DAFTAR TRANSAKSI');
    expect(content).toContain('TOTAL');

    // PDF A4 HTML verification
    const html = reportExportService.buildPrintableHtml(snapshot, true);
    expect(html).toContain('@page { size: A4 portrait;');
    expect(html).toContain('print-color-adjust: exact');
    expect(html).toContain('Cetak / Simpan sebagai PDF');
    expect(html).toContain('91/100');
    expect(html).toContain('November 2026');
  });
});
