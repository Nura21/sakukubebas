import { v4 as uuidv4 } from 'uuid';

import { getDatabase } from '../db/database';
import type {
  BucketNatureCode,
  BudgetPeriod,
  BudgetReallocationRecord,
  Category,
  CategoryCardStatus,
  CategoryDashboardItem,
  CategoryWithBudget,
  PeriodDashboard,
  ReallocationLogItem,
} from '../types/budget';

import { sanitizeRupiahAmount } from './validators';

interface RawDashboardRow {
  id: string;
  name: string;
  icon: string;
  color_hex: string;
  bucket_nature_code: BucketNatureCode | null;
  bucket_nature_label: string | null;
  sort_order: number;
  allocated_amount: number;
  total_in: number;
  total_out: number;
  effective_budget: number;
  total_spent: number;
  remaining_balance: number;
}

function resolveCardStatus(
  nature: BucketNatureCode | null,
  effectiveBudget: number,
  totalSpent: number,
  remainingBalance: number,
  percentUsed: number,
): CategoryCardStatus {
  if (nature === 'SAVINGS' && effectiveBudget > 0 && totalSpent >= effectiveBudget) {
    return 'savings_complete';
  }
  if (remainingBalance < 0) return 'over';
  if (percentUsed >= 80 && nature !== 'SAVINGS') return 'warning';
  return 'normal';
}

export const categoryService = {
  async getPeriodDashboard(periodId: string): Promise<PeriodDashboard> {
    const db = await getDatabase();
    const periods = await db.query<BudgetPeriod>('SELECT * FROM budget_periods WHERE id = ?', [periodId]);
    const period = periods[0];
    if (!period) throw new Error('Periode tidak ditemukan');

    const rows = await db.query<RawDashboardRow>(
      `WITH realloc_in AS (
         SELECT to_category_id AS category_id, SUM(amount) AS total_in
         FROM budget_reallocations WHERE period_id = ? GROUP BY to_category_id
       ), realloc_out AS (
         SELECT from_category_id AS category_id, SUM(amount) AS total_out
         FROM budget_reallocations WHERE period_id = ? GROUP BY from_category_id
       ), spent AS (
         SELECT category_id, SUM(amount) AS total_spent
         FROM transactions WHERE period_id = ? AND type = 'EXPENSE' AND deleted_at IS NULL
         GROUP BY category_id
       )
       SELECT
         c.id, c.name, c.icon, c.color_hex, c.bucket_nature_code,
         bn.label AS bucket_nature_label, c.sort_order, cb.allocated_amount,
         COALESCE(ri.total_in, 0) AS total_in,
         COALESCE(ro.total_out, 0) AS total_out,
         (cb.allocated_amount + COALESCE(ri.total_in, 0) - COALESCE(ro.total_out, 0)) AS effective_budget,
         COALESCE(s.total_spent, 0) AS total_spent,
         (cb.allocated_amount + COALESCE(ri.total_in, 0) - COALESCE(ro.total_out, 0) - COALESCE(s.total_spent, 0)) AS remaining_balance
       FROM category_budgets cb
       JOIN categories c ON c.id = cb.category_id
       LEFT JOIN bucket_natures bn ON bn.code = c.bucket_nature_code
       LEFT JOIN realloc_in ri ON ri.category_id = cb.category_id
       LEFT JOIN realloc_out ro ON ro.category_id = cb.category_id
       LEFT JOIN spent s ON s.category_id = cb.category_id
       WHERE cb.period_id = ? AND c.is_archived = 0 AND c.deleted_at IS NULL
       ORDER BY c.sort_order ASC, c.name ASC`,
      [periodId, periodId, periodId, periodId],
    );

    const categories: CategoryDashboardItem[] = rows.map((row) => {
      const effectiveBudget = Number(row.effective_budget);
      const totalSpent = Number(row.total_spent);
      const remainingBalance = Number(row.remaining_balance);
      const percentUsed =
        effectiveBudget > 0 ? Math.round((totalSpent / effectiveBudget) * 100) : totalSpent > 0 ? 100 : 0;

      return {
        id: row.id,
        name: row.name,
        icon: row.icon,
        color_hex: row.color_hex,
        bucket_nature_code: row.bucket_nature_code,
        bucket_nature_label: row.bucket_nature_label,
        allocated_amount: Number(row.allocated_amount),
        realloc_in: Number(row.total_in),
        realloc_out: Number(row.total_out),
        effective_budget: effectiveBudget,
        total_spent: totalSpent,
        remaining_balance: remainingBalance,
        percent_used: percentUsed,
        status: resolveCardStatus(row.bucket_nature_code, effectiveBudget, totalSpent, remainingBalance, percentUsed),
        sort_order: Number(row.sort_order),
      };
    });

    const totalAllocated = categories.reduce((sum, c) => sum + c.allocated_amount, 0);
    const totalEffectiveBudget = categories.reduce((sum, c) => sum + c.effective_budget, 0);
    const totalSpent = categories.reduce((sum, c) => sum + c.total_spent, 0);

    return {
      period,
      total_allocated: totalAllocated,
      total_effective_budget: totalEffectiveBudget,
      total_spent: totalSpent,
      remaining_budget: totalEffectiveBudget - totalSpent,
      unallocated_amount: Math.max(0, period.planned_income - totalAllocated),
      used_percent: totalEffectiveBudget > 0 ? Math.round((totalSpent / totalEffectiveBudget) * 100) : 0,
      has_over_budget: categories.some((c) => c.status === 'over'),
      categories,
    };
  },

  async upsertCategory(params: {
    id?: string;
    periodId: string;
    name: string;
    allocatedAmount: number;
    bucketNatureCode?: BucketNatureCode | null;
    colorHex?: string;
    icon?: string;
  }): Promise<Category> {
    const db = await getDatabase();
    const cleanName = params.name.trim();
    if (!cleanName) throw new Error('Nama kategori wajib diisi');

    const safeAmount = sanitizeRupiahAmount(params.allocatedAmount, true);
    const colorHex = params.colorHex || '#2563EB';
    const icon = params.icon || 'wallet';
    const nature = params.bucketNatureCode ?? null;
    let categoryId = params.id;

    await db.transaction(async () => {
      if (categoryId) {
        await db.run(
          `UPDATE categories
           SET name = ?, icon = ?, color_hex = ?, bucket_nature_code = ?, updated_at = datetime('now')
           WHERE id = ?`,
          [cleanName, icon, colorHex, nature, categoryId],
        );
        await db.run(
          `INSERT INTO category_budgets (id, period_id, category_id, allocated_amount)
           VALUES (?, ?, ?, ?)
           ON CONFLICT(period_id, category_id) DO UPDATE SET allocated_amount = excluded.allocated_amount, updated_at = datetime('now')`,
          [uuidv4(), params.periodId, categoryId, safeAmount],
        );
      } else {
        categoryId = uuidv4();
        const maxRows = await db.query<{ max_sort: number | null }>(
          'SELECT MAX(sort_order) AS max_sort FROM categories',
        );
        const nextSort = (Number(maxRows[0]?.max_sort) || 0) + 1;

        await db.run(
          `INSERT INTO categories (id, name, icon, color_hex, bucket_nature_code, sort_order, is_archived)
           VALUES (?, ?, ?, ?, ?, ?, 0)`,
          [categoryId, cleanName, icon, colorHex, nature, nextSort],
        );
        await db.run(
          `INSERT INTO category_budgets (id, period_id, category_id, allocated_amount) VALUES (?, ?, ?, ?)`,
          [uuidv4(), params.periodId, categoryId, safeAmount],
        );
      }
    });

    const rows = await db.query<Category>('SELECT * FROM categories WHERE id = ?', [categoryId!]);
    return rows[0];
  },

  async toggleArchive(categoryId: string, archive: boolean, periodId?: string): Promise<void> {
    const db = await getDatabase();
    await db.transaction(async () => {
      await db.run(`UPDATE categories SET is_archived = ?, updated_at = datetime('now') WHERE id = ?`, [
        archive ? 1 : 0,
        categoryId,
      ]);
      if (!archive && periodId) {
        await db.run(
          `INSERT OR IGNORE INTO category_budgets (id, period_id, category_id, allocated_amount) VALUES (?, ?, ?, 0)`,
          [uuidv4(), periodId, categoryId],
        );
      }
    });
  },

  async getAllCategoriesWithBudget(periodId: string): Promise<CategoryWithBudget[]> {
    const db = await getDatabase();
    return db.query<CategoryWithBudget>(
      `SELECT c.*, COALESCE(cb.allocated_amount, 0) AS allocated_amount, bn.label AS bucket_nature_label
       FROM categories c
       LEFT JOIN category_budgets cb ON cb.category_id = c.id AND cb.period_id = ?
       LEFT JOIN bucket_natures bn ON bn.code = c.bucket_nature_code
       WHERE c.deleted_at IS NULL
       ORDER BY c.is_archived ASC, c.sort_order ASC, c.name ASC`,
      [periodId],
    );
  },

  async reallocateBudget(params: {
    periodId: string;
    fromCategoryId: string;
    toCategoryId: string;
    amount: number;
    reason?: string;
  }): Promise<BudgetReallocationRecord> {
    const db = await getDatabase();
    const safeAmount = sanitizeRupiahAmount(params.amount, false);
    if (params.fromCategoryId === params.toCategoryId) {
      throw new Error('Kantong asal dan tujuan tidak boleh sama');
    }

    const id = uuidv4();
    await db.transaction(async () => {
      const donorRows = await db.query<{ remaining_balance: number }>(
        `WITH realloc_in AS (
           SELECT COALESCE(SUM(amount), 0) AS total_in
           FROM budget_reallocations WHERE period_id = ? AND to_category_id = ?
         ), realloc_out AS (
           SELECT COALESCE(SUM(amount), 0) AS total_out
           FROM budget_reallocations WHERE period_id = ? AND from_category_id = ?
         ), spent AS (
           SELECT COALESCE(SUM(amount), 0) AS total_spent
           FROM transactions WHERE period_id = ? AND category_id = ? AND type = 'EXPENSE' AND deleted_at IS NULL
         )
         SELECT
           (cb.allocated_amount + (SELECT total_in FROM realloc_in) - (SELECT total_out FROM realloc_out) - (SELECT total_spent FROM spent)) AS remaining_balance
         FROM category_budgets cb
         JOIN categories c ON c.id = cb.category_id
         WHERE cb.period_id = ? AND cb.category_id = ? AND c.is_archived = 0 AND c.deleted_at IS NULL`,
        [
          params.periodId,
          params.fromCategoryId,
          params.periodId,
          params.fromCategoryId,
          params.periodId,
          params.fromCategoryId,
          params.periodId,
          params.fromCategoryId,
        ],
      );

      if (!donorRows[0]) throw new Error('Kantong donor tidak ditemukan');
      if (safeAmount > Number(donorRows[0].remaining_balance)) {
        throw new Error('Nominal melebihi sisa saldo kantong donor');
      }

      await db.run(
        `INSERT INTO budget_reallocations (id, period_id, from_category_id, to_category_id, amount, reason)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id, params.periodId, params.fromCategoryId, params.toCategoryId, safeAmount, params.reason?.trim() || null],
      );
    });

    const created = await db.query<BudgetReallocationRecord>('SELECT * FROM budget_reallocations WHERE id = ?', [id]);
    return created[0];
  },

  async getReallocations(periodId: string): Promise<ReallocationLogItem[]> {
    const db = await getDatabase();
    return db.query<ReallocationLogItem>(
      `SELECT r.*, cf.name AS from_category_name, ct.name AS to_category_name
       FROM budget_reallocations r
       JOIN categories cf ON cf.id = r.from_category_id
       JOIN categories ct ON ct.id = r.to_category_id
       WHERE r.period_id = ?
       ORDER BY r.created_at DESC`,
      [periodId],
    );
  },
};
