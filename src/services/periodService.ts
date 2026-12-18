import { v4 as uuidv4 } from 'uuid';

import { getDatabase } from '../db/database';
import type {
  AppSettingRecord,
  BucketNature,
  BudgetPeriod,
  FifoDeletePreview,
  OnboardingDraftItem,
  StarterPack,
  StarterPackItem,
} from '../types/budget';
import { getNextPeriodKey, getPeriodBounds, getPeriodKey } from '../utils/format';

import { sanitizeRupiahAmount } from './validators';

export const periodService = {
  async getSetting(key: string): Promise<string | null> {
    const db = await getDatabase();
    const rows = await db.query<{ value: string }>('SELECT value FROM app_settings WHERE key = ?', [key]);
    return rows[0]?.value ?? null;
  },

  async setSetting(key: string, value: string): Promise<void> {
    const db = await getDatabase();
    await db.run(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
      [key, value],
    );
  },

  async getAllSettings(): Promise<Record<string, string>> {
    const db = await getDatabase();
    const rows = await db.query<AppSettingRecord>('SELECT key, value, updated_at FROM app_settings');
    return Object.fromEntries(rows.map((row) => [row.key, row.value]));
  },

  async getBucketNatures(): Promise<BucketNature[]> {
    const db = await getDatabase();
    return db.query<BucketNature>(
      'SELECT code, label, description, color_hex, sort_order FROM bucket_natures ORDER BY sort_order ASC',
    );
  },

  async getStarterPacks(): Promise<StarterPack[]> {
    const db = await getDatabase();
    const [packs, items] = await Promise.all([
      db.query<Omit<StarterPack, 'items'>>(
        `SELECT id, name, subtitle, is_custom, research_badge, research_summary, research_url, sort_order, is_active
         FROM starter_packs WHERE is_active = 1 ORDER BY sort_order ASC`,
      ),
      db.query<StarterPackItem>(
        `SELECT id, starter_pack_id, default_name, default_icon, default_color_hex, default_percent, bucket_nature_code, sort_order
         FROM starter_pack_items ORDER BY sort_order ASC`,
      ),
    ]);

    const itemsByPack = new Map<string, StarterPackItem[]>();
    for (const item of items) {
      const list = itemsByPack.get(item.starter_pack_id) ?? [];
      list.push(item);
      itemsByPack.set(item.starter_pack_id, list);
    }

    return packs.map((pack) => ({ ...pack, items: itemsByPack.get(pack.id) ?? [] }));
  },

  async initPeriod(params: {
    periodKey?: string;
    plannedIncome: number;
    starterPackId?: string | null;
  }): Promise<BudgetPeriod> {
    const db = await getDatabase();
    const periodKey = params.periodKey ?? getPeriodKey();
    const bounds = getPeriodBounds(periodKey);
    const safeIncome = sanitizeRupiahAmount(params.plannedIncome, true);

    const existing = await db.query<BudgetPeriod>('SELECT * FROM budget_periods WHERE period_key = ?', [periodKey]);
    if (existing[0]) {
      await db.run(
        `UPDATE budget_periods
         SET planned_income = ?, starter_pack_id = COALESCE(?, starter_pack_id), updated_at = datetime('now')
         WHERE id = ?`,
        [safeIncome, params.starterPackId ?? null, existing[0].id],
      );
      await this.setSetting('active_period_id', existing[0].id);
      const updated = await db.query<BudgetPeriod>('SELECT * FROM budget_periods WHERE id = ?', [existing[0].id]);
      return updated[0];
    }

    const id = uuidv4();
    await db.run(
      `INSERT INTO budget_periods (id, period_key, start_date, end_date, planned_income, starter_pack_id, currency_code)
       VALUES (?, ?, ?, ?, ?, ?, 'IDR')`,
      [id, periodKey, bounds.startDate, bounds.endDate, safeIncome, params.starterPackId ?? null],
    );
    await this.setSetting('active_period_id', id);

    const created = await db.query<BudgetPeriod>('SELECT * FROM budget_periods WHERE id = ?', [id]);
    return created[0];
  },

  async getAllPeriods(): Promise<BudgetPeriod[]> {
    const db = await getDatabase();
    return db.query<BudgetPeriod>('SELECT * FROM budget_periods ORDER BY period_key ASC');
  },

  async getActivePeriod(): Promise<BudgetPeriod | null> {
    const db = await getDatabase();
    const activeId = await this.getSetting('active_period_id');
    if (activeId) {
      const found = await db.query<BudgetPeriod>('SELECT * FROM budget_periods WHERE id = ?', [activeId]);
      if (found[0]) return found[0];
    }
    const latest = await db.query<BudgetPeriod>('SELECT * FROM budget_periods ORDER BY period_key DESC LIMIT 1');
    return latest[0] ?? null;
  },

  async setActivePeriod(periodId: string): Promise<void> {
    await this.setSetting('active_period_id', periodId);
  },

  async updatePlannedIncome(periodId: string, plannedIncome: number): Promise<void> {
    const db = await getDatabase();
    const safeIncome = sanitizeRupiahAmount(plannedIncome, true);
    await db.run(`UPDATE budget_periods SET planned_income = ?, updated_at = datetime('now') WHERE id = ?`, [
      safeIncome,
      periodId,
    ]);
  },

  async seedFromStarterPack(params: {
    periodId: string;
    starterPackId: string;
    draftItems?: OnboardingDraftItem[];
    replaceExisting?: boolean;
  }): Promise<void> {
    const db = await getDatabase();
    const packs = await this.getStarterPacks();
    const pack = packs.find((p) => p.id === params.starterPackId);
    if (!pack) throw new Error('Formula anggaran tidak ditemukan');

    const periods = await db.query<BudgetPeriod>('SELECT * FROM budget_periods WHERE id = ?', [params.periodId]);
    const period = periods[0];
    if (!period) throw new Error('Periode tidak ditemukan');

    await db.transaction(async () => {
      await db.run(`UPDATE budget_periods SET starter_pack_id = ?, updated_at = datetime('now') WHERE id = ?`, [
        pack.id,
        params.periodId,
      ]);

      if (params.replaceExisting) {
        // Archive previous categories for this period safely without deleting transaction history
        await db.run(
          `UPDATE categories SET is_archived = 1, updated_at = datetime('now')
           WHERE id IN (SELECT category_id FROM category_budgets WHERE period_id = ?)
             AND deleted_at IS NULL`,
          [params.periodId],
        );
      }

      if (pack.is_custom === 1) return;

      const itemsToCreate: OnboardingDraftItem[] =
        params.draftItems && params.draftItems.length > 0
          ? params.draftItems
          : pack.items.map((item, idx) => ({
              source_pack_item_id: item.id,
              name: item.default_name,
              icon: item.default_icon,
              color_hex: item.default_color_hex,
              bucket_nature_code: item.bucket_nature_code,
              allocated_amount: Math.round((period.planned_income * item.default_percent) / 100),
              sort_order: item.sort_order || idx + 1,
            }));

      for (let i = 0; i < itemsToCreate.length; i++) {
        const item = itemsToCreate[i];
        const catId = uuidv4();
        const safeAllocated = sanitizeRupiahAmount(item.allocated_amount, true);

        await db.run(
          `INSERT INTO categories (id, name, icon, color_hex, bucket_nature_code, source_pack_item_id, sort_order, is_archived)
           VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
          [
            catId,
            item.name.trim() || `Kantong ${i + 1}`,
            item.icon || 'wallet',
            item.color_hex || '#2563EB',
            item.bucket_nature_code ?? null,
            item.source_pack_item_id ?? null,
            item.sort_order ?? i + 1,
          ],
        );

        await db.run(
          `INSERT INTO category_budgets (id, period_id, category_id, allocated_amount) VALUES (?, ?, ?, ?)`,
          [uuidv4(), params.periodId, catId, safeAllocated],
        );
      }
    });
  },

  async copyPeriodToNextMonth(sourcePeriodId: string): Promise<BudgetPeriod> {
    const db = await getDatabase();
    const srcRows = await db.query<BudgetPeriod>('SELECT * FROM budget_periods WHERE id = ?', [sourcePeriodId]);
    const src = srcRows[0];
    if (!src) throw new Error('Periode sumber tidak ditemukan');

    const nextKey = getNextPeriodKey(src.period_key);
    const bounds = getPeriodBounds(nextKey);
    let targetPeriodId = '';

    await db.transaction(async () => {
      const existingNext = await db.query<BudgetPeriod>('SELECT * FROM budget_periods WHERE period_key = ?', [nextKey]);

      if (existingNext[0]) {
        targetPeriodId = existingNext[0].id;
        await db.run(`UPDATE budget_periods SET planned_income = ?, updated_at = datetime('now') WHERE id = ?`, [
          src.planned_income,
          targetPeriodId,
        ]);
      } else {
        targetPeriodId = uuidv4();
        await db.run(
          `INSERT INTO budget_periods (id, period_key, start_date, end_date, planned_income, starter_pack_id, currency_code)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            targetPeriodId,
            nextKey,
            bounds.startDate,
            bounds.endDate,
            src.planned_income,
            src.starter_pack_id,
            src.currency_code,
          ],
        );
      }

      const activeBudgets = await db.query<{ category_id: string; allocated_amount: number }>(
        `SELECT cb.category_id, cb.allocated_amount
         FROM category_budgets cb
         JOIN categories c ON c.id = cb.category_id
         WHERE cb.period_id = ? AND c.is_archived = 0 AND c.deleted_at IS NULL`,
        [sourcePeriodId],
      );

      for (const item of activeBudgets) {
        await db.run(
          `INSERT INTO category_budgets (id, period_id, category_id, allocated_amount)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(period_id, category_id) DO UPDATE SET allocated_amount = excluded.allocated_amount, updated_at = datetime('now')`,
          [uuidv4(), targetPeriodId, item.category_id, item.allocated_amount],
        );
      }

      await db.run(
        `INSERT INTO app_settings (key, value, updated_at)
         VALUES ('active_period_id', ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
        [targetPeriodId],
      );
    });

    const created = await db.query<BudgetPeriod>('SELECT * FROM budget_periods WHERE id = ?', [targetPeriodId]);
    return created[0];
  },

  /**
   * Hapus Data FIFO (v3.0 Spec Page 9 & 10):
   * Returns up to 3 oldest periods strictly before activePeriodId. Active period is always protected.
   */
  async getFifoDeletePreview(activePeriodId: string, maxCount = 3): Promise<FifoDeletePreview> {
    const db = await getDatabase();
    const allPeriods = await db.query<BudgetPeriod>('SELECT * FROM budget_periods ORDER BY period_key ASC');
    const activePeriod = allPeriods.find((p) => p.id === activePeriodId);
    if (!activePeriod) throw new Error('Periode aktif tidak ditemukan');

    const olderPeriods = allPeriods.filter((p) => p.period_key < activePeriod.period_key);
    const targetPeriods = olderPeriods.slice(0, maxCount);
    const remainingOtherCount = allPeriods.length - 1 - targetPeriods.length;

    return {
      targetPeriods,
      remainingOtherCount: Math.max(0, remainingOtherCount),
      activePeriod,
    };
  },

  async deleteFifoOldestMonths(activePeriodId: string, maxCount = 3): Promise<BudgetPeriod[]> {
    const preview = await this.getFifoDeletePreview(activePeriodId, maxCount);
    if (preview.targetPeriods.length === 0) {
      throw new Error('Tidak ada data bulan lama sebelum bulan aktif untuk dihapus');
    }

    const db = await getDatabase();
    const ids = preview.targetPeriods.map((p) => p.id);
    const placeholders = ids.map(() => '?').join(',');

    await db.transaction(async () => {
      await db.run(
        `DELETE FROM transaction_tags WHERE transaction_id IN (SELECT id FROM transactions WHERE period_id IN (${placeholders}))`,
        ids,
      );
      await db.run(`DELETE FROM budget_reallocations WHERE period_id IN (${placeholders})`, ids);
      await db.run(`DELETE FROM transactions WHERE period_id IN (${placeholders})`, ids);
      await db.run(`DELETE FROM category_budgets WHERE period_id IN (${placeholders})`, ids);
      await db.run(`DELETE FROM budget_periods WHERE id IN (${placeholders})`, ids);
    });

    return preview.targetPeriods;
  },
};
