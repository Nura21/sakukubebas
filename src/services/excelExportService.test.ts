import { unzipSync, strFromU8 } from 'fflate';
import { beforeEach, describe, expect, it } from 'vitest';

import { resetDatabaseForTesting } from '../db/database';

import { budgetService } from './budgetService';
import { excelExportService } from './excelExportService';

describe('excelExportService (Styled 3-sheet Active Month XLSX)', () => {
  beforeEach(async () => {
    await resetDatabaseForTesting();
  });

  it('generates a valid styled 3-sheet .xlsx workbook containing only the active month data', async () => {
    await budgetService.seedDummyData('2026-11');
    const novPeriod = (await budgetService.getActivePeriod())!;

    // Also add a second month (2026-12) with distinct transaction to prove isolation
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

    // Export ONLY November 2026
    const { blob, fileName, periodLabel } = await excelExportService.buildActiveMonthWorkbookBlob(novPeriod.id);

    expect(fileName).toBe('SakuBebas-Laporan-2026-11.xlsx');
    expect(periodLabel).toBe('November 2026');
    expect(blob.size).toBeGreaterThan(2000);

    // Inspect actual OOXML zip structure
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(bytes[0]).toBe(0x50); // 'P'
    expect(bytes[1]).toBe(0x4b); // 'K'

    const archive = unzipSync(bytes);
    const workbookXml = strFromU8(archive['xl/workbook.xml']);
    const stylesXml = strFromU8(archive['xl/styles.xml']);
    const sharedStringsXml = archive['xl/sharedStrings.xml'] ? strFromU8(archive['xl/sharedStrings.xml']) : '';
    const sheet1Xml = strFromU8(archive['xl/worksheets/sheet1.xml']);
    const sheet2Xml = strFromU8(archive['xl/worksheets/sheet2.xml']);
    const allText = workbookXml + sharedStringsXml + sheet1Xml + sheet2Xml;

    // Verify all 3 sheets exist with clear Indonesian names
    expect(workbookXml).toContain('Ringkasan');
    expect(workbookXml).toContain('Riwayat Transaksi');
    expect(workbookXml).toContain('Log Geser Jatah');

    // Verify colored headers (#181B24 obsidian banner & #4338CA indigo table headers)
    expect(stylesXml.toUpperCase()).toContain('181B24');
    expect(stylesXml.toUpperCase()).toContain('4338CA');

    // Verify November data present and December data excluded
    expect(allText).toContain('November 2026');
    expect(allText).toContain('Tabungan &amp; Investasi');
    expect(allText).toContain('Bonus Proyek Freelance');
    expect(allText).not.toContain('Transaksi Khusus Desember');
  });
});
