import { v4 as uuidv4 } from 'uuid';

import { getDatabase } from '../db/database';
import type { BucketNatureCode } from '../types/budget';
import { getPeriodBounds, getPeriodKey } from '../utils/format';

interface DummyCategorySeed {
  name: string;
  icon: string;
  colorHex: string;
  nature: BucketNatureCode;
  allocated: number;
  sortOrder: number;
}

const DUMMY_CATEGORIES: DummyCategorySeed[] = [
  {
    name: 'Tabungan & Investasi',
    icon: 'piggy',
    colorHex: '#10B981',
    nature: 'SAVINGS',
    allocated: 1_600_000,
    sortOrder: 1,
  },
  {
    name: 'Dana Sosial & Orang Tua',
    icon: 'heart',
    colorHex: '#7C3AED',
    nature: 'SOCIAL',
    allocated: 800_000,
    sortOrder: 2,
  },
  {
    name: 'Kos & Tagihan Rutin',
    icon: 'home',
    colorHex: '#2563EB',
    nature: 'NEEDS',
    allocated: 2_400_000,
    sortOrder: 3,
  },
  {
    name: 'Makan & Transport',
    icon: 'utensils',
    colorHex: '#0891B2',
    nature: 'NEEDS',
    allocated: 2_200_000,
    sortOrder: 4,
  },
  {
    name: 'Kopi & Nongkrong',
    icon: 'coffee',
    colorHex: '#D97706',
    nature: 'WANTS',
    allocated: 700_000,
    sortOrder: 5,
  },
];

export const demoDataService = {
  /**
   * Seeds the exact Master Blueprint demo dataset:
   * - Plafon Rp 8.000.000, 5 categories (Jatah Rp 7.700.000, Unallocated Rp 300.000)
   * - All 4 visual card states: Savings 100%, Normal 61%, Warning 92%, Over-budget -Rp 120.000
   * - 6 transactions incl. Bonus Freelance (+Rp 1.500.000) -> Net +Rp 2.930.000
   */
  async seedDummyData(periodKey?: string): Promise<void> {
    const db = await getDatabase();
    const targetKey = periodKey ?? getPeriodKey();
    const bounds = getPeriodBounds(targetKey);
    const ym = targetKey; // YYYY-MM

    await db.transaction(async () => {
      for (const table of [
        'transaction_tags',
        'budget_reallocations',
        'transactions',
        'category_budgets',
        'categories',
        'budget_periods',
      ]) {
        await db.run(`DELETE FROM ${table}`);
      }

      const periodId = uuidv4();
      await db.run(
        `INSERT INTO budget_periods (id, period_key, start_date, end_date, planned_income, starter_pack_id, currency_code)
         VALUES (?, ?, ?, ?, ?, 'pack_40_30_20_10', 'IDR')`,
        [periodId, targetKey, bounds.startDate, bounds.endDate, 8_000_000],
      );

      const catIds = new Map<string, string>();
      for (const cat of DUMMY_CATEGORIES) {
        const catId = uuidv4();
        catIds.set(cat.name, catId);
        await db.run(
          `INSERT INTO categories (id, name, icon, color_hex, bucket_nature_code, sort_order, is_archived)
           VALUES (?, ?, ?, ?, ?, ?, 0)`,
          [catId, cat.name, cat.icon, cat.colorHex, cat.nature, cat.sortOrder],
        );
        await db.run(
          `INSERT INTO category_budgets (id, period_id, category_id, allocated_amount)
           VALUES (?, ?, ?, ?)`,
          [uuidv4(), periodId, catId, cat.allocated],
        );
      }

      const tagRows = await db.query<{ id: string; name: string }>('SELECT id, name FROM tags');
      const tagMap = new Map(tagRows.map((t) => [t.name, t.id]));

      const dummyTxs: {
        categoryName: string | null;
        type: 'INCOME' | 'EXPENSE';
        amount: number;
        day: string;
        note: string;
        tags: string[];
      }[] = [
        {
          categoryName: 'Kopi & Nongkrong',
          type: 'EXPENSE',
          amount: 820_000,
          day: '20',
          note: 'Ngopi & Makan Bareng Teman',
          tags: ['akhir-pekan'],
        },
        {
          categoryName: null,
          type: 'INCOME',
          amount: 1_500_000,
          day: '15',
          note: 'Bonus Proyek Freelance',
          tags: ['kantor'],
        },
        {
          categoryName: 'Makan & Transport',
          type: 'EXPENSE',
          amount: 1_350_000,
          day: '12',
          note: 'Makan Siang & Transport 2 Mg',
          tags: ['kantor'],
        },
        {
          categoryName: 'Dana Sosial & Orang Tua',
          type: 'EXPENSE',
          amount: 600_000,
          day: '05',
          note: 'Kirim ke Orang Tua',
          tags: ['keluarga'],
        },
        {
          categoryName: 'Kos & Tagihan Rutin',
          type: 'EXPENSE',
          amount: 2_200_000,
          day: '03',
          note: 'Bayar Kos + Listrik',
          tags: [],
        },
        {
          categoryName: 'Tabungan & Investasi',
          type: 'EXPENSE',
          amount: 1_600_000,
          day: '02',
          note: 'Sisihkan Tabungan Bulanan',
          tags: ['kantor'],
        },
      ];

      for (const tx of dummyTxs) {
        const txId = uuidv4();
        const catId = tx.categoryName ? (catIds.get(tx.categoryName) ?? null) : null;
        await db.run(
          `INSERT INTO transactions (id, period_id, category_id, type, amount, transaction_date, note)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [txId, periodId, catId, tx.type, tx.amount, `${ym}-${tx.day}`, tx.note],
        );
        for (const tagName of tx.tags) {
          const tagId = tagMap.get(tagName);
          if (tagId) {
            await db.run('INSERT OR IGNORE INTO transaction_tags (transaction_id, tag_id) VALUES (?, ?)', [
              txId,
              tagId,
            ]);
          }
        }
      }

      const settingsToSet: [string, string][] = [
        ['active_period_id', periodId],
        ['has_completed_onboarding', '1'],
        ['has_seen_tour', '1'],
        ['has_seen_reallocate_tip', '0'],
        ['is_dummy_data', '1'],
        ['has_cleared_dummy', '0'],
      ];
      for (const [k, v] of settingsToSet) {
        await db.run(
          `INSERT INTO app_settings (key, value, updated_at)
           VALUES (?, ?, datetime('now'))
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
          [k, v],
        );
      }
    });
  },

  /**
   * Auto-seeds dummy data once on first real app install (skipped in Vitest).
   */
  async ensureInitialDemoData(): Promise<boolean> {
    const isVitest = typeof process !== 'undefined' && Boolean(process.env?.VITEST);
    if (isVitest) return false;

    const db = await getDatabase();
    const existingPeriods = await db.query<{ cnt: number }>('SELECT COUNT(*) AS cnt FROM budget_periods');
    const clearedRows = await db.query<{ value: string }>(
      "SELECT value FROM app_settings WHERE key = 'has_cleared_dummy'",
    );
    const onboardedRows = await db.query<{ value: string }>(
      "SELECT value FROM app_settings WHERE key = 'has_completed_onboarding'",
    );

    const hasPeriods = Number(existingPeriods[0]?.cnt ?? 0) > 0;
    const hasCleared = clearedRows[0]?.value === '1';
    const hasOnboarded = onboardedRows[0]?.value === '1';

    if (!hasPeriods && !hasCleared && !hasOnboarded) {
      await this.seedDummyData();
      return true;
    }
    return false;
  },

  /**
   * Deletes all budget data (dummy or real) atomically.
   * When restartOnboarding is true, resets app cleanly to Onboarding Step 1.
   */
  async clearAllData(restartOnboarding = true): Promise<void> {
    const db = await getDatabase();
    await db.transaction(async () => {
      for (const table of [
        'transaction_tags',
        'budget_reallocations',
        'transactions',
        'category_budgets',
        'categories',
        'budget_periods',
      ]) {
        await db.run(`DELETE FROM ${table}`);
      }

      const updates: [string, string][] = [
        ['is_dummy_data', '0'],
        ['has_cleared_dummy', '1'],
        ['has_seen_reallocate_tip', '0'],
        ['has_completed_onboarding', restartOnboarding ? '0' : '1'],
        ['has_seen_tour', restartOnboarding ? '0' : '1'],
      ];

      await db.run("DELETE FROM app_settings WHERE key = 'active_period_id'");
      for (const [k, v] of updates) {
        await db.run(
          `INSERT INTO app_settings (key, value, updated_at)
           VALUES (?, ?, datetime('now'))
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
          [k, v],
        );
      }

      if (!restartOnboarding) {
        const key = getPeriodKey();
        const bounds = getPeriodBounds(key);
        const newPeriodId = uuidv4();
        await db.run(
          `INSERT INTO budget_periods (id, period_key, start_date, end_date, planned_income, starter_pack_id, currency_code)
           VALUES (?, ?, ?, ?, 0, 'pack_custom', 'IDR')`,
          [newPeriodId, key, bounds.startDate, bounds.endDate],
        );
        await db.run(
          `INSERT INTO app_settings (key, value, updated_at)
           VALUES ('active_period_id', ?, datetime('now'))
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
          [newPeriodId],
        );
      }
    });
  },
};
