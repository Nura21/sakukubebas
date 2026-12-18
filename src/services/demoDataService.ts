import { v4 as uuidv4 } from 'uuid';

import { getDatabase } from '../db/database';
import type { BucketNatureCode } from '../types/budget';
import { getPeriodBounds, getPeriodKey, getPrevPeriodKey } from '../utils/format';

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
    allocated: 1_000_000,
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
    allocated: 800_000,
    sortOrder: 5,
  },
];

// Historical 5 prior months spending breakdown so 6-Month Trend & FIFO 3-Month Delete work out-of-the-box
const PRIOR_MONTHS_SPENDING = [
  // Oldest (-5): ~5.7jt
  { savings: 1_200_000, social: 600_000, kos: 2_100_000, makan: 1_400_000, kopi: 400_000 },
  // (-4): ~5.8jt
  { savings: 1_200_000, social: 600_000, kos: 2_100_000, makan: 1_450_000, kopi: 450_000 },
  // (-3): ~5.7jt
  { savings: 1_200_000, social: 600_000, kos: 2_100_000, makan: 1_400_000, kopi: 400_000 },
  // (-2): ~5.8jt
  { savings: 1_200_000, social: 600_000, kos: 2_100_000, makan: 1_450_000, kopi: 450_000 },
  // Previous month (-1): ~7.32jt (so active 6.0jt = -18% Lebih hemat Rp 1.320.000!)
  { savings: 1_500_000, social: 800_000, kos: 2_320_000, makan: 2_000_000, kopi: 700_000 },
];

let initialDemoCheckPromise: Promise<boolean> | null = null;

export const demoDataService = {
  /**
   * Seeds the v3.0 Visual Spec dataset (6 months ending in targetKey):
   * - Active month: Pemasukan Bulanan Rp 8.000.000, 5 pockets (total allocated Rp 8.000.000)
   * - 9 active-month transactions totaling Rp 6.000.000 (75% terpakai), Sisa Uang Rp 2.000.000
   * - Zero negative balances, Health Score 91/100 (Sehat), -18% vs last month
   * - 5 prior months seeded for 6-month trend chart & FIFO 3-month deletion
   */
  async seedDummyData(periodKey?: string): Promise<void> {
    const db = await getDatabase();
    const activeKey = periodKey ?? getPeriodKey();

    // Build 6 chronological period keys ending with activeKey
    const periodKeys: string[] = [activeKey];
    for (let i = 0; i < 5; i++) {
      periodKeys.unshift(getPrevPeriodKey(periodKeys[0]));
    }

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

      const catIds = new Map<string, string>();
      for (const cat of DUMMY_CATEGORIES) {
        const catId = uuidv4();
        catIds.set(cat.name, catId);
        await db.run(
          `INSERT INTO categories (id, name, icon, color_hex, bucket_nature_code, sort_order, is_archived)
           VALUES (?, ?, ?, ?, ?, ?, 0)`,
          [catId, cat.name, cat.icon, cat.colorHex, cat.nature, cat.sortOrder],
        );
      }

      // Seed 5 prior months
      for (let mIdx = 0; mIdx < 5; mIdx++) {
        const key = periodKeys[mIdx];
        const bounds = getPeriodBounds(key);
        const pId = uuidv4();
        await db.run(
          `INSERT INTO budget_periods (id, period_key, start_date, end_date, planned_income, starter_pack_id, currency_code)
           VALUES (?, ?, ?, ?, ?, 'pack_40_30_20_10', 'IDR')`,
          [pId, key, bounds.startDate, bounds.endDate, 8_000_000],
        );

        for (const cat of DUMMY_CATEGORIES) {
          await db.run(
            `INSERT INTO category_budgets (id, period_id, category_id, allocated_amount) VALUES (?, ?, ?, ?)`,
            [uuidv4(), pId, catIds.get(cat.name)!, cat.allocated],
          );
        }

        const hist = PRIOR_MONTHS_SPENDING[mIdx];
        const histTxs: [string, number, string, string][] = [
          ['Tabungan & Investasi', hist.savings, '02', 'Sisihkan Tabungan Bulanan'],
          ['Dana Sosial & Orang Tua', hist.social, '04', 'Kirim ke Orang Tua'],
          ['Kos & Tagihan Rutin', hist.kos, '05', 'Bayar Kos & Tagihan Bulanan'],
          ['Makan & Transport', hist.makan, '14', 'Makan Harian & Transport'],
          ['Kopi & Nongkrong', hist.kopi, '19', 'Ngopi & Hiburan Akhir Pekan'],
        ];

        for (const [catName, amount, day, note] of histTxs) {
          await db.run(
            `INSERT INTO transactions (id, period_id, category_id, type, amount, transaction_date, note)
             VALUES (?, ?, ?, 'EXPENSE', ?, ?, ?)`,
            [uuidv4(), pId, catIds.get(catName)!, amount, `${key}-${day}`, note],
          );
        }
      }

      // Seed active month (exact numbers from v3.0 screenshots)
      const activeBounds = getPeriodBounds(activeKey);
      const activePeriodId = uuidv4();
      await db.run(
        `INSERT INTO budget_periods (id, period_key, start_date, end_date, planned_income, starter_pack_id, currency_code)
         VALUES (?, ?, ?, ?, ?, 'pack_40_30_20_10', 'IDR')`,
        [activePeriodId, activeKey, activeBounds.startDate, activeBounds.endDate, 8_000_000],
      );

      for (const cat of DUMMY_CATEGORIES) {
        await db.run(
          `INSERT INTO category_budgets (id, period_id, category_id, allocated_amount) VALUES (?, ?, ?, ?)`,
          [uuidv4(), activePeriodId, catIds.get(cat.name)!, cat.allocated],
        );
      }

      const activeTxs: {
        categoryName: string;
        amount: number;
        day: string;
        note: string;
      }[] = [
        { categoryName: 'Makan & Transport', amount: 500_000, day: '19', note: 'Isi Bensin & Makan Harian' },
        { categoryName: 'Kopi & Nongkrong', amount: 200_000, day: '18', note: 'Makan Malam Bareng Teman' },
        { categoryName: 'Makan & Transport', amount: 650_000, day: '12', note: 'Makan Siang & Transport Kantor' },
        { categoryName: 'Kopi & Nongkrong', amount: 200_000, day: '09', note: 'Ngopi & Kerja di Cafe' },
        { categoryName: 'Makan & Transport', amount: 450_000, day: '07', note: 'Belanja Mingguan Dapur' },
        { categoryName: 'Kos & Tagihan Rutin', amount: 400_000, day: '05', note: 'Token Listrik & WiFi' },
        { categoryName: 'Dana Sosial & Orang Tua', amount: 600_000, day: '04', note: 'Kirim ke Orang Tua' },
        { categoryName: 'Kos & Tagihan Rutin', amount: 1_800_000, day: '03', note: 'Bayar Kos Bulanan' },
        { categoryName: 'Tabungan & Investasi', amount: 1_200_000, day: '02', note: 'Sisihkan Tabungan & Reksadana' },
      ];

      for (const tx of activeTxs) {
        await db.run(
          `INSERT INTO transactions (id, period_id, category_id, type, amount, transaction_date, note)
           VALUES (?, ?, ?, 'EXPENSE', ?, ?, ?)`,
          [uuidv4(), activePeriodId, catIds.get(tx.categoryName)!, tx.amount, `${activeKey}-${tx.day}`, tx.note],
        );
      }

      const settingsToSet: [string, string][] = [
        ['active_period_id', activePeriodId],
        ['has_completed_onboarding', '1'],
        ['has_seen_tour', '1'],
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
   * Deduplicated across concurrent React StrictMode mounts so two seeds never interleave.
   */
  async ensureInitialDemoData(): Promise<boolean> {
    const isVitest = typeof process !== 'undefined' && Boolean(process.env?.VITEST);
    if (isVitest) return false;

    if (!initialDemoCheckPromise) {
      initialDemoCheckPromise = (async () => {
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
      })().finally(() => {
        initialDemoCheckPromise = null;
      });
    }

    return initialDemoCheckPromise;
  },

  /**
   * Deletes all budget data atomically.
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
