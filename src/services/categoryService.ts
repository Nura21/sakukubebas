import { v4 as uuidv4 } from 'uuid';

import { getDatabase } from '../db/database';
import type {
  BucketNatureCode,
  BudgetPeriod,
  Category,
  CategoryCardStatus,
  CategoryDashboardItem,
  CategoryWithBudget,
  PeriodDashboard,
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
  total_spent: number;
  linked_tx_count: number;
}

function resolveCardStatus(
  nature: BucketNatureCode | null,
  allocatedAmount: number,
  totalSpent: number,
  remainingBalance: number,
  percentUsed: number,
): CategoryCardStatus {
  if (nature === 'SAVINGS' && allocatedAmount > 0 && totalSpent >= allocatedAmount) {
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

    const [rows, txTotals] = await Promise.all([
      db.query<RawDashboardRow>(
        `WITH spent AS (
           SELECT category_id, SUM(amount) AS total_spent, COUNT(*) AS tx_count
           FROM transactions
           WHERE period_id = ? AND type = 'EXPENSE' AND deleted_at IS NULL
           GROUP BY category_id
         )
         SELECT
           c.id, c.name, c.icon, c.color_hex, c.bucket_nature_code,
           bn.label AS bucket_nature_label, c.sort_order, cb.allocated_amount,
           COALESCE(s.total_spent, 0) AS total_spent,
           COALESCE(s.tx_count, 0) AS linked_tx_count
         FROM category_budgets cb
         JOIN categories c ON c.id = cb.category_id
         LEFT JOIN bucket_natures bn ON bn.code = c.bucket_nature_code
         LEFT JOIN spent s ON s.category_id = cb.category_id
         WHERE cb.period_id = ? AND c.is_archived = 0 AND c.deleted_at IS NULL
         ORDER BY c.sort_order ASC, c.name ASC`,
        [periodId, periodId],
      ),
      db.query<{ type: string; total: number }>(
        `SELECT type, COALESCE(SUM(amount), 0) AS total
         FROM transactions
         WHERE period_id = ? AND deleted_at IS NULL
         GROUP BY type`,
        [periodId],
      ),
    ]);

    let extraIncome = 0;
    let allPeriodExpense = 0;
    for (const t of txTotals) {
      if (t.type === 'INCOME') extraIncome = Number(t.total);
      if (t.type === 'EXPENSE') allPeriodExpense = Number(t.total);
    }

    const categories: CategoryDashboardItem[] = rows.map((row) => {
      const allocatedAmount = Number(row.allocated_amount);
      const totalSpent = Number(row.total_spent);
      // Anti-saldo-minus: clamp card remaining display at >= 0
      const rawRemaining = allocatedAmount - totalSpent;
      const remainingBalance = Math.max(0, rawRemaining);
      const percentUsed =
        allocatedAmount > 0
          ? Math.min(100, Math.round((totalSpent / allocatedAmount) * 100))
          : totalSpent > 0
            ? 100
            : 0;

      return {
        id: row.id,
        name: row.name,
        icon: row.icon,
        color_hex: row.color_hex,
        bucket_nature_code: row.bucket_nature_code,
        bucket_nature_label: row.bucket_nature_label,
        allocated_amount: allocatedAmount,
        realloc_in: 0,
        realloc_out: 0,
        effective_budget: allocatedAmount,
        total_spent: totalSpent,
        remaining_balance: remainingBalance,
        percent_used: percentUsed,
        linked_tx_count: Number(row.linked_tx_count),
        status: resolveCardStatus(row.bucket_nature_code, allocatedAmount, totalSpent, rawRemaining, percentUsed),
        sort_order: Number(row.sort_order),
      };
    });

    const totalAllocated = categories.reduce((sum, c) => sum + c.allocated_amount, 0);
    const totalSpent = allPeriodExpense;
    const totalIncome = Number(period.planned_income) + extraIncome;
    // Alur Sisa Uang v3.0: Total Tersisa = (Pemasukan Bulanan + Pemasukan Tambahan) - Total Pengeluaran
    const remainingMoney = totalIncome - totalSpent;
    const usedPercent = totalIncome > 0 ? Math.round((totalSpent / totalIncome) * 100) : totalSpent > 0 ? 100 : 0;

    return {
      period,
      total_allocated: totalAllocated,
      total_effective_budget: totalAllocated,
      total_spent: totalSpent,
      extra_income: extraIncome,
      total_income: totalIncome,
      remaining_budget: remainingMoney,
      unallocated_amount: Math.max(0, totalIncome - totalAllocated),
      used_percent: usedPercent,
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
    if (!cleanName) throw new Error('Nama kantong wajib diisi');

    const safeAmount = sanitizeRupiahAmount(params.allocatedAmount, true);
    const colorHex = params.colorHex || '#2563EB';
    const icon = params.icon || 'wallet';
    const nature = params.bucketNatureCode ?? null;
    let categoryId = params.id;

    await db.transaction(async () => {
      if (categoryId) {
        // Kunci Berbasis Transaksi: block changing allocated_amount if linkedTxCount > 0
        const [txCountRows, currentBudgetRows] = await Promise.all([
          db.query<{ cnt: number }>(
            `SELECT COUNT(*) AS cnt FROM transactions
             WHERE period_id = ? AND category_id = ? AND type = 'EXPENSE' AND deleted_at IS NULL`,
            [params.periodId, categoryId],
          ),
          db.query<{ allocated_amount: number }>(
            `SELECT allocated_amount FROM category_budgets WHERE period_id = ? AND category_id = ?`,
            [params.periodId, categoryId],
          ),
        ]);
        const linkedTxCount = Number(txCountRows[0]?.cnt ?? 0);
        const currentAllocated = Number(currentBudgetRows[0]?.allocated_amount ?? 0);

        if (linkedTxCount > 0 && safeAmount !== currentAllocated) {
          throw new Error(
            `Hapus dulu ${linkedTxCount} transaksi di menu Transaksi agar saldo kembali sebelum mengubah alokasi.`,
          );
        }

        await db.run(
          `UPDATE categories
           SET name = ?, icon = ?, color_hex = ?, bucket_nature_code = ?, updated_at = datetime('now')
           WHERE id = ?`,
          [cleanName, icon, colorHex, nature, categoryId],
        );

        if (linkedTxCount === 0) {
          await db.run(
            `INSERT INTO category_budgets (id, period_id, category_id, allocated_amount)
             VALUES (?, ?, ?, ?)
             ON CONFLICT(period_id, category_id) DO UPDATE SET allocated_amount = excluded.allocated_amount, updated_at = datetime('now')`,
            [uuidv4(), params.periodId, categoryId, safeAmount],
          );
        }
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

  async deleteCategory(categoryId: string, periodId: string): Promise<void> {
    const db = await getDatabase();
    await db.transaction(async () => {
      const txCountRows = await db.query<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM transactions
         WHERE period_id = ? AND category_id = ? AND type = 'EXPENSE' AND deleted_at IS NULL`,
        [periodId, categoryId],
      );
      const linkedTxCount = Number(txCountRows[0]?.cnt ?? 0);
      if (linkedTxCount > 0) {
        throw new Error(
          `Masih ada ${linkedTxCount} transaksi di kantong ini. Hapus transaksinya di menu Transaksi dulu sebelum menghapus kantong.`,
        );
      }

      // Remove budget allocation for this period
      await db.run('DELETE FROM category_budgets WHERE period_id = ? AND category_id = ?', [periodId, categoryId]);

      // If category has no budgets or transactions in any other period, soft-delete it; otherwise keep history intact
      const otherRefs = await db.query<{ cnt: number }>(
        `SELECT (
           (SELECT COUNT(*) FROM category_budgets WHERE category_id = ?) +
           (SELECT COUNT(*) FROM transactions WHERE category_id = ? AND deleted_at IS NULL)
         ) AS cnt`,
        [categoryId, categoryId],
      );
      if (Number(otherRefs[0]?.cnt ?? 0) === 0) {
        await db.run(
          `UPDATE categories SET is_archived = 1, deleted_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`,
          [categoryId],
        );
      }
    });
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
    const rows = await db.query<CategoryWithBudget>(
      `WITH tx_counts AS (
         SELECT category_id, COUNT(*) AS cnt
         FROM transactions
         WHERE period_id = ? AND type = 'EXPENSE' AND deleted_at IS NULL
         GROUP BY category_id
       )
       SELECT
         c.*,
         COALESCE(cb.allocated_amount, 0) AS allocated_amount,
         bn.label AS bucket_nature_label,
         COALESCE(tc.cnt, 0) AS linked_tx_count
       FROM category_budgets cb
       JOIN categories c ON c.id = cb.category_id
       LEFT JOIN bucket_natures bn ON bn.code = c.bucket_nature_code
       LEFT JOIN tx_counts tc ON tc.category_id = c.id
       WHERE cb.period_id = ? AND c.is_archived = 0 AND c.deleted_at IS NULL
       ORDER BY c.sort_order ASC, c.name ASC`,
      [periodId, periodId],
    );
    return rows.map((r) => ({
      ...r,
      allocated_amount: Number(r.allocated_amount),
      linked_tx_count: Number(r.linked_tx_count),
    }));
  },
};
