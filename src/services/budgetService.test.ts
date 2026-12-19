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

  it('edits existing transactions (amount, category switch, type switch) while enforcing anti-saldo-minus', async () => {
    const period = await budgetService.initPeriod({ periodKey: '2026-12', plannedIncome: 5_000_000 });
    const pocketA = await budgetService.upsertCategory({
      periodId: period.id,
      name: 'Makan',
      allocatedAmount: 1_000_000,
      bucketNatureCode: 'NEEDS',
    });
    const pocketB = await budgetService.upsertCategory({
      periodId: period.id,
      name: 'Kopi',
      allocatedAmount: 400_000,
      bucketNatureCode: 'WANTS',
    });

    const tx = await budgetService.createTransaction({
      periodId: period.id,
      type: 'EXPENSE',
      amount: 800_000,
      categoryId: pocketA.id,
      transactionDate: '2026-12-05',
      note: 'Belanja awal',
    });

    // Editing in the SAME pocket up to full allocation (1.000.000) succeeds because own amount is excluded
    await budgetService.updateTransaction({
      transactionId: tx.id,
      type: 'EXPENSE',
      amount: 950_000,
      categoryId: pocketA.id,
      transactionDate: '2026-12-06',
      note: 'Belanja revisi',
    });
    let dash = await budgetService.getPeriodDashboard(period.id);
    expect(dash.categories.find((c) => c.id === pocketA.id)?.total_spent).toBe(950_000);

    // Switching to pocketB with nominal > 400.000 is blocked (anti-saldo-minus)
    await expect(
      budgetService.updateTransaction({
        transactionId: tx.id,
        type: 'EXPENSE',
        amount: 500_000,
        categoryId: pocketB.id,
        transactionDate: '2026-12-06',
        note: 'Kelebihan',
      }),
    ).rejects.toThrow(/melebihi batas sisa kantong/i);

    // Switching to pocketB with valid nominal (300.000) releases pocketA & charges pocketB
    await budgetService.updateTransaction({
      transactionId: tx.id,
      type: 'EXPENSE',
      amount: 300_000,
      categoryId: pocketB.id,
      transactionDate: '2026-12-07',
      note: 'Pindah ke Kopi',
    });
    dash = await budgetService.getPeriodDashboard(period.id);
    expect(dash.categories.find((c) => c.id === pocketA.id)?.total_spent).toBe(0);
    expect(dash.categories.find((c) => c.id === pocketB.id)?.total_spent).toBe(300_000);
    expect(dash.categories.find((c) => c.id === pocketB.id)?.remaining_balance).toBe(100_000);

    // Switching EXPENSE -> INCOME clears category_id and adds to extra_income
    await budgetService.updateTransaction({
      transactionId: tx.id,
      type: 'INCOME',
      amount: 250_000,
      categoryId: null,
      transactionDate: '2026-12-08',
      note: 'Refund jadi pemasukan',
    });
    dash = await budgetService.getPeriodDashboard(period.id);
    expect(dash.categories.find((c) => c.id === pocketB.id)?.total_spent).toBe(0);
    expect(dash.extra_income).toBe(250_000);
  });

  it('computes dynamic filtered reports across multi-month ranges (1m/3m/6m/all) and single pocket focus', async () => {
    await budgetService.seedDummyData('2026-12');
    const activePeriod = (await budgetService.getActivePeriod())!;

    // 1. Default 1m + ALL matches v3.0 exact score & metrics
    const r1m = await budgetService.getFilteredReport({
      anchorPeriodId: activePeriod.id,
      range: '1m',
      categoryId: 'ALL',
    });
    expect(r1m.period_count).toBe(1);
    expect(r1m.cashflow.planned_income).toBe(8_000_000);
    expect(r1m.cashflow.total_expense).toBe(6_000_000);
    expect(r1m.analysis.score).toBe(91);
    expect(r1m.breakdown.reduce((s, b) => s + b.percent, 0)).toBe(100);

    // 2. 3m + ALL aggregates 3 months (Okt, Nov, Des 2026)
    const r3m = await budgetService.getFilteredReport({
      anchorPeriodId: activePeriod.id,
      range: '3m',
      categoryId: 'ALL',
    });
    expect(r3m.period_count).toBe(3);
    expect(r3m.cashflow.planned_income).toBe(24_000_000);
    // Okt (~5.8jt) + Nov (~7.32jt) + Des (6.0jt) = 19.12jt
    expect(r3m.cashflow.total_expense).toBe(19_120_000);
    expect(r3m.breakdown.reduce((s, b) => s + b.percent, 0)).toBe(100);
    expect(r3m.analysis.trend_6_months.filter((t) => t.is_active).length).toBe(3);

    // 3. 6m + single pocket ("Kopi & Nongkrong") filters expenses, donut share, and trend bars to that pocket
    const kopi = r3m.available_categories.find((c) => c.name === 'Kopi & Nongkrong')!;
    const rKopi = await budgetService.getFilteredReport({
      anchorPeriodId: activePeriod.id,
      range: '6m',
      categoryId: kopi.id,
    });
    expect(rKopi.period_count).toBe(6);
    expect(rKopi.selected_category_name).toBe('Kopi & Nongkrong');
    expect(rKopi.pocket_allocated_total).toBe(4_800_000);
    // 400k + 450k + 400k + 450k + 700k + 400k = 2.800.000
    expect(rKopi.cashflow.total_expense).toBe(2_800_000);
    expect(rKopi.pocket_remaining_total).toBe(2_000_000);
    expect(rKopi.breakdown.reduce((s, b) => s + b.percent, 0)).toBe(100);
    expect(rKopi.breakdown[0].label).toBe('Kopi & Nongkrong');
    expect(rKopi.analysis.trend_6_months[5].total_expense).toBe(400_000);

    // 4. Savings pocket scores positively when achieved (75% saved -> score 75 Sehat)
    const savings = r3m.available_categories.find((c) => c.name === 'Tabungan & Investasi')!;
    const rSavings1m = await budgetService.getFilteredReport({
      anchorPeriodId: activePeriod.id,
      range: '1m',
      categoryId: savings.id,
    });
    expect(rSavings1m.analysis.score).toBe(75);
    expect(rSavings1m.analysis.status).toBe('Sehat');
  });

  it('maintains exact mathematical reconciliation across Kantong, Transaksi, and Laporan (1m/3m/6m/all + pocket filter) after mutations', async () => {
    await budgetService.seedDummyData('2026-12');
    const allPeriods = await budgetService.getAllPeriods();
    const nov = allPeriods.find((p) => p.period_key === '2026-11')!;
    const dec = allPeriods.find((p) => p.period_key === '2026-12')!;

    // Mutate real data: add extra income in Nov, edit an expense in Dec, soft-delete one tx in Dec
    await budgetService.createTransaction({
      periodId: nov.id,
      type: 'INCOME',
      amount: 500_000,
      transactionDate: '2026-11-30',
      note: 'Bonus 30 November',
    });
    const decTxs = await budgetService.queryTransactions(dec.id);
    const makanTx = decTxs.find((t) => t.note === 'Isi Bensin & Makan Harian')!;
    await budgetService.updateTransaction({
      transactionId: makanTx.id,
      type: 'EXPENSE',
      amount: 350_000,
      categoryId: makanTx.category_id,
      transactionDate: '2026-12-05',
      note: 'Revisi 5 Desember',
    });
    const kopiTx = decTxs.find((t) => t.note === 'Ngopi & Kerja di Cafe')!;
    await budgetService.softDeleteWithUndo(kopiTx.id);

    // Verify 1-to-1 alignment for EVERY single month: Kantong === Transaksi === Laporan(1m)
    const perMonthDashboards = [];
    for (const p of allPeriods) {
      const dash = await budgetService.getPeriodDashboard(p.id);
      const txs = await budgetService.queryTransactions(p.id);
      const rep1m = await budgetService.getFilteredReport({ anchorPeriodId: p.id, range: '1m', categoryId: 'ALL' });

      const txExpenseSum = txs.filter((t) => t.type === 'EXPENSE').reduce((s, t) => s + t.amount, 0);
      const txIncomeSum = txs.filter((t) => t.type === 'INCOME').reduce((s, t) => s + t.amount, 0);

      expect(dash.total_spent).toBe(txExpenseSum);
      expect(dash.extra_income).toBe(txIncomeSum);
      expect(rep1m.cashflow.total_expense).toBe(dash.total_spent);
      expect(rep1m.cashflow.extra_income).toBe(dash.extra_income);
      expect(rep1m.cashflow.total_income).toBe(dash.total_income);
      expect(rep1m.cashflow.net_balance).toBe(dash.remaining_budget);
      expect(rep1m.breakdown.reduce((s, b) => s + b.amount, 0)).toBe(dash.total_spent);
      expect(rep1m.breakdown.reduce((s, b) => s + b.percent, 0)).toBe(100);
      perMonthDashboards.push({ period: p, dash, txs });
    }

    // Verify multi-month (3m & 6m) sums equal exact sum of individual month dashboards
    for (const [range, sliceCount] of [
      ['3m', 3],
      ['6m', 6],
    ] as const) {
      const expectedSlice = perMonthDashboards.slice(-sliceCount);
      const rep = await budgetService.getFilteredReport({ anchorPeriodId: dec.id, range, categoryId: 'ALL' });
      expect(rep.cashflow.planned_income).toBe(expectedSlice.reduce((s, m) => s + m.dash.period.planned_income, 0));
      expect(rep.cashflow.extra_income).toBe(expectedSlice.reduce((s, m) => s + m.dash.extra_income, 0));
      expect(rep.cashflow.total_expense).toBe(expectedSlice.reduce((s, m) => s + m.dash.total_spent, 0));
      expect(rep.cashflow.net_balance).toBe(expectedSlice.reduce((s, m) => s + m.dash.remaining_budget, 0));
      expect(rep.breakdown.reduce((s, b) => s + b.amount, 0)).toBe(rep.cashflow.total_expense);
      expect(rep.breakdown.reduce((s, b) => s + b.percent, 0)).toBe(100);

      // Verify per-pocket filter alignment across the same range
      const makanCat = rep.available_categories.find((c) => c.name === 'Makan & Transport')!;
      const repPocket = await budgetService.getFilteredReport({
        anchorPeriodId: dec.id,
        range,
        categoryId: makanCat.id,
      });
      const expectedPocketSpent = expectedSlice.reduce(
        (s, m) => s + (m.dash.categories.find((c) => c.id === makanCat.id)?.total_spent ?? 0),
        0,
      );
      const expectedPocketAlloc = expectedSlice.reduce(
        (s, m) => s + (m.dash.categories.find((c) => c.id === makanCat.id)?.allocated_amount ?? 0),
        0,
      );
      const expectedPocketTxCount = expectedSlice.reduce(
        (s, m) => s + m.txs.filter((t) => t.type === 'EXPENSE' && t.category_id === makanCat.id).length,
        0,
      );
      expect(repPocket.cashflow.total_expense).toBe(expectedPocketSpent);
      expect(repPocket.cashflow.expense_count).toBe(expectedPocketTxCount);
      expect(repPocket.pocket_allocated_total).toBe(expectedPocketAlloc);
      expect(repPocket.pocket_remaining_total).toBe(expectedPocketAlloc - expectedPocketSpent);
      expect(repPocket.breakdown.reduce((s, b) => s + b.amount, 0)).toBe(rep.cashflow.total_expense);
      expect(repPocket.breakdown.reduce((s, b) => s + b.percent, 0)).toBe(100);
    }
  });
});
