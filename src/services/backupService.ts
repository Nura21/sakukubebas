import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

import { getDatabase } from '../db/database';
import type {
  AppSettingRecord,
  BackupPayloadV1,
  BudgetPeriod,
  BudgetReallocationRecord,
  Category,
  CategoryBudget,
  TagRecord,
  TransactionRecord,
  TransactionTagRecord,
} from '../types/budget';

const REQUIRED_DATA_KEYS: (keyof BackupPayloadV1['data'])[] = [
  'app_settings',
  'budget_periods',
  'categories',
  'category_budgets',
  'transactions',
  'tags',
  'transaction_tags',
  'budget_reallocations',
];

function parseAndValidateBackup(rawJson: string): BackupPayloadV1 {
  let parsed: BackupPayloadV1;
  try {
    parsed = JSON.parse(rawJson) as BackupPayloadV1;
  } catch {
    throw new Error('Format file JSON tidak valid atau rusak');
  }

  const validStructure =
    Boolean(parsed) &&
    parsed.app === 'SakuBebas' &&
    parsed.schema_version === 1 &&
    Boolean(parsed.data) &&
    REQUIRED_DATA_KEYS.every((key) => Array.isArray(parsed.data[key]));

  if (!validStructure) {
    throw new Error('Struktur backup SakuBebas (schema_version: 1) tidak sesuai');
  }
  return parsed;
}

export const backupService = {
  async exportBackupJson(): Promise<BackupPayloadV1> {
    const db = await getDatabase();
    const [
      app_settings,
      budget_periods,
      categories,
      category_budgets,
      transactions,
      tags,
      transaction_tags,
      budget_reallocations,
    ] = await Promise.all([
      db.query<AppSettingRecord>('SELECT * FROM app_settings'),
      db.query<BudgetPeriod>('SELECT * FROM budget_periods'),
      db.query<Category>('SELECT * FROM categories'),
      db.query<CategoryBudget>('SELECT * FROM category_budgets'),
      db.query<TransactionRecord>('SELECT * FROM transactions'),
      db.query<TagRecord>('SELECT * FROM tags'),
      db.query<TransactionTagRecord>('SELECT * FROM transaction_tags'),
      db.query<BudgetReallocationRecord>('SELECT * FROM budget_reallocations'),
    ]);

    return {
      app: 'SakuBebas',
      schema_version: 1,
      exported_at: new Date().toISOString(),
      data: {
        app_settings,
        budget_periods,
        categories,
        category_budgets,
        transactions,
        tags,
        transaction_tags,
        budget_reallocations,
      },
    };
  },

  async restoreBackupJson(rawJson: string): Promise<void> {
    const parsed = parseAndValidateBackup(rawJson);
    const db = await getDatabase();
    const nowIso = new Date().toISOString();

    await db.transaction(async () => {
      for (const table of [
        'transaction_tags',
        'budget_reallocations',
        'transactions',
        'category_budgets',
        'categories',
        'budget_periods',
        'tags',
        'app_settings',
      ]) {
        await db.run(`DELETE FROM ${table}`);
      }

      for (const s of parsed.data.app_settings) {
        await db.run('INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)', [
          s.key,
          s.value,
          s.updated_at || nowIso,
        ]);
      }
      for (const t of parsed.data.tags) {
        await db.run('INSERT INTO tags (id, name, color_hex, created_at) VALUES (?, ?, ?, ?)', [
          t.id,
          t.name,
          t.color_hex || '#64748B',
          t.created_at || nowIso,
        ]);
      }
      for (const p of parsed.data.budget_periods) {
        await db.run(
          `INSERT INTO budget_periods (id, period_key, start_date, end_date, planned_income, starter_pack_id, currency_code, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            p.id,
            p.period_key,
            p.start_date,
            p.end_date,
            p.planned_income,
            p.starter_pack_id ?? null,
            p.currency_code || 'IDR',
            p.created_at || nowIso,
            p.updated_at || nowIso,
          ],
        );
      }
      for (const c of parsed.data.categories) {
        await db.run(
          `INSERT INTO categories (id, name, icon, color_hex, bucket_nature_code, source_pack_item_id, sort_order, is_archived, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            c.id,
            c.name,
            c.icon || 'wallet',
            c.color_hex || '#2563EB',
            c.bucket_nature_code ?? null,
            c.source_pack_item_id ?? null,
            c.sort_order ?? 0,
            c.is_archived ? 1 : 0,
            c.created_at || nowIso,
            c.updated_at || nowIso,
            c.deleted_at ?? null,
          ],
        );
      }
      for (const cb of parsed.data.category_budgets) {
        await db.run(
          `INSERT INTO category_budgets (id, period_id, category_id, allocated_amount, note, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            cb.id,
            cb.period_id,
            cb.category_id,
            cb.allocated_amount,
            cb.note ?? null,
            cb.created_at || nowIso,
            cb.updated_at || nowIso,
          ],
        );
      }
      for (const tx of parsed.data.transactions) {
        await db.run(
          `INSERT INTO transactions (id, period_id, category_id, type, amount, transaction_date, note, created_at, updated_at, deleted_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            tx.id,
            tx.period_id,
            tx.category_id ?? null,
            tx.type,
            tx.amount,
            tx.transaction_date,
            tx.note ?? null,
            tx.created_at || nowIso,
            tx.updated_at || nowIso,
            tx.deleted_at ?? null,
          ],
        );
      }
      for (const tt of parsed.data.transaction_tags) {
        await db.run('INSERT INTO transaction_tags (transaction_id, tag_id) VALUES (?, ?)', [
          tt.transaction_id,
          tt.tag_id,
        ]);
      }
      for (const r of parsed.data.budget_reallocations) {
        await db.run(
          `INSERT INTO budget_reallocations (id, period_id, from_category_id, to_category_id, amount, reason, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [r.id, r.period_id, r.from_category_id, r.to_category_id, r.amount, r.reason ?? null, r.created_at || nowIso],
        );
      }

      const fkViolations = await db.query<Record<string, unknown>>('PRAGMA foreign_key_check;');
      if (fkViolations.length > 0) {
        throw new Error('Backup memiliki referensi data yang tidak konsisten (foreign key error)');
      }
    });
  },

  async saveAndShareBackup(payload: BackupPayloadV1): Promise<string> {
    const jsonString = JSON.stringify(payload, null, 2);
    const fileName = `sakubebas-backup-${new Date().toISOString().slice(0, 10)}.json`;

    if (Capacitor.isNativePlatform()) {
      const result = await Filesystem.writeFile({
        path: fileName,
        data: jsonString,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });

      await Share.share({
        title: 'Backup SakuBebas (JSON)',
        text: 'File cadangan data anggaran SakuBebas (offline-first)',
        url: result.uri,
        dialogTitle: 'Bagikan / Simpan Backup SakuBebas',
      });
      return fileName;
    }

    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return fileName;
  },
};
