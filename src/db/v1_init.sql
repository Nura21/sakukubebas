CREATE TABLE IF NOT EXISTS bucket_natures (
  code TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  description TEXT,
  color_hex TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS starter_packs (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  is_custom INTEGER NOT NULL DEFAULT 0 CHECK (is_custom IN (0, 1)),
  research_badge TEXT,
  research_summary TEXT,
  research_url TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS starter_pack_items (
  id TEXT PRIMARY KEY,
  starter_pack_id TEXT NOT NULL REFERENCES starter_packs(id) ON DELETE CASCADE,
  default_name TEXT NOT NULL,
  default_icon TEXT NOT NULL,
  default_color_hex TEXT NOT NULL,
  default_percent REAL NOT NULL CHECK (default_percent >= 0 AND default_percent <= 100),
  bucket_nature_code TEXT REFERENCES bucket_natures(code),
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS budget_periods (
  id TEXT PRIMARY KEY,
  period_key TEXT NOT NULL UNIQUE,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  planned_income INTEGER NOT NULL DEFAULT 0 CHECK (planned_income >= 0),
  starter_pack_id TEXT REFERENCES starter_packs(id),
  currency_code TEXT NOT NULL DEFAULT 'IDR',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT 'wallet',
  color_hex TEXT NOT NULL DEFAULT '#2563EB',
  bucket_nature_code TEXT REFERENCES bucket_natures(code) ON DELETE SET NULL,
  source_pack_item_id TEXT REFERENCES starter_pack_items(id) ON DELETE SET NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS category_budgets (
  id TEXT PRIMARY KEY,
  period_id TEXT NOT NULL REFERENCES budget_periods(id) ON DELETE CASCADE,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  allocated_amount INTEGER NOT NULL DEFAULT 0 CHECK (allocated_amount >= 0),
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (period_id, category_id)
);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  period_id TEXT NOT NULL REFERENCES budget_periods(id) ON DELETE CASCADE,
  category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('INCOME', 'EXPENSE')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  transaction_date TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT,
  CHECK ((type = 'EXPENSE' AND category_id IS NOT NULL) OR (type = 'INCOME'))
);

CREATE TABLE IF NOT EXISTS tags (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  color_hex TEXT DEFAULT '#64748B',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS transaction_tags (
  transaction_id TEXT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (transaction_id, tag_id)
);

CREATE TABLE IF NOT EXISTS budget_reallocations (
  id TEXT PRIMARY KEY,
  period_id TEXT NOT NULL REFERENCES budget_periods(id) ON DELETE CASCADE,
  from_category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  to_category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  amount INTEGER NOT NULL CHECK (amount > 0),
  reason TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (from_category_id <> to_category_id)
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_category_budgets_period ON category_budgets(period_id);
CREATE INDEX IF NOT EXISTS idx_transactions_period_date ON transactions(period_id, transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_reallocations_period ON budget_reallocations(period_id);
CREATE INDEX IF NOT EXISTS idx_transaction_tags_tag ON transaction_tags(tag_id);

-- Seed Master Bucket Natures (4 nilai)
INSERT OR IGNORE INTO bucket_natures (code, label, description, color_hex, sort_order) VALUES
  ('NEEDS', 'Kebutuhan Wajib', 'Pengeluaran pokok, tagihan rutin, kos, dan cicilan wajib', '#2563EB', 1),
  ('SAVINGS', 'Simpanan', 'Tabungan, dana darurat, dan investasi jangka panjang', '#10B981', 2),
  ('WANTS', 'Keinginan', 'Gaya hidup, kopi, hiburan, dan belanja opsional', '#D97706', 3),
  ('SOCIAL', 'Sosial & Keluarga', 'Kiriman orang tua, zakat, sedekah, dan dana sosial', '#7C3AED', 4);

-- Seed Master Starter Packs (2 Berbasis Riset + 1 Custom)
INSERT OR IGNORE INTO starter_packs (id, name, subtitle, is_custom, research_badge, research_summary, research_url, sort_order, is_active) VALUES
  (
    'pack_50_30_20',
    'Seimbang (50 / 30 / 20)',
    'Tiga pos besar yang simpel dan mudah dijaga',
    0,
    'Riset Harvard • Warren & Tyagi (2005)',
    'Balanced Money Formula (Elizabeth Warren & Amelia Warren Tyagi, 2005) membagi penghasilan menjadi 50% kebutuhan pokok, 30% keinginan, dan 20% simpanan agar kondisi finansial stabil tanpa kerumitan.',
    'https://www.acorns.com/learn/saving/50-30-20-budget-rule/',
    1,
    1
  ),
  (
    'pack_40_30_20_10',
    'Prioritas Tabungan & Cicilan',
    '40 / 30 / 20 / 10 — Amankan simpanan di awal',
    0,
    'Pay-Yourself-First & Acuan OJK',
    'Menggabungkan prinsip Pay-Yourself-First (JBE-4IR) dan acuan Buku Saku OJK: memprioritaskan 20% tabungan & 10% sosial di urutan pertama, batas cicilan 30%, serta 40% kebutuhan harian.',
    'https://sikapiuangmu.ojk.go.id/',
    2,
    1
  ),
  (
    'pack_custom',
    'Custom (Buat Sendiri)',
    'Mulai dari layar bersih sesuai gaya hidupmu',
    1,
    'Mental Budgeting • Thaler (1999)',
    'Berdasarkan riset Mental Budgeting (Thaler, 1999; Heath & Soll, 1996), kebebasan memberi nama dan mengelompokkan pos sendiri meningkatkan rasa kendali serta konsistensi pencatatan.',
    'https://doi.org/10.1002/(SICI)1099-0771(199909)12:3%3C183::AID-BDM318%3E3.0.CO;2-F',
    3,
    1
  );

-- Seed Starter Pack Items
INSERT OR IGNORE INTO starter_pack_items (id, starter_pack_id, default_name, default_icon, default_color_hex, default_percent, bucket_nature_code, sort_order) VALUES
  ('spi_50_needs', 'pack_50_30_20', 'Kebutuhan Pokok', 'home', '#2563EB', 50, 'NEEDS', 1),
  ('spi_50_wants', 'pack_50_30_20', 'Keinginan & Gaya Hidup', 'coffee', '#D97706', 30, 'WANTS', 2),
  ('spi_50_savings', 'pack_50_30_20', 'Tabungan & Masa Depan', 'piggy', '#10B981', 20, 'SAVINGS', 3),
  ('spi_ojk_savings', 'pack_40_30_20_10', 'Tabungan & Investasi', 'piggy', '#10B981', 20, 'SAVINGS', 1),
  ('spi_ojk_social', 'pack_40_30_20_10', 'Dana Sosial & Keluarga', 'heart', '#7C3AED', 10, 'SOCIAL', 2),
  ('spi_ojk_debt', 'pack_40_30_20_10', 'Cicilan & Kewajiban', 'card', '#E11D48', 30, 'NEEDS', 3),
  ('spi_ojk_daily', 'pack_40_30_20_10', 'Kebutuhan Harian', 'bag', '#2563EB', 40, 'NEEDS', 4);

-- Seed Default Free Tags
INSERT OR IGNORE INTO tags (id, name, color_hex) VALUES
  ('tag_akhir_pekan', 'akhir-pekan', '#4338CA'),
  ('tag_kantor', 'kantor', '#2563EB'),
  ('tag_reimburse', 'reimburse', '#0891B2'),
  ('tag_keluarga', 'keluarga', '#7C3AED'),
  ('tag_liburan', 'liburan', '#D97706');

-- Seed Default App Settings
INSERT OR IGNORE INTO app_settings (key, value) VALUES
  ('schema_version', '1'),
  ('theme_mode', 'light'),
  ('nav_style', 'classic'),
  ('has_seen_tour', '0'),
  ('has_seen_reallocate_tip', '0'),
  ('has_completed_onboarding', '0');
