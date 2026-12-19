import { v4 as uuidv4 } from 'uuid';

import { getDatabase } from '../db/database';
import type {
  ActualCashflow,
  BudgetPeriod,
  FilteredReportData,
  FinancialAnalysis,
  HealthStatusLabel,
  MonthlyTrendItem,
  NatureBreakdownItem,
  ReportFilterCategoryOption,
  ReportRangeKey,
  TagRecord,
  TransactionListItem,
  TransactionRecord,
  TransactionType,
} from '../types/budget';
import { distributePercentagesTo100, formatRupiah, getPeriodBounds, normalizeTagName } from '../utils/format';

import { sanitizeIsoDate, sanitizeRupiahAmount } from './validators';

export const transactionService = {
  async getAllTags(): Promise<TagRecord[]> {
    const db = await getDatabase();
    return db.query<TagRecord>('SELECT id, name, color_hex, created_at FROM tags ORDER BY name ASC');
  },

  async createTag(rawName: string): Promise<TagRecord> {
    const db = await getDatabase();
    const clean = normalizeTagName(rawName);
    if (!clean) throw new Error('Nama tag tidak valid');

    const existing = await db.query<TagRecord>('SELECT * FROM tags WHERE name = ?', [clean]);
    if (existing[0]) return existing[0];

    const id = uuidv4();
    await db.run('INSERT INTO tags (id, name, color_hex) VALUES (?, ?, ?)', [id, clean, '#4338CA']);
    const created = await db.query<TagRecord>('SELECT * FROM tags WHERE id = ?', [id]);
    return created[0];
  },

  async createTransaction(params: {
    periodId: string;
    type: TransactionType;
    amount: number;
    categoryId?: string | null;
    transactionDate?: string;
    note?: string;
    tags?: string[];
  }): Promise<TransactionRecord> {
    const db = await getDatabase();
    const safeAmount = sanitizeRupiahAmount(params.amount, false);
    if (params.type === 'EXPENSE' && !params.categoryId) {
      throw new Error('Pilih kantong untuk pengeluaran');
    }

    const txId = uuidv4();
    const txDate = sanitizeIsoDate(params.transactionDate);
    const cleanNote = params.note?.trim() || null;

    await db.transaction(async () => {
      // Anti-Saldo-Minus Rule (v3.0 Spec Page 10)
      if (params.type === 'EXPENSE' && params.categoryId) {
        const balanceRows = await db.query<{ allocated_amount: number; total_spent: number }>(
          `SELECT
             cb.allocated_amount,
             COALESCE((
               SELECT SUM(t.amount)
               FROM transactions t
               WHERE t.period_id = cb.period_id
                 AND t.category_id = cb.category_id
                 AND t.type = 'EXPENSE'
                 AND t.deleted_at IS NULL
             ), 0) AS total_spent
           FROM category_budgets cb
           JOIN categories c ON c.id = cb.category_id
           WHERE cb.period_id = ? AND cb.category_id = ? AND c.is_archived = 0 AND c.deleted_at IS NULL`,
          [params.periodId, params.categoryId],
        );

        if (!balanceRows[0]) {
          throw new Error('Kantong anggaran tidak ditemukan pada periode ini');
        }
        const remaining = Math.max(0, Number(balanceRows[0].allocated_amount) - Number(balanceRows[0].total_spent));
        if (safeAmount > remaining) {
          throw new Error(`Nominal melebihi sisa kantong (Tersisa ${formatRupiah(remaining)})`);
        }
      }

      await db.run(
        `INSERT INTO transactions (id, period_id, category_id, type, amount, transaction_date, note)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          txId,
          params.periodId,
          params.type === 'EXPENSE' ? params.categoryId! : null,
          params.type,
          safeAmount,
          txDate,
          cleanNote,
        ],
      );

      if (params.tags && params.tags.length > 0) {
        const uniqueTags = Array.from(new Set(params.tags.map(normalizeTagName).filter((t) => t.length > 0)));
        for (const tagName of uniqueTags) {
          const existing = await db.query<TagRecord>('SELECT * FROM tags WHERE name = ?', [tagName]);
          let tagId = existing[0]?.id;
          if (!tagId) {
            tagId = uuidv4();
            await db.run('INSERT INTO tags (id, name, color_hex) VALUES (?, ?, ?)', [tagId, tagName, '#4338CA']);
          }
          await db.run('INSERT OR IGNORE INTO transaction_tags (transaction_id, tag_id) VALUES (?, ?)', [txId, tagId]);
        }
      }
    });

    const created = await db.query<TransactionRecord>('SELECT * FROM transactions WHERE id = ?', [txId]);
    return created[0];
  },

  async updateTransaction(params: {
    transactionId: string;
    type: TransactionType;
    amount: number;
    categoryId?: string | null;
    transactionDate?: string;
    note?: string;
  }): Promise<TransactionRecord> {
    const db = await getDatabase();
    const safeAmount = sanitizeRupiahAmount(params.amount, false);
    if (params.type === 'EXPENSE' && !params.categoryId) {
      throw new Error('Pilih kantong untuk pengeluaran');
    }

    const txDate = sanitizeIsoDate(params.transactionDate);
    const cleanNote = params.note?.trim() || null;

    await db.transaction(async () => {
      const existingRows = await db.query<TransactionRecord>(
        'SELECT * FROM transactions WHERE id = ? AND deleted_at IS NULL',
        [params.transactionId],
      );
      const existing = existingRows[0];
      if (!existing) {
        throw new Error('Transaksi tidak ditemukan atau sudah dihapus');
      }

      // Anti-Saldo-Minus Rule excluding this transaction's own previous amount
      if (params.type === 'EXPENSE' && params.categoryId) {
        const balanceRows = await db.query<{ allocated_amount: number; other_spent: number }>(
          `SELECT
             cb.allocated_amount,
             COALESCE((
               SELECT SUM(t.amount)
               FROM transactions t
               WHERE t.period_id = cb.period_id
                 AND t.category_id = cb.category_id
                 AND t.type = 'EXPENSE'
                 AND t.deleted_at IS NULL
                 AND t.id != ?
             ), 0) AS other_spent
           FROM category_budgets cb
           JOIN categories c ON c.id = cb.category_id
           WHERE cb.period_id = ? AND cb.category_id = ? AND c.is_archived = 0 AND c.deleted_at IS NULL`,
          [params.transactionId, existing.period_id, params.categoryId],
        );

        if (!balanceRows[0]) {
          throw new Error('Kantong anggaran tidak ditemukan pada periode ini');
        }
        const available = Math.max(0, Number(balanceRows[0].allocated_amount) - Number(balanceRows[0].other_spent));
        if (safeAmount > available) {
          throw new Error(`Nominal melebihi batas sisa kantong (Maksimal ${formatRupiah(available)})`);
        }
      }

      await db.run(
        `UPDATE transactions
         SET type = ?, category_id = ?, amount = ?, transaction_date = ?, note = ?, updated_at = datetime('now')
         WHERE id = ?`,
        [
          params.type,
          params.type === 'EXPENSE' ? params.categoryId! : null,
          safeAmount,
          txDate,
          cleanNote,
          params.transactionId,
        ],
      );
    });

    const updated = await db.query<TransactionRecord>('SELECT * FROM transactions WHERE id = ?', [
      params.transactionId,
    ]);
    return updated[0];
  },

  async queryTransactions(
    periodId: string,
    filters?: {
      search?: string;
      type?: 'ALL' | TransactionType;
      categoryId?: string | 'ALL' | 'INCOME';
      tag?: string | null;
    },
  ): Promise<TransactionListItem[]> {
    const db = await getDatabase();
    const conditions: string[] = ['t.period_id = ?', 't.deleted_at IS NULL'];
    const params: unknown[] = [periodId];

    if (filters?.type && filters.type !== 'ALL') {
      conditions.push('t.type = ?');
      params.push(filters.type);
    }

    if (filters?.categoryId && filters.categoryId !== 'ALL') {
      if (filters.categoryId === 'INCOME') {
        conditions.push("t.type = 'INCOME'");
      } else {
        conditions.push('t.category_id = ?');
        params.push(filters.categoryId);
      }
    }

    if (filters?.search && filters.search.trim().length > 0) {
      const q = `%${filters.search.trim().toLowerCase()}%`;
      conditions.push("(LOWER(COALESCE(t.note, '')) LIKE ? OR LOWER(COALESCE(c.name, '')) LIKE ?)");
      params.push(q, q);
    }

    if (filters?.tag && filters.tag.trim().length > 0) {
      const cleanTag = normalizeTagName(filters.tag);
      conditions.push(
        `EXISTS (
          SELECT 1 FROM transaction_tags tt
          JOIN tags tg ON tg.id = tt.tag_id
          WHERE tt.transaction_id = t.id AND tg.name = ?
        )`,
      );
      params.push(cleanTag);
    }

    const rows = await db.query<Omit<TransactionListItem, 'tags'>>(
      `SELECT t.*, c.name AS category_name, c.icon AS category_icon, c.color_hex AS category_color
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY t.transaction_date DESC, t.created_at DESC`,
      params,
    );

    if (rows.length === 0) return [];

    const txIds = rows.map((r) => r.id);
    const placeholders = txIds.map(() => '?').join(',');
    const tagLinks = await db.query<{ transaction_id: string; name: string }>(
      `SELECT tt.transaction_id, tg.name
       FROM transaction_tags tt
       JOIN tags tg ON tg.id = tt.tag_id
       WHERE tt.transaction_id IN (${placeholders})
       ORDER BY tg.name ASC`,
      txIds,
    );

    const tagsByTx = new Map<string, string[]>();
    for (const link of tagLinks) {
      const list = tagsByTx.get(link.transaction_id) ?? [];
      list.push(link.name);
      tagsByTx.set(link.transaction_id, list);
    }

    return rows.map((r) => ({ ...r, amount: Number(r.amount), tags: tagsByTx.get(r.id) ?? [] }));
  },

  async softDeleteWithUndo(transactionId: string): Promise<void> {
    const db = await getDatabase();
    await db.run(`UPDATE transactions SET deleted_at = datetime('now'), updated_at = datetime('now') WHERE id = ?`, [
      transactionId,
    ]);
  },

  async undoDeleteTransaction(transactionId: string): Promise<void> {
    const db = await getDatabase();
    await db.run(`UPDATE transactions SET deleted_at = NULL, updated_at = datetime('now') WHERE id = ?`, [
      transactionId,
    ]);
  },

  async getActualCashflow(periodId: string): Promise<ActualCashflow> {
    const db = await getDatabase();
    const [periods, rows] = await Promise.all([
      db.query<BudgetPeriod>('SELECT * FROM budget_periods WHERE id = ?', [periodId]),
      db.query<{ type: TransactionType; total: number; cnt: number }>(
        `SELECT type, COALESCE(SUM(amount), 0) AS total, COUNT(*) AS cnt
         FROM transactions WHERE period_id = ? AND deleted_at IS NULL GROUP BY type`,
        [periodId],
      ),
    ]);

    const plannedIncome = Number(periods[0]?.planned_income ?? 0);
    let extraIncome = 0;
    let totalExpense = 0;
    let expenseCount = 0;
    let incomeCount = 0;
    for (const row of rows) {
      if (row.type === 'INCOME') {
        extraIncome = Number(row.total);
        incomeCount = Number(row.cnt);
      }
      if (row.type === 'EXPENSE') {
        totalExpense = Number(row.total);
        expenseCount = Number(row.cnt);
      }
    }

    const totalIncome = plannedIncome + extraIncome;
    return {
      planned_income: plannedIncome,
      extra_income: extraIncome,
      total_income: totalIncome,
      total_expense: totalExpense,
      expense_count: expenseCount,
      income_count: incomeCount,
      net_balance: totalIncome - totalExpense,
    };
  },

  async getNatureBreakdown(periodId: string): Promise<NatureBreakdownItem[]> {
    const db = await getDatabase();
    const rows = await db.query<{ code: string; label: string; color_hex: string; amount: number }>(
      `SELECT
         COALESCE(bn.code, 'OTHER') AS code,
         COALESCE(bn.label, 'Lainnya / Bebas') AS label,
         COALESCE(bn.color_hex, '#64748B') AS color_hex,
         SUM(t.amount) AS amount
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
       LEFT JOIN bucket_natures bn ON bn.code = c.bucket_nature_code
       WHERE t.period_id = ? AND t.type = 'EXPENSE' AND t.deleted_at IS NULL
       GROUP BY COALESCE(bn.code, 'OTHER'), COALESCE(bn.label, 'Lainnya / Bebas'), COALESCE(bn.color_hex, '#64748B')
       ORDER BY amount DESC`,
      [periodId],
    );

    const amounts = rows.map((r) => Number(r.amount));
    const total = amounts.reduce((sum, a) => sum + a, 0);
    if (total === 0) return [];

    // Largest-remainder rounding guarantees exact 100% total (v3.0 Spec SS 14)
    const percents = distributePercentagesTo100(amounts);

    return rows.map((row, idx) => ({
      code: row.code,
      label: row.label,
      color_hex: row.color_hex,
      amount: amounts[idx],
      percent: percents[idx],
    }));
  },

  async getFinancialAnalysis(periodId: string): Promise<FinancialAnalysis> {
    const db = await getDatabase();
    const [periodRows, cashflow, catSpendRows, allPeriods] = await Promise.all([
      db.query<BudgetPeriod>('SELECT * FROM budget_periods WHERE id = ?', [periodId]),
      this.getActualCashflow(periodId),
      db.query<{
        id: string;
        name: string;
        bucket_nature_code: string | null;
        allocated_amount: number;
        total_spent: number;
      }>(
        `SELECT
           c.id, c.name, c.bucket_nature_code, cb.allocated_amount,
           COALESCE((
             SELECT SUM(t.amount)
             FROM transactions t
             WHERE t.period_id = cb.period_id AND t.category_id = cb.category_id AND t.type = 'EXPENSE' AND t.deleted_at IS NULL
           ), 0) AS total_spent
         FROM category_budgets cb
         JOIN categories c ON c.id = cb.category_id
         WHERE cb.period_id = ? AND c.is_archived = 0 AND c.deleted_at IS NULL`,
        [periodId],
      ),
      db.query<BudgetPeriod>('SELECT * FROM budget_periods ORDER BY period_key ASC'),
    ]);

    const activePeriod = periodRows[0];
    if (!activePeriod) throw new Error('Periode tidak ditemukan');

    const bounds = getPeriodBounds(activePeriod.period_key);
    const totalPockets = catSpendRows.length;
    const safePockets = catSpendRows.filter((c) => Number(c.total_spent) <= Number(c.allocated_amount)).length;

    const savingsAmount = catSpendRows
      .filter((c) => c.bucket_nature_code === 'SAVINGS')
      .reduce((sum, c) => sum + Number(c.total_spent), 0);

    const savingsRatio = cashflow.total_income > 0 ? Math.round((savingsAmount / cashflow.total_income) * 100) : 0;
    const remainingRatio =
      cashflow.total_income > 0 ? Math.max(0, Math.round((cashflow.net_balance / cashflow.total_income) * 100)) : 0;

    // Health Score (0-100): Savings (35pts @ >=20%) + Remaining (35pts @ >=25%) + Safe pockets (30pts)
    const savingsPts = Math.min(35, Math.round((savingsRatio / 20) * 35));
    const remainingPts = Math.min(35, Math.round((remainingRatio / 25) * 35));
    const pocketPts = totalPockets > 0 ? Math.round((safePockets / totalPockets) * 30) : 30;
    const score = Math.min(100, Math.max(0, savingsPts + remainingPts + pocketPts));

    let status: HealthStatusLabel = 'Sehat';
    if (score < 35) status = 'Kritis';
    else if (score < 55) status = 'Perhatian';
    else if (score < 75) status = 'Cukup';

    const dailyAverage = Math.round(cashflow.total_expense / bounds.lastDay);

    // 6-Month Trend ending at activePeriod (chronological)
    const activeIdx = allPeriods.findIndex((p) => p.id === activePeriod.id);
    const sliceStart = Math.max(0, activeIdx - 5);
    const windowPeriods = activeIdx >= 0 ? allPeriods.slice(sliceStart, activeIdx + 1) : [activePeriod];

    const periodIds = windowPeriods.map((p) => p.id);
    const placeholders = periodIds.map(() => '?').join(',');
    const periodAggs =
      periodIds.length > 0
        ? await db.query<{ period_id: string; type: string; total: number }>(
            `SELECT period_id, type, COALESCE(SUM(amount), 0) AS total
             FROM transactions
             WHERE period_id IN (${placeholders}) AND deleted_at IS NULL
             GROUP BY period_id, type`,
            periodIds,
          )
        : [];

    const expenseByPeriod = new Map<string, number>();
    const incomeByPeriod = new Map<string, number>();
    for (const row of periodAggs) {
      if (row.type === 'EXPENSE') expenseByPeriod.set(row.period_id, Number(row.total));
      if (row.type === 'INCOME') incomeByPeriod.set(row.period_id, Number(row.total));
    }

    const trend6Months: MonthlyTrendItem[] = windowPeriods.map((p) => {
      const pb = getPeriodBounds(p.period_key);
      return {
        period_id: p.id,
        period_key: p.period_key,
        short_label: pb.monthTitleShort,
        display_label: pb.displayLabel,
        total_expense: expenseByPeriod.get(p.id) ?? 0,
        total_income: Number(p.planned_income) + (incomeByPeriod.get(p.id) ?? 0),
        is_active: p.id === activePeriod.id,
      };
    });

    // Previous month comparison
    const prevItem = trend6Months.length >= 2 ? trend6Months[trend6Months.length - 2] : null;
    let vsLastMonthPercent: number | null = null;
    let vsLastMonthDiff: number | null = null;
    let prevMonthLabel: string | null = null;

    if (prevItem && prevItem.total_expense > 0) {
      prevMonthLabel = prevItem.display_label;
      vsLastMonthDiff = cashflow.total_expense - prevItem.total_expense;
      vsLastMonthPercent = Math.round((vsLastMonthDiff / prevItem.total_expense) * 100);
    }

    // Top spending category
    const sortedCats = [...catSpendRows].sort((a, b) => Number(b.total_spent) - Number(a.total_spent));
    const topCat = sortedCats[0] && Number(sortedCats[0].total_spent) > 0 ? sortedCats[0] : null;
    const topCategoryName = topCat?.name ?? null;
    const topCategoryAmount = topCat ? Number(topCat.total_spent) : 0;
    const topCategoryPercent =
      topCat && cashflow.total_expense > 0 ? Math.round((topCategoryAmount / cashflow.total_expense) * 100) : 0;

    const summaryText = `Diukur dari rasio tabungan (${savingsRatio}%), sisa saldo (${remainingRatio}%), & ${safePockets}/${totalPockets} kantong aman.`;

    const insights: string[] = [];
    if (topCategoryName) {
      insights.push(
        `Pengeluaran terbesar di ${topCategoryName} (${formatRupiah(topCategoryAmount)} · ${topCategoryPercent}%).`,
      );
    }
    if (vsLastMonthDiff !== null && prevMonthLabel) {
      if (vsLastMonthDiff < 0) {
        insights.push(`Lebih hemat ${formatRupiah(Math.abs(vsLastMonthDiff))} dibanding ${prevMonthLabel}.`);
      } else if (vsLastMonthDiff > 0) {
        insights.push(`Lebih tinggi ${formatRupiah(vsLastMonthDiff)} dibanding ${prevMonthLabel}.`);
      } else {
        insights.push(`Pengeluaran sama persis dengan ${prevMonthLabel}.`);
      }
    }

    return {
      score,
      status,
      savings_amount: savingsAmount,
      savings_ratio: savingsRatio,
      remaining_ratio: remainingRatio,
      safe_pockets_count: safePockets,
      total_pockets_count: totalPockets,
      daily_average: dailyAverage,
      days_in_month: bounds.lastDay,
      vs_last_month_percent: vsLastMonthPercent,
      vs_last_month_diff: vsLastMonthDiff,
      prev_month_label: prevMonthLabel,
      top_category_name: topCategoryName,
      top_category_amount: topCategoryAmount,
      top_category_percent: topCategoryPercent,
      summary_text: summaryText,
      insights,
      trend_6_months: trend6Months,
    };
  },

  /**
   * Dynamic report query supporting multi-month ranges ('1m' | '3m' | '6m' | 'all')
   * and optional single-pocket filtering.
   * For default ('1m' + 'ALL'), results match getActualCashflow / getNatureBreakdown / getFinancialAnalysis identically.
   */
  async getFilteredReport(params: {
    anchorPeriodId: string;
    range: ReportRangeKey;
    categoryId?: string | 'ALL';
  }): Promise<FilteredReportData> {
    const db = await getDatabase();
    const allPeriods = await db.query<BudgetPeriod>('SELECT * FROM budget_periods ORDER BY period_key ASC');
    const anchorIdx = allPeriods.findIndex((p) => p.id === params.anchorPeriodId);
    const anchorPeriod = anchorIdx >= 0 ? allPeriods[anchorIdx] : allPeriods[allPeriods.length - 1];
    if (!anchorPeriod) throw new Error('Periode tidak ditemukan');

    const effectiveAnchorIdx = anchorIdx >= 0 ? anchorIdx : allPeriods.length - 1;
    let targetPeriods: BudgetPeriod[];
    if (params.range === '1m') {
      targetPeriods = [anchorPeriod];
    } else if (params.range === '3m') {
      targetPeriods = allPeriods.slice(Math.max(0, effectiveAnchorIdx - 2), effectiveAnchorIdx + 1);
    } else if (params.range === '6m') {
      targetPeriods = allPeriods.slice(Math.max(0, effectiveAnchorIdx - 5), effectiveAnchorIdx + 1);
    } else {
      targetPeriods = allPeriods;
    }

    const periodIds = targetPeriods.map((p) => p.id);
    const placeholders = periodIds.map(() => '?').join(',');

    // Available pockets across the selected periods (active pockets or pockets with recorded expenses)
    const rawAvailableCategories = await db.query<ReportFilterCategoryOption & { bucket_nature_code: string | null }>(
      `SELECT DISTINCT c.id, c.name, c.color_hex, c.bucket_nature_code
       FROM category_budgets cb
       JOIN categories c ON c.id = cb.category_id
       WHERE cb.period_id IN (${placeholders})
         AND c.deleted_at IS NULL
         AND (
           c.is_archived = 0
           OR EXISTS (
             SELECT 1 FROM transactions t
             WHERE t.period_id IN (${placeholders})
               AND t.category_id = c.id
               AND t.type = 'EXPENSE'
               AND t.deleted_at IS NULL
           )
         )
       ORDER BY c.sort_order ASC, c.name ASC`,
      [...periodIds, ...periodIds],
    );
    const availableCategories: ReportFilterCategoryOption[] = rawAvailableCategories.map(({ id, name, color_hex }) => ({
      id,
      name,
      color_hex,
    }));

    const requestedCatId = params.categoryId && params.categoryId !== 'ALL' ? params.categoryId : 'ALL';
    const matchedCat =
      requestedCatId !== 'ALL' ? (rawAvailableCategories.find((c) => c.id === requestedCatId) ?? null) : null;
    const selectedCategoryId: string | 'ALL' = matchedCat ? matchedCat.id : 'ALL';

    // Human-friendly range label
    const firstBounds = getPeriodBounds(targetPeriods[0].period_key);
    const lastBounds = getPeriodBounds(targetPeriods[targetPeriods.length - 1].period_key);
    const rangeLabel =
      targetPeriods.length === 1
        ? lastBounds.displayLabel
        : `${firstBounds.monthTitleShort} – ${lastBounds.displayLabel} (${targetPeriods.length} Bulan)`;

    // Fast path for exact default ('1m' + 'ALL') so numbers are guaranteed 100% identical to v3.0
    if (params.range === '1m' && selectedCategoryId === 'ALL') {
      const [cashflow, breakdown, analysis] = await Promise.all([
        this.getActualCashflow(anchorPeriod.id),
        this.getNatureBreakdown(anchorPeriod.id),
        this.getFinancialAnalysis(anchorPeriod.id),
      ]);
      return {
        range_key: '1m',
        range_label: rangeLabel,
        period_count: 1,
        included_period_ids: [anchorPeriod.id],
        selected_category_id: 'ALL',
        selected_category_name: null,
        selected_category_color: null,
        available_categories: availableCategories,
        cashflow,
        pocket_allocated_total: 0,
        pocket_average_per_month: 0,
        pocket_remaining_total: 0,
        breakdown,
        analysis,
      };
    }

    // Multi-month and/or single-pocket aggregation
    const [txSummaryRows, budgetRows] = await Promise.all([
      db.query<{ type: TransactionType; total: number; cnt: number }>(
        `SELECT type, COALESCE(SUM(amount), 0) AS total, COUNT(*) AS cnt
         FROM transactions
         WHERE period_id IN (${placeholders}) AND deleted_at IS NULL
         GROUP BY type`,
        periodIds,
      ),
      db.query<{
        period_id: string;
        category_id: string;
        name: string;
        bucket_nature_code: string | null;
        allocated_amount: number;
        total_spent: number;
        tx_count: number;
      }>(
        `SELECT
           cb.period_id,
           c.id AS category_id,
           c.name,
           c.bucket_nature_code,
           cb.allocated_amount,
           COALESCE((
             SELECT SUM(t.amount)
             FROM transactions t
             WHERE t.period_id = cb.period_id
               AND t.category_id = cb.category_id
               AND t.type = 'EXPENSE'
               AND t.deleted_at IS NULL
           ), 0) AS total_spent,
           COALESCE((
             SELECT COUNT(*)
             FROM transactions t
             WHERE t.period_id = cb.period_id
               AND t.category_id = cb.category_id
               AND t.type = 'EXPENSE'
               AND t.deleted_at IS NULL
           ), 0) AS tx_count
         FROM category_budgets cb
         JOIN categories c ON c.id = cb.category_id
         WHERE cb.period_id IN (${placeholders}) AND c.is_archived = 0 AND c.deleted_at IS NULL`,
        periodIds,
      ),
    ]);

    const plannedIncomeTotal = targetPeriods.reduce((sum, p) => sum + Number(p.planned_income), 0);
    let extraIncomeTotal = 0;
    let allExpenseTotal = 0;
    let allExpenseCount = 0;
    let allIncomeCount = 0;
    for (const row of txSummaryRows) {
      if (row.type === 'INCOME') {
        extraIncomeTotal = Number(row.total);
        allIncomeCount = Number(row.cnt);
      }
      if (row.type === 'EXPENSE') {
        allExpenseTotal = Number(row.total);
        allExpenseCount = Number(row.cnt);
      }
    }

    // Trend window (up to 6 months ending at anchorPeriod, or last 6 months in 'all')
    const trendAnchorIdx = params.range === 'all' ? allPeriods.length - 1 : effectiveAnchorIdx;
    const trendWindow = allPeriods.slice(Math.max(0, trendAnchorIdx - 5), trendAnchorIdx + 1);
    const trendIds = trendWindow.map((p) => p.id);
    const trendPlaceholders = trendIds.map(() => '?').join(',');
    const includedSet = new Set(periodIds);

    let cashflow: ActualCashflow;
    let breakdown: NatureBreakdownItem[] = [];
    let pocketAllocatedTotal = 0;
    let pocketAveragePerMonth = 0;
    let pocketRemainingTotal = 0;

    if (selectedCategoryId === 'ALL') {
      const totalIncome = plannedIncomeTotal + extraIncomeTotal;
      cashflow = {
        planned_income: plannedIncomeTotal,
        extra_income: extraIncomeTotal,
        total_income: totalIncome,
        total_expense: allExpenseTotal,
        expense_count: allExpenseCount,
        income_count: allIncomeCount,
        net_balance: totalIncome - allExpenseTotal,
      };

      // Nature breakdown across selected range
      const natureRows = await db.query<{ code: string; label: string; color_hex: string; amount: number }>(
        `SELECT
           COALESCE(bn.code, 'OTHER') AS code,
           COALESCE(bn.label, 'Lainnya / Bebas') AS label,
           COALESCE(bn.color_hex, '#64748B') AS color_hex,
           SUM(t.amount) AS amount
         FROM transactions t
         JOIN categories c ON c.id = t.category_id
         LEFT JOIN bucket_natures bn ON bn.code = c.bucket_nature_code
         WHERE t.period_id IN (${placeholders}) AND t.type = 'EXPENSE' AND t.deleted_at IS NULL
         GROUP BY COALESCE(bn.code, 'OTHER'), COALESCE(bn.label, 'Lainnya / Bebas'), COALESCE(bn.color_hex, '#64748B')
         ORDER BY amount DESC`,
        periodIds,
      );
      const amounts = natureRows.map((r) => Number(r.amount));
      const totalAmt = amounts.reduce((s, a) => s + a, 0);
      if (totalAmt > 0) {
        const percents = distributePercentagesTo100(amounts);
        breakdown = natureRows.map((r, i) => ({
          code: r.code,
          label: r.label,
          color_hex: r.color_hex,
          amount: amounts[i],
          percent: percents[i],
        }));
      }
    } else {
      // Single pocket focus across selected range
      const pocketRows = budgetRows.filter((b) => b.category_id === selectedCategoryId);
      pocketAllocatedTotal = pocketRows.reduce((s, r) => s + Number(r.allocated_amount), 0);
      const pocketSpentRows = await db.query<{ total: number; cnt: number }>(
        `SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS cnt
         FROM transactions
         WHERE period_id IN (${placeholders})
           AND category_id = ?
           AND type = 'EXPENSE'
           AND deleted_at IS NULL`,
        [...periodIds, selectedCategoryId],
      );
      const pocketSpent = Number(pocketSpentRows[0]?.total ?? 0);
      const pocketTxCount = Number(pocketSpentRows[0]?.cnt ?? 0);
      pocketRemainingTotal = Math.max(0, pocketAllocatedTotal - pocketSpent);
      pocketAveragePerMonth = Math.round(pocketSpent / Math.max(1, targetPeriods.length));

      cashflow = {
        planned_income: pocketAllocatedTotal,
        extra_income: 0,
        total_income: pocketAllocatedTotal,
        total_expense: pocketSpent,
        expense_count: pocketTxCount,
        income_count: 0,
        net_balance: pocketRemainingTotal,
      };

      // Donut shows Selected Pocket vs Other Pockets share of total spending in range
      if (allExpenseTotal > 0) {
        const othersAmt = Math.max(0, allExpenseTotal - pocketSpent);
        if (othersAmt > 0 && pocketSpent > 0) {
          const percents = distributePercentagesTo100([pocketSpent, othersAmt]);
          breakdown = [
            {
              code: selectedCategoryId,
              label: matchedCat!.name,
              color_hex: matchedCat!.color_hex || '#059669',
              amount: pocketSpent,
              percent: percents[0],
            },
            {
              code: 'OTHERS',
              label: 'Kantong Lainnya',
              color_hex: '#94A3B8',
              amount: othersAmt,
              percent: percents[1],
            },
          ];
        } else if (pocketSpent > 0) {
          breakdown = [
            {
              code: selectedCategoryId,
              label: matchedCat!.name,
              color_hex: matchedCat!.color_hex || '#059669',
              amount: pocketSpent,
              percent: 100,
            },
          ];
        }
      }
    }

    // Trend bars (filtered by pocket if selectedCategoryId !== 'ALL')
    const trendAggs =
      trendIds.length > 0
        ? selectedCategoryId === 'ALL'
          ? await db.query<{ period_id: string; type: string; total: number }>(
              `SELECT period_id, type, COALESCE(SUM(amount), 0) AS total
               FROM transactions
               WHERE period_id IN (${trendPlaceholders}) AND deleted_at IS NULL
               GROUP BY period_id, type`,
              trendIds,
            )
          : await db.query<{ period_id: string; type: string; total: number }>(
              `SELECT period_id, type, COALESCE(SUM(amount), 0) AS total
               FROM transactions
               WHERE period_id IN (${trendPlaceholders}) AND category_id = ? AND type = 'EXPENSE' AND deleted_at IS NULL
               GROUP BY period_id, type`,
              [...trendIds, selectedCategoryId],
            )
        : [];

    const trendExpByPeriod = new Map<string, number>();
    const trendIncByPeriod = new Map<string, number>();
    for (const row of trendAggs) {
      if (row.type === 'EXPENSE') trendExpByPeriod.set(row.period_id, Number(row.total));
      if (row.type === 'INCOME') trendIncByPeriod.set(row.period_id, Number(row.total));
    }

    const trend6Months: MonthlyTrendItem[] = trendWindow.map((p) => {
      const pb = getPeriodBounds(p.period_key);
      return {
        period_id: p.id,
        period_key: p.period_key,
        short_label: pb.monthTitleShort,
        display_label: pb.displayLabel,
        total_expense: trendExpByPeriod.get(p.id) ?? 0,
        total_income: Number(p.planned_income) + (trendIncByPeriod.get(p.id) ?? 0),
        is_active: includedSet.has(p.id),
      };
    });

    // Previous month comparison on the trend's latest two points
    const latestItem = trend6Months[trend6Months.length - 1] ?? null;
    const prevItem = trend6Months.length >= 2 ? trend6Months[trend6Months.length - 2] : null;
    let vsLastMonthPercent: number | null = null;
    let vsLastMonthDiff: number | null = null;
    let prevMonthLabel: string | null = null;
    if (latestItem && prevItem && prevItem.total_expense > 0) {
      prevMonthLabel = prevItem.display_label;
      vsLastMonthDiff = latestItem.total_expense - prevItem.total_expense;
      vsLastMonthPercent = Math.round((vsLastMonthDiff / prevItem.total_expense) * 100);
    }

    const totalDays = targetPeriods.reduce((sum, p) => sum + getPeriodBounds(p.period_key).lastDay, 0);
    const dailyAverage = Math.round(cashflow.total_expense / Math.max(1, totalDays));

    // Score & insights
    const relevantBudgets =
      selectedCategoryId === 'ALL' ? budgetRows : budgetRows.filter((b) => b.category_id === selectedCategoryId);
    const totalPockets = relevantBudgets.length;
    const safePockets = relevantBudgets.filter((b) => Number(b.total_spent) <= Number(b.allocated_amount)).length;

    const savingsAmount = budgetRows
      .filter((b) => b.bucket_nature_code === 'SAVINGS')
      .reduce((s, b) => s + Number(b.total_spent), 0);
    const overallIncome = plannedIncomeTotal + extraIncomeTotal;
    const savingsRatio = overallIncome > 0 ? Math.round((savingsAmount / overallIncome) * 100) : 0;
    const remainingRatio =
      cashflow.total_income > 0 ? Math.max(0, Math.round((cashflow.net_balance / cashflow.total_income) * 100)) : 0;

    let score: number;
    if (selectedCategoryId === 'ALL') {
      const savingsPts = Math.min(35, Math.round((savingsRatio / 20) * 35));
      const remainingPts = Math.min(35, Math.round((remainingRatio / 25) * 35));
      const pocketPts = totalPockets > 0 ? Math.round((safePockets / totalPockets) * 30) : 30;
      score = Math.min(100, Math.max(0, savingsPts + remainingPts + pocketPts));
    } else if (matchedCat?.bucket_nature_code === 'SAVINGS') {
      const achievedRatio = pocketAllocatedTotal > 0 ? Math.min(1, cashflow.total_expense / pocketAllocatedTotal) : 0;
      score = Math.min(100, Math.max(20, Math.round(achievedRatio * 100)));
    } else {
      const usedRatio = pocketAllocatedTotal > 0 ? cashflow.total_expense / pocketAllocatedTotal : 0;
      score = Math.min(100, Math.max(20, Math.round((1 - Math.min(1, usedRatio) * 0.65) * 100)));
    }

    let status: HealthStatusLabel = 'Sehat';
    if (score < 35) status = 'Kritis';
    else if (score < 55) status = 'Perhatian';
    else if (score < 75) status = 'Cukup';

    // Top category across range
    const spendByCat = new Map<string, { name: string; total: number }>();
    for (const row of relevantBudgets) {
      const prev = spendByCat.get(row.category_id);
      if (prev) prev.total += Number(row.total_spent);
      else spendByCat.set(row.category_id, { name: row.name, total: Number(row.total_spent) });
    }
    const sortedCats = Array.from(spendByCat.values()).sort((a, b) => b.total - a.total);
    const topCat = sortedCats[0] && sortedCats[0].total > 0 ? sortedCats[0] : null;
    const topCategoryName = topCat?.name ?? null;
    const topCategoryAmount = topCat ? topCat.total : 0;
    const topCategoryPercent =
      topCat && allExpenseTotal > 0 ? Math.round((topCategoryAmount / allExpenseTotal) * 100) : 0;

    const insights: string[] = [];
    if (selectedCategoryId === 'ALL') {
      if (topCategoryName) {
        insights.push(
          `Pengeluaran terbesar di ${topCategoryName} (${formatRupiah(topCategoryAmount)} · ${topCategoryPercent}%).`,
        );
      }
      if (targetPeriods.length > 1) {
        const avgMonth = Math.round(cashflow.total_expense / targetPeriods.length);
        insights.push(
          `Rata-rata pengeluaran ${formatRupiah(avgMonth)} per bulan selama ${targetPeriods.length} bulan.`,
        );
      }
    } else if (matchedCat) {
      const share = allExpenseTotal > 0 ? Math.round((cashflow.total_expense / allExpenseTotal) * 100) : 0;
      insights.push(`${matchedCat.name} menyumbang ${share}% dari total pengeluaran pada rentang ${rangeLabel}.`);
      if (targetPeriods.length > 1) {
        insights.push(`Rata-rata terpakai ${formatRupiah(pocketAveragePerMonth)} per bulan.`);
      }
    }
    if (vsLastMonthDiff !== null && prevMonthLabel) {
      if (vsLastMonthDiff < 0) {
        insights.push(
          `Bulan terakhir lebih hemat ${formatRupiah(Math.abs(vsLastMonthDiff))} dibanding ${prevMonthLabel}.`,
        );
      } else if (vsLastMonthDiff > 0) {
        insights.push(`Bulan terakhir lebih tinggi ${formatRupiah(vsLastMonthDiff)} dibanding ${prevMonthLabel}.`);
      }
    }

    const summaryText =
      selectedCategoryId === 'ALL'
        ? `Diukur dari rasio tabungan (${savingsRatio}%), sisa saldo (${remainingRatio}%), & ${safePockets}/${totalPockets} kantong aman.`
        : `Terpakai ${formatRupiah(cashflow.total_expense)} dari alokasi ${formatRupiah(pocketAllocatedTotal)} (${rangeLabel}).`;

    return {
      range_key: params.range,
      range_label: rangeLabel,
      period_count: targetPeriods.length,
      included_period_ids: periodIds,
      selected_category_id: selectedCategoryId,
      selected_category_name: matchedCat?.name ?? null,
      selected_category_color: matchedCat?.color_hex ?? null,
      available_categories: availableCategories,
      cashflow,
      pocket_allocated_total: pocketAllocatedTotal,
      pocket_average_per_month: pocketAveragePerMonth,
      pocket_remaining_total: pocketRemainingTotal,
      breakdown,
      analysis: {
        score,
        status,
        savings_amount: savingsAmount,
        savings_ratio: savingsRatio,
        remaining_ratio: remainingRatio,
        safe_pockets_count: safePockets,
        total_pockets_count: totalPockets,
        daily_average: dailyAverage,
        days_in_month: totalDays,
        vs_last_month_percent: vsLastMonthPercent,
        vs_last_month_diff: vsLastMonthDiff,
        prev_month_label: prevMonthLabel,
        top_category_name: topCategoryName,
        top_category_amount: topCategoryAmount,
        top_category_percent: topCategoryPercent,
        summary_text: summaryText,
        insights,
        trend_6_months: trend6Months,
      },
    };
  },
};
