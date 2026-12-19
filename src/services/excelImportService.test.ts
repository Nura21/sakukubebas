import type ExcelJS from 'exceljs';
import { beforeEach, describe, expect, it } from 'vitest';

import { resetDatabaseForTesting } from '../db/database';

import { budgetService } from './budgetService';
import { excelExportService } from './excelExportService';
import { excelImportService } from './excelImportService';

async function createWorkbookBuffer(build: (wb: ExcelJS.Workbook) => void): Promise<ArrayBuffer> {
  const excelMod = await import('exceljs');
  const WorkbookCtor = (excelMod.default?.Workbook ?? excelMod.Workbook) as typeof ExcelJS.Workbook;
  const wb = new WorkbookCtor();
  build(wb);
  const raw = await wb.xlsx.writeBuffer();
  return raw instanceof ArrayBuffer ? raw : new Uint8Array(raw).buffer;
}

describe('excelImportService (Official Multi-Month / Backfill Excel Import + Clear All Data)', () => {
  beforeEach(async () => {
    await resetDatabaseForTesting();
  });

  it('generates official template and imports 3 backfill months (Jan–Mar) while December exists', async () => {
    // Active current month is December 2026
    const dec = await budgetService.initPeriod({ periodKey: '2026-12', plannedIncome: 10_000_000 });
    await budgetService.upsertCategory({
      periodId: dec.id,
      name: 'Liburan Akhir Tahun',
      allocatedAmount: 2_000_000,
      bucketNatureCode: 'WANTS',
    });

    // Build official template (contains 2026-01, 2026-02, 2026-03) and import it
    const { blob, fileName } = await excelImportService.buildTemplateWorkbookBlob();
    expect(fileName).toBe('Template-Impor-SakuBebas.xlsx');
    expect(blob.size).toBeGreaterThan(2500);

    const preview = await excelImportService.parseExcelImportBuffer(await blob.arrayBuffer());
    expect(preview.periods.map((p) => p.period_key)).toEqual(['2026-01', '2026-02', '2026-03']);
    expect(preview.totalTransactions).toBe(9);
    expect(preview.autoAdjustedCount).toBe(0);

    const result = await excelImportService.commitExcelImport(preview, 'merge');
    expect(result.importedPeriods).toBe(3);
    expect(result.importedTransactions).toBe(9);
    expect(result.latestPeriodLabel).toBe('Maret 2026');

    // Verify chronological SQLite storage: Jan, Feb, Mar, Dec all present
    const allPeriods = await budgetService.getAllPeriods();
    expect(allPeriods.map((p) => p.period_key)).toEqual(['2026-01', '2026-02', '2026-03', '2026-12']);

    // Verify January dashboard data & extra income
    const janPeriod = allPeriods.find((p) => p.period_key === '2026-01')!;
    const janDash = await budgetService.getPeriodDashboard(janPeriod.id);
    expect(janDash.period.planned_income).toBe(8_000_000);
    expect(janDash.extra_income).toBe(1_000_000);
    expect(janDash.total_spent).toBe(4_800_000);
    expect(janDash.remaining_budget).toBe(4_200_000);
    expect(janDash.categories.length).toBe(5);
    expect(janDash.categories.every((c) => c.remaining_balance >= 0)).toBe(true);

    // Verify shared category ID reuse across months ("Tabungan & Investasi" in Jan & Feb)
    const febPeriod = allPeriods.find((p) => p.period_key === '2026-02')!;
    const febDash = await budgetService.getPeriodDashboard(febPeriod.id);
    const janSaving = janDash.categories.find((c) => c.name === 'Tabungan & Investasi')!;
    const febSaving = febDash.categories.find((c) => c.name === 'Tabungan & Investasi')!;
    expect(janSaving.id).toBe(febSaving.id);

    // Verify existing December data untouched
    const decDash = await budgetService.getPeriodDashboard(dec.id);
    expect(decDash.period.planned_income).toBe(10_000_000);
    expect(decDash.categories.some((c) => c.name === 'Liburan Akhir Tahun')).toBe(true);
  }, 20_000);

  it('auto-reconciles pocket allocations & missing planned income for anti-saldo-minus', async () => {
    const buffer = await createWorkbookBuffer((wb) => {
      const wsKantong = wb.addWorksheet('Kantong');
      wsKantong.addRow(['Bulan (YYYY-MM)', 'Nama Kantong', 'Kelompok', 'Dialokasikan (Rp)']);
      wsKantong.addRow(['2026-04', 'Makan Harian', 'Kebutuhan Wajib', 'Rp 500.000,00']);

      const wsTx = wb.addWorksheet('Transaksi');
      wsTx.addRow(['Tanggal (YYYY-MM-DD)', 'Tipe', 'Nama Kantong', 'Nominal (Rp)', 'Keterangan']);
      wsTx.addRow(['2026-04-05', 'Pengeluaran', 'Makan Harian', 750_000, 'Belanja bulanan']);
      wsTx.addRow(['2026-04-10', 'Pengeluaran', 'Transportasi', 300_000, 'Bensin & tol']);
    });

    const preview = await excelImportService.parseExcelImportBuffer(buffer);
    expect(preview.autoAdjustedCount).toBe(2);
    expect(preview.warnings.length).toBeGreaterThanOrEqual(2);
    expect(preview.periods[0].planned_income).toBe(1_050_000);

    await excelImportService.commitExcelImport(preview, 'replace_periods');
    const april = (await budgetService.getAllPeriods()).find((p) => p.period_key === '2026-04')!;
    const dash = await budgetService.getPeriodDashboard(april.id);
    expect(dash.total_allocated).toBe(1_050_000);
    expect(dash.total_spent).toBe(1_050_000);
    expect(dash.remaining_budget).toBe(0);
    expect(dash.categories.every((c) => c.remaining_balance >= 0)).toBe(true);
  }, 20_000);

  it('replaces only matching periods in replace_periods mode without affecting other months', async () => {
    const { blob } = await excelImportService.buildTemplateWorkbookBlob();
    const initialPreview = await excelImportService.parseExcelImportBuffer(await blob.arrayBuffer());
    await excelImportService.commitExcelImport(initialPreview, 'merge');

    // Replace only 2026-02
    const febReplacement = await createWorkbookBuffer((wb) => {
      const wsP = wb.addWorksheet('Periode');
      wsP.addRow(['Bulan (YYYY-MM)', 'Pemasukan Bulanan (Rp)']);
      wsP.addRow(['2026-02', 9_000_000]);

      const wsK = wb.addWorksheet('Kantong');
      wsK.addRow(['Bulan (YYYY-MM)', 'Nama Kantong', 'Kelompok', 'Dialokasikan (Rp)']);
      wsK.addRow(['2026-02', 'Kantong Baru Feb', 'Simpanan', 4_000_000]);

      const wsT = wb.addWorksheet('Transaksi');
      wsT.addRow(['Tanggal (YYYY-MM-DD)', 'Tipe', 'Nama Kantong', 'Nominal (Rp)', 'Keterangan']);
      wsT.addRow(['2026-02-15', 'Pengeluaran', 'Kantong Baru Feb', 1_000_000, 'Setoran Feb']);
    });

    const preview = await excelImportService.parseExcelImportBuffer(febReplacement);
    await excelImportService.commitExcelImport(preview, 'replace_periods');

    const periods = await budgetService.getAllPeriods();
    expect(periods.map((p) => p.period_key)).toEqual(['2026-01', '2026-02', '2026-03']);

    const febDash = await budgetService.getPeriodDashboard(periods[1].id);
    expect(febDash.period.planned_income).toBe(9_000_000);
    expect(febDash.categories.map((c) => c.name)).toEqual(['Kantong Baru Feb']);
    expect(febDash.total_spent).toBe(1_000_000);

    // January remains untouched
    const janDash = await budgetService.getPeriodDashboard(periods[0].id);
    expect(janDash.categories.length).toBe(5);
  }, 20_000);

  it('rejects legacy exported report Excel files and unrelated spreadsheets with clear Indonesian errors', async () => {
    await budgetService.seedDummyData('2026-11');
    const nov = (await budgetService.getActivePeriod())!;
    const { blob: exportedReportBlob } = await excelExportService.buildActiveMonthWorkbookBlob(nov.id);

    await expect(excelImportService.parseExcelImportBuffer(await exportedReportBlob.arrayBuffer())).rejects.toThrow(
      /Format file Excel tidak sesuai template resmi Saku Bebas/i,
    );

    const randomBuf = await createWorkbookBuffer((wb) => {
      const ws = wb.addWorksheet('Sheet1');
      ws.addRow(['A', 'B', 'C']);
      ws.addRow([1, 2, 3]);
    });
    await expect(excelImportService.parseExcelImportBuffer(randomBuf)).rejects.toThrow(
      /Format file Excel tidak sesuai template resmi Saku Bebas/i,
    );
  }, 20_000);

  it('supports Clear All Data followed immediately by multi-month Excel import', async () => {
    await budgetService.seedDummyData('2026-12');
    expect((await budgetService.getAllPeriods()).length).toBe(6);

    // Clear all data (keep app ready on empty current month)
    await budgetService.clearAllData(false);
    const afterClear = await budgetService.getAllPeriods();
    expect(afterClear.length).toBe(1);
    const emptyDash = await budgetService.getPeriodDashboard(afterClear[0].id);
    expect(emptyDash.categories.length).toBe(0);
    expect(emptyDash.total_spent).toBe(0);

    // Immediately import 3 backfill months from official template
    const { blob } = await excelImportService.buildTemplateWorkbookBlob();
    const preview = await excelImportService.parseExcelImportBuffer(await blob.arrayBuffer());
    await excelImportService.commitExcelImport(preview, 'merge');

    const periodsAfterImport = await budgetService.getAllPeriods();
    expect(periodsAfterImport.map((p) => p.period_key)).toEqual(
      expect.arrayContaining(['2026-01', '2026-02', '2026-03']),
    );
  }, 20_000);

  it('supports selective multi-month deletion and select-all deletion via deletePeriodsByIds', async () => {
    await budgetService.seedDummyData('2026-12');
    const summaries = await budgetService.getPeriodDeletionSummaries();
    expect(summaries.length).toBe(6);
    expect(summaries[5].period_key).toBe('2026-12');
    expect(summaries[5].tx_count).toBe(9);

    // Delete 2 specific months including active month (2026-07 & 2026-12) -> switches active to 2026-11
    const partialRes = await budgetService.deletePeriodsByIds([summaries[0].id, summaries[5].id], false);
    expect(partialRes).toEqual({ deletedCount: 2, clearedAll: false });
    const afterPartial = await budgetService.getAllPeriods();
    expect(afterPartial.map((p) => p.period_key)).toEqual(['2026-08', '2026-09', '2026-10', '2026-11']);
    expect((await budgetService.getActivePeriod())?.period_key).toBe('2026-11');

    // Select all remaining months -> clears all data cleanly & creates empty current month
    const allRes = await budgetService.deletePeriodsByIds(
      afterPartial.map((p) => p.id),
      false,
    );
    expect(allRes).toEqual({ deletedCount: 4, clearedAll: true });
    const remainingSummaries = await budgetService.getPeriodDeletionSummaries();
    expect(remainingSummaries.length).toBe(1);
    expect(remainingSummaries[0].tx_count).toBe(0);
    expect(remainingSummaries[0].pocket_count).toBe(0);
  });
});
