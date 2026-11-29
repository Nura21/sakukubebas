import { beforeEach, describe, expect, it } from 'vitest';

import { resetDatabaseForTesting } from '../db/database';

import { budgetService } from './budgetService';

describe('SakuBebas SQLite 11-Table Service Layer', () => {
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

  it('computes 4 card states (savings_complete, warning, normal, over) & reallocate guardrails', async () => {
    const period = await budgetService.initPeriod({
      periodKey: '2026-11',
      plannedIncome: 8_000_000,
      starterPackId: 'pack_40_30_20_10',
    });

    const catSavings = await budgetService.upsertCategory({
      periodId: period.id,
      name: 'Tabungan & Investasi',
      allocatedAmount: 1_600_000,
      bucketNatureCode: 'SAVINGS',
      colorHex: '#10B981',
      icon: 'piggy',
    });
    const catKos = await budgetService.upsertCategory({
      periodId: period.id,
      name: 'Kos & Tagihan Rutin',
      allocatedAmount: 2_400_000,
      bucketNatureCode: 'NEEDS',
      colorHex: '#2563EB',
      icon: 'home',
    });
    const catMakan = await budgetService.upsertCategory({
      periodId: period.id,
      name: 'Makan & Transport',
      allocatedAmount: 2_200_000,
      bucketNatureCode: 'NEEDS',
      colorHex: '#0891B2',
      icon: 'utensils',
    });
    const catKopi = await budgetService.upsertCategory({
      periodId: period.id,
      name: 'Kopi & Nongkrong',
      allocatedAmount: 700_000,
      bucketNatureCode: 'WANTS',
      colorHex: '#D97706',
      icon: 'coffee',
    });

    // Record expenses matching Blueprint pages 6-7
    await budgetService.createTransaction({
      periodId: period.id,
      type: 'EXPENSE',
      amount: 1_600_000,
      categoryId: catSavings.id,
      transactionDate: '2026-11-02',
      note: 'Sisihkan Tabungan',
      tags: ['kantor'],
    });
    await budgetService.createTransaction({
      periodId: period.id,
      type: 'EXPENSE',
      amount: 2_200_000,
      categoryId: catKos.id,
      transactionDate: '2026-11-03',
      note: 'Bayar Kos + Listrik',
    });
    await budgetService.createTransaction({
      periodId: period.id,
      type: 'EXPENSE',
      amount: 1_350_000,
      categoryId: catMakan.id,
      transactionDate: '2026-11-12',
      note: 'Makan Siang & Transport',
      tags: ['kantor'],
    });
    await budgetService.createTransaction({
      periodId: period.id,
      type: 'EXPENSE',
      amount: 820_000,
      categoryId: catKopi.id,
      transactionDate: '2026-11-20',
      note: 'Ngopi & Makan Bareng Teman',
      tags: ['akhir-pekan'],
    });
    // Record bonus income without affecting category budgets
    await budgetService.createTransaction({
      periodId: period.id,
      type: 'INCOME',
      amount: 1_500_000,
      transactionDate: '2026-11-15',
      note: 'Bonus Proyek Freelance',
      tags: ['kantor'],
    });

    const dash = await budgetService.getPeriodDashboard(period.id);
    const byName = new Map(dash.categories.map((c) => [c.name, c]));

    expect(byName.get('Tabungan & Investasi')?.status).toBe('savings_complete');
    expect(byName.get('Kos & Tagihan Rutin')?.status).toBe('warning'); // 92%
    expect(byName.get('Makan & Transport')?.status).toBe('normal'); // 61%
    expect(byName.get('Kopi & Nongkrong')?.status).toBe('over'); // -120.000
    expect(byName.get('Kopi & Nongkrong')?.remaining_balance).toBe(-120_000);

    // Guardrail: cannot reallocate more than donor remaining_balance (850.000)
    await expect(
      budgetService.reallocateBudget({
        periodId: period.id,
        fromCategoryId: catMakan.id,
        toCategoryId: catKopi.id,
        amount: 900_000,
      }),
    ).rejects.toThrow(/melebihi sisa saldo/i);

    // Valid reallocate: 120.000 from Makan -> Kopi
    await budgetService.reallocateBudget({
      periodId: period.id,
      fromCategoryId: catMakan.id,
      toCategoryId: catKopi.id,
      amount: 120_000,
      reason: 'Tutup selisih akhir pekan',
    });

    const afterRealloc = await budgetService.getPeriodDashboard(period.id);
    const kopiAfter = afterRealloc.categories.find((c) => c.id === catKopi.id)!;
    const makanAfter = afterRealloc.categories.find((c) => c.id === catMakan.id)!;
    expect(kopiAfter.effective_budget).toBe(820_000);
    expect(kopiAfter.remaining_balance).toBe(0);
    expect(makanAfter.remaining_balance).toBe(730_000);

    // Actual Cashflow includes bonus freelance
    const cf = await budgetService.getActualCashflow(period.id);
    expect(cf.total_income).toBe(9_500_000);
    expect(cf.total_expense).toBe(5_970_000);
    expect(cf.net_balance).toBe(3_530_000);

    // Tag filter works
    const kantorTxs = await budgetService.queryTransactions(period.id, { tag: 'kantor' });
    expect(kantorTxs).toHaveLength(3);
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
      tags: ['keluarga'],
    });

    // Soft-delete + Undo
    await budgetService.softDeleteWithUndo(tx.id);
    expect((await budgetService.queryTransactions(period.id)).length).toBe(0);
    await budgetService.undoDeleteTransaction(tx.id);
    expect((await budgetService.queryTransactions(period.id)).length).toBe(1);

    // Copy to Next Month (2026-12)
    const nextPeriod = await budgetService.copyPeriodToNextMonth(period.id);
    expect(nextPeriod.period_key).toBe('2026-12');
    const nextDash = await budgetService.getPeriodDashboard(nextPeriod.id);
    expect(nextDash.categories).toHaveLength(3);
    expect(nextDash.total_spent).toBe(0);

    // Export & Restore JSON Backup v1
    const backup = await budgetService.exportBackupJson();
    expect(backup.app).toBe('SakuBebas');
    expect(backup.schema_version).toBe(1);
    const jsonStr = JSON.stringify(backup);

    // Reject corrupted JSON
    await expect(budgetService.restoreBackupJson('{"bad":true}')).rejects.toThrow();

    // Reset DB and restore backup cleanly
    await resetDatabaseForTesting();
    await budgetService.restoreBackupJson(jsonStr);
    const restoredPeriods = await budgetService.getAllPeriods();
    expect(restoredPeriods.map((p) => p.period_key)).toEqual(['2026-12', '2026-11']);
  });

  it('serializes concurrent reallocations via mutex and preserves history on archive/rollback', async () => {
    const period = await budgetService.initPeriod({
      periodKey: '2026-11',
      plannedIncome: 5_000_000,
    });
    const donor = await budgetService.upsertCategory({
      periodId: period.id,
      name: 'Makan',
      allocatedAmount: 500_000,
      bucketNatureCode: 'NEEDS',
    });
    const receiver = await budgetService.upsertCategory({
      periodId: period.id,
      name: 'Kopi',
      allocatedAmount: 100_000,
      bucketNatureCode: 'WANTS',
    });

    // Fire two concurrent 350.000 reallocations from a 500.000 donor:
    // Mutex + in-transaction balance check ensures exactly one succeeds and one rejects!
    const results = await Promise.allSettled([
      budgetService.reallocateBudget({
        periodId: period.id,
        fromCategoryId: donor.id,
        toCategoryId: receiver.id,
        amount: 350_000,
        reason: 'Transfer A',
      }),
      budgetService.reallocateBudget({
        periodId: period.id,
        fromCategoryId: donor.id,
        toCategoryId: receiver.id,
        amount: 350_000,
        reason: 'Transfer B',
      }),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const dash = await budgetService.getPeriodDashboard(period.id);
    const donorAfter = dash.categories.find((c) => c.id === donor.id)!;
    expect(donorAfter.remaining_balance).toBe(150_000);

    // Record expense then archive category: hidden from active dashboard, transaction stays in Riwayat!
    await budgetService.createTransaction({
      periodId: period.id,
      type: 'EXPENSE',
      amount: 50_000,
      categoryId: receiver.id,
      transactionDate: '2026-11-10',
      note: 'Es kopi susu',
    });
    await budgetService.toggleArchive(receiver.id, true, period.id);
    const afterArchiveDash = await budgetService.getPeriodDashboard(period.id);
    expect(afterArchiveDash.categories.some((c) => c.id === receiver.id)).toBe(false);
    const history = await budgetService.queryTransactions(period.id);
    expect(history).toHaveLength(1);
    expect(history[0].note).toBe('Es kopi susu');

    // Invalid backup with broken FK reference must roll back atomically without wiping existing data
    const brokenBackup = await budgetService.exportBackupJson();
    brokenBackup.data.transactions.push({
      id: 'tx-broken-fk',
      period_id: 'non-existent-period',
      category_id: receiver.id,
      type: 'EXPENSE',
      amount: 10_000,
      transaction_date: '2026-11-11',
      note: 'Corrupt',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      deleted_at: null,
    });

    await expect(budgetService.restoreBackupJson(JSON.stringify(brokenBackup))).rejects.toThrow();
    const stillIntact = await budgetService.queryTransactions(period.id);
    expect(stillIntact).toHaveLength(1);
    expect(stillIntact[0].note).toBe('Es kopi susu');
  });

  it('handles irregular income (plafon Rp 0), uncategorized nature breakdown, and switching starter packs safely', async () => {
    const period = await budgetService.initPeriod({
      periodKey: '2026-11',
      plannedIncome: 0,
      starterPackId: 'pack_custom',
    });

    // Free custom category without bucket_nature_code -> grouped under OTHER in Donut breakdown
    const catBebas = await budgetService.upsertCategory({
      periodId: period.id,
      name: 'Hobi Fotografi',
      allocatedAmount: 500_000,
      bucketNatureCode: null,
      colorHex: '#4338CA',
      icon: 'gamepad',
    });

    await budgetService.createTransaction({
      periodId: period.id,
      type: 'INCOME',
      amount: 3_000_000,
      transactionDate: '2026-11-05',
      note: 'Fee Freelance Desain',
    });
    await budgetService.createTransaction({
      periodId: period.id,
      type: 'EXPENSE',
      amount: 200_000,
      categoryId: catBebas.id,
      transactionDate: '2026-11-06',
      note: 'Beli strap kamera',
      tags: ['hobi'],
    });

    const cashflow = await budgetService.getActualCashflow(period.id);
    expect(cashflow.planned_income).toBe(0);
    expect(cashflow.extra_income).toBe(3_000_000);
    expect(cashflow.total_income).toBe(3_000_000);
    expect(cashflow.net_balance).toBe(2_800_000);

    const breakdown = await budgetService.getNatureBreakdown(period.id);
    expect(breakdown).toHaveLength(1);
    expect(breakdown[0].code).toBe('OTHER');
    expect(breakdown[0].percent).toBe(100);

    // Search filter matches both note and category name
    expect(await budgetService.queryTransactions(period.id, { search: 'strap' })).toHaveLength(1);
    expect(await budgetService.queryTransactions(period.id, { search: 'fotografi' })).toHaveLength(1);
    expect(await budgetService.queryTransactions(period.id, { type: 'INCOME' })).toHaveLength(1);

    // Switch starter pack with replaceExisting: true -> old category archived, history preserved
    await budgetService.seedFromStarterPack({
      periodId: period.id,
      starterPackId: 'pack_50_30_20',
      replaceExisting: true,
    });
    const allCats = await budgetService.getAllCategoriesWithBudget(period.id);
    expect(allCats.filter((c) => c.is_archived === 0)).toHaveLength(3);
    expect(allCats.filter((c) => c.is_archived === 1)).toHaveLength(1);
    expect(await budgetService.queryTransactions(period.id)).toHaveLength(2);
  });

  it('seeds exact Blueprint dummy dataset (5 categories, 4 states, 6 txs) and clears cleanly from Settings', async () => {
    await budgetService.seedDummyData('2026-11');

    const period = await budgetService.getActivePeriod();
    expect(period?.planned_income).toBe(8_000_000);

    const dash = await budgetService.getPeriodDashboard(period!.id);
    expect(dash.categories).toHaveLength(5);
    expect(dash.total_allocated).toBe(7_700_000);
    expect(dash.unallocated_amount).toBe(300_000);
    expect(dash.total_spent).toBe(6_570_000);
    expect(dash.remaining_budget).toBe(1_130_000);
    expect(dash.used_percent).toBe(85);
    expect(dash.has_over_budget).toBe(true);

    const cf = await budgetService.getActualCashflow(period!.id);
    expect(cf.total_income).toBe(9_500_000);
    expect(cf.total_expense).toBe(6_570_000);
    expect(cf.net_balance).toBe(2_930_000);
    expect(await budgetService.getSetting('is_dummy_data')).toBe('1');

    // Clear all dummy data and stay on empty canvas
    await budgetService.clearAllData(false);
    expect(await budgetService.getSetting('is_dummy_data')).toBe('0');
    expect(await budgetService.getSetting('has_cleared_dummy')).toBe('1');
    const cleanPeriod = await budgetService.getActivePeriod();
    const cleanDash = await budgetService.getPeriodDashboard(cleanPeriod!.id);
    expect(cleanDash.categories).toHaveLength(0);
    expect(cleanDash.total_spent).toBe(0);

    // Clear all and restart onboarding
    await budgetService.clearAllData(true);
    expect(await budgetService.getSetting('has_completed_onboarding')).toBe('0');
    expect(await budgetService.getAllPeriods()).toHaveLength(0);
  });
});
