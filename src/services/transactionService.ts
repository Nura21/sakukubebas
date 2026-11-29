import { v4 as uuidv4 } from 'uuid';

import { getDatabase } from '../db/database';
import type {
  ActualCashflow,
  BudgetPeriod,
  NatureBreakdownItem,
  TagRecord,
  TransactionListItem,
  TransactionRecord,
  TransactionType,
} from '../types/budget';
import { normalizeTagName } from '../utils/format';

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
      throw new Error('Pilih kantong kategori untuk pengeluaran');
    }

    const txId = uuidv4();
    const txDate = sanitizeIsoDate(params.transactionDate);
    const cleanNote = params.note?.trim() || null;

    await db.transaction(async () => {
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

  async queryTransactions(
    periodId: string,
    filters?: { search?: string; type?: 'ALL' | TransactionType; tag?: string | null },
  ): Promise<TransactionListItem[]> {
    const db = await getDatabase();
    const conditions: string[] = ['t.period_id = ?', 't.deleted_at IS NULL'];
    const params: unknown[] = [periodId];

    if (filters?.type && filters.type !== 'ALL') {
      conditions.push('t.type = ?');
      params.push(filters.type);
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
      db.query<{ type: TransactionType; total: number }>(
        `SELECT type, COALESCE(SUM(amount), 0) AS total
         FROM transactions WHERE period_id = ? AND deleted_at IS NULL GROUP BY type`,
        [periodId],
      ),
    ]);

    const plannedIncome = Number(periods[0]?.planned_income ?? 0);
    let extraIncome = 0;
    let totalExpense = 0;
    for (const row of rows) {
      if (row.type === 'INCOME') extraIncome = Number(row.total);
      if (row.type === 'EXPENSE') totalExpense = Number(row.total);
    }

    const totalIncome = plannedIncome + extraIncome;
    return {
      planned_income: plannedIncome,
      extra_income: extraIncome,
      total_income: totalIncome,
      total_expense: totalExpense,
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

    const total = rows.reduce((sum, r) => sum + Number(r.amount), 0);
    if (total === 0) return [];

    return rows.map((row) => ({
      code: row.code,
      label: row.label,
      color_hex: row.color_hex,
      amount: Number(row.amount),
      percent: Math.round((Number(row.amount) / total) * 100),
    }));
  },
};
