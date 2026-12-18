import { beforeEach, describe, expect, it } from 'vitest';

import { resetDatabaseForTesting } from '../db/database';

import { budgetService } from './budgetService';

describe('Saku Bebas v3.0 SQLite Service Layer & Accounting Rules', () => {
  beforeEach(async () => {
    await resetDatabaseForTesting();
  });

  it('seeds 4 bucket natures and 3 research-based starter packs idempotently', async () => {
    const natures = await budgetService.getBucketNatures();
    const packs = await budgetService.getStarterPacks();

    expect(natures).toHaveLength(4);
    expect(natures.map((n) => n.code)).toEqual(['NEEDS', 'SAVINGS', 'WANTS', 'SOCIAL']);

    expect(packs).toHaveLength(3);
    expect(packs[0].id).toBe('pack_50_30_20');
    expect(packs[0].items).toHaveLength(3);
    expect(packs[1].id).toBe('pack_40_30_20_10');
    expect(packs[1].items).toHaveLength(4);
    expect(packs[2].id).toBe('pack_custom');
    expect(packs[2].is_custom).toBe(1);
    expect(packs[2].items).toHaveLength(0);
  });

  it('enforces Anti-Saldo-Minus and Transaction-Based Lock on allocation & deletion', async () => {
    const period = await budgetService.initPeriod({
      periodKey: '2026-11',
      plannedIncome: 8_000_000,
    });

    const catKopi = await budgetService.upsertCategory({
      periodId: period.id,
      name: 'Kopi & Nongkrong',
      allocatedAmount: 400_000,
      bucketNatureCode: 'WANTS',
      colorHex: '#D97706',
      icon: 'coffee',
    });

    // Anti-Saldo-Minus: expense > remaining must be blocked
    await expect(
      budgetService.createTransaction({
        periodId: period.id,
        type: 'EXPENSE',
        amount: 500_000,
        categoryId: catKopi.id,
        transactionDate: '2026-11-10',
        note: 'Terlalu besar',
      }),
    ).rejects.toThrow(/melebihi sisa kantong/i);

    // Valid expense within remaining balance
    const tx = await budgetService.createTransaction({
      periodId: period.id,
      type: 'EXPENSE',
      amount: 250_000,
      categoryId: catKopi.id,
      transactionDate: '2026-11-10',
      note: 'Ngopi sore',
    });

    // Remaining is now 150.000; another 200.000 must be blocked
    await expect(
      budgetService.createTransaction({
        periodId: period.id,
        type: 'EXPENSE',
        amount: 200_000,
        categoryId: catKopi.id,
        transactionDate: '2026-11-11',
        note: 'Melebihi sisa',
      }),
    ).rejects.toThrow(/Tersisa Rp 150\.000/i);

    // Transaction-Based Lock: cannot change allocated_amount or delete pocket while linkedTxCount > 0
    await expect(
      budgetService.upsertCategory({
        id: catKopi.id,
        periodId: period.id,
        name: 'Kopi & Nongkrong',
        allocatedAmount: 800_000,
        bucketNatureCode: 'WANTS',
        colorHex: '#D97706',
        icon: 'coffee',
      }),
    ).rejects.toThrow(/Hapus dulu 1 transaksi/i);

    await expect(budgetService.deleteCategory(catKopi.id, period.id)).rejects.toThrow(/Masih ada 1 transaksi/i);

    // Renaming pocket while keeping same allocation is still allowed!
    await budgetService.upsertCategory({
      id: catKopi.id,
      periodId: period.id,
      name: 'Kopi Santai',
      allocatedAmount: 400_000,
      bucketNatureCode: 'WANTS',
      colorHex: '#D97706',
      icon: 'coffee',
    });

    // Delete the transaction -> lock unlocks automatically!
    await budgetService.softDeleteWithUndo(tx.id);
    await budgetService.upsertCategory({
      id: catKopi.id,
      periodId: period.id,
      name: 'Kopi Santai',
      allocatedAmount: 900_000,
      bucketNatureCode: 'WANTS',
      colorHex: '#D97706',
      icon: 'coffee',
    });
    const afterUpdate = await budgetService.getPeriodDashboard(period.id);
    expect(afterUpdate.categories[0].allocated_amount).toBe(900_000);
    expect(afterUpdate.categories[0].linked_tx_count).toBe(0);

    // Now delete succeeds cleanly
    await budgetService.deleteCategory(catKopi.id, period.id);
    const afterDelete = await budgetService.getPeriodDashboard(period.id);
    expect(afterDelete.categories).toHaveLength(0);
  });

  it('computes Alur Sisa Uang = (Pemasukan Bulanan + Tambahan) - Total Pengeluaran and exact 100% breakdown', async () => {
    await budgetService.seedDummyData('2026-11');

    const period = (await budgetService.getActivePeriod())!;
    expect(period.planned_income).toBe(8_000_000);

    const dash = await budgetService.getPeriodDashboard(period.id);
    expect(dash.categories).toHaveLength(5);
    expect(dash.total_allocated).toBe(8_000_000);
    expect(dash.total_spent).toBe(6_000_000);
    expect(dash.remaining_budget).toBe(2_000_000);
    expect(dash.used_percent).toBe(75);
    expect(dash.categories.every((c) => c.remaining_balance >= 0)).toBe(true);

    // Add extra income -> flows straight into Sisa Uang Bulan Ini
    await budgetService.createTransaction({
      periodId: period.id,
      type: 'INCOME',
      amount: 1_000_000,
      transactionDate: '2026-11-20',
      note: 'Bonus Proyek',
    });
    const dashAfterBonus = await budgetService.getPeriodDashboard(period.id);
    expect(dashAfterBonus.total_income).toBe(9_000_000);
    expect(dashAfterBonus.remaining_budget).toBe(3_000_000);

    // Nature breakdown always sums to exactly 100%
    const breakdown = await budgetService.getNatureBreakdown(period.id);
    expect(breakdown.reduce((sum, b) => sum + b.percent, 0)).toBe(100);
  });

  it('computes Financial Analysis (Score 91 • Sehat, 6-month trend) and executes FIFO 3-month deletion safely', async () => {
    await budgetService.seedDummyData('2026-11');
    const activePeriod = (await budgetService.getActivePeriod())!;

    const analysis = await budgetService.getFinancialAnalysis(activePeriod.id);
    expect(analysis.score).toBe(91);
    expect(analysis.status).toBe('Sehat');
    expect(analysis.savings_ratio).toBe(15);
    expect(analysis.remaining_ratio).toBe(25);
    expect(analysis.safe_pockets_count).toBe(5);
    expect(analysis.total_pockets_count).toBe(5);
    expect(analysis.trend_6_months).toHaveLength(6);
    expect(analysis.vs_last_month_percent).toBe(-18);

    // FIFO preview lists exact 3 oldest months (Jun, Jul, Agu 2026) before Nov 2026
    const preview = await budgetService.getFifoDeletePreview(activePeriod.id, 3);
    expect(preview.targetPeriods.map((p) => p.period_key)).toEqual(['2026-06', '2026-07', '2026-08']);
    expect(preview.remainingOtherCount).toBe(2);

    const deleted = await budgetService.deleteFifoOldestMonths(activePeriod.id, 3);
    expect(deleted.map((p) => p.period_key)).toEqual(['2026-06', '2026-07', '2026-08']);

    const remaining = await budgetService.getAllPeriods();
    expect(remaining.map((p) => p.period_key)).toEqual(['2026-09', '2026-10', '2026-11']);
  });

  it('supports soft-delete + undo, 1-click copy to next month, and transactional JSON backup/restore', async () => {
    const period = await budgetService.initPeriod({
      periodKey: '2026-11',
      plannedIncome: 8_000_000,
      starterPackId: 'pack_50_30_20',
    });
    await budgetService.seedFromStarterPack({
      periodId: period.id,
      starterPackId: 'pack_50_30_20',
    });

    const dash = await budgetService.getPeriodDashboard(period.id);
    expect(dash.categories).toHaveLength(3);

    const tx = await budgetService.createTransaction({
      periodId: period.id,
      type: 'EXPENSE',
      amount: 150_000,
      categoryId: dash.categories[0].id,
      note: 'Belanja mingguan',
    });

    await budgetService.softDeleteWithUndo(tx.id);
    expect((await budgetService.queryTransactions(period.id)).length).toBe(0);
    await budgetService.undoDeleteTransaction(tx.id);
    expect((await budgetService.queryTransactions(period.id)).length).toBe(1);

    const nextPeriod = await budgetService.copyPeriodToNextMonth(period.id);
    expect(nextPeriod.period_key).toBe('2026-12');
    const nextDash = await budgetService.getPeriodDashboard(nextPeriod.id);
    expect(nextDash.categories).toHaveLength(3);
    expect(nextDash.total_spent).toBe(0);

    const backup = await budgetService.exportBackupJson();
    expect(backup.app).toBe('SakuBebas');
    expect(backup.schema_version).toBe(1);
    const jsonStr = JSON.stringify(backup);

    await expect(budgetService.restoreBackupJson('{"bad":true}')).rejects.toThrow();

    await resetDatabaseForTesting();
    await budgetService.restoreBackupJson(jsonStr);
    const restoredPeriods = await budgetService.getAllPeriods();
    expect(restoredPeriods.map((p) => p.period_key)).toEqual(['2026-11', '2026-12']);
  });
});
