export type BucketNatureCode = 'NEEDS' | 'SAVINGS' | 'WANTS' | 'SOCIAL';

export type NavStyle = 'classic' | 'floating' | 'side';

export type ExportFormat = 'excel' | 'pdf' | 'csv';
export type ReportRangeKey = '1m' | '3m' | '6m' | 'all';

export interface BucketNature {
  code: BucketNatureCode;
  label: string;
  description: string | null;
  color_hex: string;
  sort_order: number;
}

export interface StarterPackItem {
  id: string;
  starter_pack_id: string;
  default_name: string;
  default_icon: string;
  default_color_hex: string;
  default_percent: number;
  bucket_nature_code: BucketNatureCode | null;
  sort_order: number;
}

export interface StarterPack {
  id: string;
  name: string;
  subtitle: string;
  is_custom: number;
  research_badge: string | null;
  research_summary: string | null;
  research_url: string | null;
  sort_order: number;
  is_active: number;
  items: StarterPackItem[];
}

export interface BudgetPeriod {
  id: string;
  period_key: string;
  start_date: string;
  end_date: string;
  planned_income: number;
  starter_pack_id: string | null;
  currency_code: string;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  color_hex: string;
  bucket_nature_code: BucketNatureCode | null;
  source_pack_item_id: string | null;
  sort_order: number;
  is_archived: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface CategoryBudget {
  id: string;
  period_id: string;
  category_id: string;
  allocated_amount: number;
  note: string | null;
  created_at: string;
  updated_at: string;
}

export type TransactionType = 'INCOME' | 'EXPENSE';

export interface TransactionRecord {
  id: string;
  period_id: string;
  category_id: string | null;
  type: TransactionType;
  amount: number;
  transaction_date: string;
  note: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface TagRecord {
  id: string;
  name: string;
  color_hex: string;
  created_at: string;
}

export interface TransactionTagRecord {
  transaction_id: string;
  tag_id: string;
}

export interface BudgetReallocationRecord {
  id: string;
  period_id: string;
  from_category_id: string;
  to_category_id: string;
  amount: number;
  reason: string | null;
  created_at: string;
}

export interface AppSettingRecord {
  key: string;
  value: string;
  updated_at: string;
}

export type CategoryCardStatus = 'savings_complete' | 'over' | 'warning' | 'normal';

export interface CategoryDashboardItem {
  id: string;
  name: string;
  icon: string;
  color_hex: string;
  bucket_nature_code: BucketNatureCode | null;
  bucket_nature_label: string | null;
  allocated_amount: number;
  realloc_in: number;
  realloc_out: number;
  effective_budget: number;
  total_spent: number;
  remaining_balance: number;
  percent_used: number;
  linked_tx_count: number;
  status: CategoryCardStatus;
  sort_order: number;
}

export interface PeriodDashboard {
  period: BudgetPeriod;
  total_allocated: number;
  total_effective_budget: number;
  total_spent: number;
  extra_income: number;
  total_income: number;
  /** Sisa Uang Bulan Ini = (Pemasukan Bulanan + Pemasukan Tambahan) - Total Pengeluaran */
  remaining_budget: number;
  unallocated_amount: number;
  used_percent: number;
  has_over_budget: boolean;
  categories: CategoryDashboardItem[];
}

export interface CategoryWithBudget extends Category {
  allocated_amount: number;
  bucket_nature_label: string | null;
  linked_tx_count: number;
}

export interface TransactionListItem extends TransactionRecord {
  category_name: string | null;
  category_icon: string | null;
  category_color: string | null;
  tags: string[];
}

export interface ActualCashflow {
  planned_income: number;
  extra_income: number;
  total_income: number;
  total_expense: number;
  expense_count: number;
  income_count: number;
  net_balance: number;
}

export interface NatureBreakdownItem {
  code: string;
  label: string;
  color_hex: string;
  amount: number;
  percent: number;
}

export interface MonthlyTrendItem {
  period_id: string;
  period_key: string;
  short_label: string;
  display_label: string;
  total_expense: number;
  total_income: number;
  is_active: boolean;
}

export type HealthStatusLabel = 'Sehat' | 'Cukup' | 'Perhatian' | 'Kritis';

export interface FinancialAnalysis {
  score: number;
  status: HealthStatusLabel;
  savings_amount: number;
  savings_ratio: number;
  remaining_ratio: number;
  safe_pockets_count: number;
  total_pockets_count: number;
  daily_average: number;
  days_in_month: number;
  vs_last_month_percent: number | null;
  vs_last_month_diff: number | null;
  prev_month_label: string | null;
  top_category_name: string | null;
  top_category_amount: number;
  top_category_percent: number;
  summary_text: string;
  insights: string[];
  trend_6_months: MonthlyTrendItem[];
}

export interface ReportFilterCategoryOption {
  id: string;
  name: string;
  color_hex: string;
}

export interface FilteredReportData {
  range_key: ReportRangeKey;
  range_label: string;
  period_count: number;
  included_period_ids: string[];
  selected_category_id: string | 'ALL';
  selected_category_name: string | null;
  selected_category_color: string | null;
  available_categories: ReportFilterCategoryOption[];
  cashflow: ActualCashflow;
  /** Only populated when a specific pocket is filtered */
  pocket_allocated_total: number;
  pocket_average_per_month: number;
  pocket_remaining_total: number;
  breakdown: NatureBreakdownItem[];
  analysis: FinancialAnalysis;
}

export interface FifoDeletePreview {
  targetPeriods: BudgetPeriod[];
  remainingOtherCount: number;
  activePeriod: BudgetPeriod;
}

export interface PeriodDeletionSummary {
  id: string;
  period_key: string;
  display_label: string;
  planned_income: number;
  tx_count: number;
  pocket_count: number;
  total_expense: number;
}

export interface ReportSnapshot {
  dashboard: PeriodDashboard;
  cashflow: ActualCashflow;
  breakdown: NatureBreakdownItem[];
  analysis: FinancialAnalysis;
  transactions: TransactionListItem[];
}

export interface BackupPayloadV1 {
  app: 'SakuBebas';
  schema_version: 1;
  exported_at: string;
  data: {
    app_settings: AppSettingRecord[];
    budget_periods: BudgetPeriod[];
    categories: Category[];
    category_budgets: CategoryBudget[];
    transactions: TransactionRecord[];
    tags: TagRecord[];
    transaction_tags: TransactionTagRecord[];
    budget_reallocations: BudgetReallocationRecord[];
  };
}

export interface OnboardingDraftItem {
  source_pack_item_id: string | null;
  name: string;
  icon: string;
  color_hex: string;
  bucket_nature_code: BucketNatureCode | null;
  allocated_amount: number;
  sort_order: number;
}
