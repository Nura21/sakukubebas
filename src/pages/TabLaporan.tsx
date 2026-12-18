import {
  Activity,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  Table2,
  Wallet,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { DonutChart, HealthScoreRing } from '../components/DonutChart';
import { MonthNavigatorHeader } from '../components/MonthNavigatorHeader';
import { budgetService } from '../services/budgetService';
import type {
  ActualCashflow,
  BudgetPeriod,
  ExportFormat,
  FinancialAnalysis,
  NatureBreakdownItem,
} from '../types/budget';
import { formatCompactRupiah, formatRupiah } from '../utils/format';

interface TabLaporanProps {
  period: BudgetPeriod;
  periods: BudgetPeriod[];
  refreshTick: number;
  onBackToSettings: () => void;
  onSwitchPeriod: (periodId: string, dir?: 'left' | 'right') => void;
  onExportReport: (format: ExportFormat) => Promise<void>;
}

const FORMAT_META: {
  id: ExportFormat;
  label: string;
  ext: string;
  color: string;
  bg: string;
}[] = [
  { id: 'excel', label: 'Excel', ext: '.xlsx', color: '#059669', bg: 'rgba(5, 150, 105, 0.14)' },
  { id: 'pdf', label: 'PDF', ext: '.pdf', color: '#E11D48', bg: 'rgba(225, 29, 72, 0.14)' },
  { id: 'csv', label: 'CSV', ext: '.csv', color: '#2563EB', bg: 'rgba(37, 99, 235, 0.14)' },
];

export const TabLaporan: React.FC<TabLaporanProps> = ({
  period,
  periods,
  refreshTick,
  onBackToSettings,
  onSwitchPeriod,
  onExportReport,
}) => {
  const [cashflow, setCashflow] = useState<ActualCashflow>({
    planned_income: period.planned_income,
    extra_income: 0,
    total_income: period.planned_income,
    total_expense: 0,
    expense_count: 0,
    income_count: 0,
    net_balance: period.planned_income,
  });
  const [breakdown, setBreakdown] = useState<NatureBreakdownItem[]>([]);
  const [analysis, setAnalysis] = useState<FinancialAnalysis | null>(null);
  const [barsReady, setBarsReady] = useState(false);

  // In-place export format selector (never causes full page flicker)
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('excel');
  const [formatMenuOpen, setFormatMenuOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const menuWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      budgetService.getActualCashflow(period.id),
      budgetService.getNatureBreakdown(period.id),
      budgetService.getFinancialAnalysis(period.id),
    ]).then(([cf, bd, an]) => {
      if (!active) return;
      setCashflow(cf);
      setBreakdown(bd);
      setAnalysis(an);
      setBarsReady(false);
      window.requestAnimationFrame(() => {
        if (active) setBarsReady(true);
      });
    });
    return () => {
      active = false;
    };
  }, [period.id, period.planned_income, refreshTick]);

  useEffect(() => {
    if (!formatMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target as Node)) {
        setFormatMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [formatMenuOpen]);

  const handleExportClick = async () => {
    if (exporting) return;
    setFormatMenuOpen(false);
    setExporting(true);
    try {
      await onExportReport(selectedFormat);
    } finally {
      setExporting(false);
    }
  };

  const activeFormatMeta = FORMAT_META.find((f) => f.id === selectedFormat) ?? FORMAT_META[0];
  const maxTrendExpense = analysis ? Math.max(1, ...analysis.trend_6_months.map((m) => m.total_expense)) : 1;

  const statusBadgeColor =
    analysis?.status === 'Sehat'
      ? { bg: 'var(--status-savings-soft)', color: 'var(--status-savings)' }
      : analysis?.status === 'Cukup'
        ? { bg: 'var(--accent-soft)', color: 'var(--accent-primary)' }
        : analysis?.status === 'Perhatian'
          ? { bg: 'var(--status-warning-soft)', color: 'var(--status-warning)' }
          : { bg: 'var(--status-over-soft)', color: 'var(--status-over)' };

  const renderFormatIcon = (id: ExportFormat, size = 14) => {
    if (id === 'excel') return <FileSpreadsheet size={size} />;
    if (id === 'pdf') return <FileText size={size} />;
    return <Table2 size={size} />;
  };

  return (
    <div className="sb-container space-y-4 pb-6 animate-fade-slide">
      {/* Back Pill */}
      <div>
        <button type="button" onClick={onBackToSettings} className="sb-pill-back">
          <ArrowLeft size={14} /> Pengaturan
        </button>
      </div>

      {/* Header + Month Switcher (SS 13) */}
      <MonthNavigatorHeader
        eyebrow="LAPORAN"
        periods={periods}
        activePeriod={period}
        onSelectPeriod={(id, dir) => onSwitchPeriod(id, dir)}
      />

      {/* ==================== SS 13: RINGKASAN KAS ==================== */}
      <section className="sb-card p-3.5 space-y-3">
        {/* Emerald Vault Banner */}
        <div
          className="rounded-2xl p-4 flex items-center gap-3 text-white"
          style={{ background: 'var(--hero-gradient)' }}
        >
          <span
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.14)' }}
          >
            <Wallet size={18} color="#6EE7B7" />
          </span>
          <div className="min-w-0">
            <div className="text-[11px] font-medium" style={{ color: 'rgba(255, 255, 255, 0.78)' }}>
              Pemasukan Bulanan
            </div>
            <div className="currency-num text-[20px] font-extrabold leading-tight mt-0.5">
              {formatRupiah(cashflow.planned_income)}
            </div>
          </div>
        </div>

        {/* 2 KPI Cards */}
        <div className="grid grid-cols-2 gap-2.5">
          <div
            className="rounded-2xl p-3 border"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
          >
            <span
              className="w-7 h-7 rounded-lg inline-flex items-center justify-center mb-2"
              style={{ backgroundColor: 'var(--status-over-soft)', color: 'var(--status-over)' }}
            >
              <ArrowUpRight size={14} />
            </span>
            <div className="text-[10.5px] font-semibold" style={{ color: 'var(--ink-secondary)' }}>
              Total Pengeluaran
            </div>
            <div className="currency-num text-[14px] font-extrabold mt-0.5">{formatRupiah(cashflow.total_expense)}</div>
            <div className="text-[10px] font-medium mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
              {cashflow.expense_count} transaksi
            </div>
          </div>

          <div
            className="rounded-2xl p-3 border"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
          >
            <span
              className="w-7 h-7 rounded-lg inline-flex items-center justify-center mb-2"
              style={{ backgroundColor: 'var(--status-savings-soft)', color: 'var(--status-savings)' }}
            >
              <ArrowDownLeft size={14} />
            </span>
            <div className="text-[10.5px] font-semibold" style={{ color: 'var(--ink-secondary)' }}>
              Total Pemasukan Tambahan
            </div>
            <div className="currency-num text-[14px] font-extrabold mt-0.5">{formatRupiah(cashflow.extra_income)}</div>
            <div className="text-[10px] font-medium mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
              {cashflow.income_count} transaksi
            </div>
          </div>
        </div>

        {/* Total Tersisa Row (ZERO Kantong Kosong row!) */}
        <div
          className="pt-2.5 px-1 border-t flex items-center justify-between"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <span className="text-xs font-bold" style={{ color: 'var(--ink-secondary)' }}>
            Total Tersisa
          </span>
          <span
            className="currency-num text-[15px] font-extrabold"
            style={{ color: cashflow.net_balance >= 0 ? 'var(--status-savings)' : 'var(--status-over)' }}
          >
            {formatRupiah(cashflow.net_balance)}
          </span>
        </div>
      </section>

      {/* ==================== SS 13 & 14: PETA PENGGUNAAN UANG ==================== */}
      <section className="sb-card p-4 space-y-4">
        <h2 className="text-[11px] font-extrabold tracking-wider uppercase" style={{ color: 'var(--ink-secondary)' }}>
          PETA PENGGUNAAN UANG
        </h2>

        {breakdown.length === 0 ? (
          <p className="text-xs text-center py-6" style={{ color: 'var(--ink-secondary)' }}>
            Belum ada pengeluaran tercatat di bulan ini untuk ditampilkan di Peta Penggunaan Uang.
          </p>
        ) : (
          <>
            <div className="flex justify-center py-1">
              <DonutChart items={breakdown} totalAmount={cashflow.total_expense} size={172} />
            </div>

            <div className="space-y-2.5 pt-1">
              {breakdown.map((item) => (
                <div key={item.code} className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color_hex }} />
                    <span className="font-semibold truncate" style={{ color: 'var(--ink-primary)' }}>
                      {item.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="currency-num font-bold" style={{ color: 'var(--ink-primary)' }}>
                      {formatRupiah(item.amount)}
                    </span>
                    <span
                      className="currency-num text-[11px] font-bold w-8 text-right"
                      style={{ color: 'var(--ink-secondary)' }}
                    >
                      {item.percent}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* ==================== SS 14 & 16: ANALISIS KEUANGAN + TREN 6 BULAN ==================== */}
      {analysis && (
        <section className="sb-card p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Activity size={15} style={{ color: 'var(--status-savings)' }} />
              <h2
                className="text-[11px] font-extrabold tracking-wider uppercase"
                style={{ color: 'var(--ink-secondary)' }}
              >
                ANALISIS KEUANGAN
              </h2>
            </div>
            <span
              className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: statusBadgeColor.bg, color: statusBadgeColor.color }}
            >
              {analysis.status}
            </span>
          </div>

          {/* Health Score Ring + Explanation */}
          <div className="flex items-center gap-3.5">
            <HealthScoreRing score={analysis.score} size={58} />
            <div className="min-w-0 flex-1">
              <div className="text-[13.5px] font-extrabold" style={{ color: 'var(--ink-primary)' }}>
                Skor Kesehatan Keuangan
              </div>
              <p className="text-[11px] leading-relaxed mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                {analysis.summary_text}
              </p>
            </div>
          </div>

          {/* 3 Mini Metric Cards */}
          <div className="grid grid-cols-3 gap-2">
            <div
              className="rounded-2xl p-2.5 border text-center"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="text-[10px] font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                Tabungan
              </div>
              <div className="currency-num text-[14px] font-extrabold mt-0.5" style={{ color: 'var(--ink-primary)' }}>
                {analysis.savings_ratio}%
              </div>
              <div className="currency-num text-[10px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
                {formatCompactRupiah(analysis.savings_amount, { withPrefix: true })}
              </div>
            </div>

            <div
              className="rounded-2xl p-2.5 border text-center"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="text-[10px] font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                Rata-rata/Hr
              </div>
              <div className="currency-num text-[13.5px] font-extrabold mt-0.5" style={{ color: 'var(--ink-primary)' }}>
                {formatCompactRupiah(analysis.daily_average, { withPrefix: true })}
              </div>
              <div className="text-[10px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
                Estimasi {analysis.days_in_month} hr
              </div>
            </div>

            <div
              className="rounded-2xl p-2.5 border text-center"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="text-[10px] font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                vs Bln Lalu
              </div>
              <div
                className="currency-num text-[14px] font-extrabold mt-0.5"
                style={{
                  color:
                    analysis.vs_last_month_percent === null
                      ? 'var(--ink-secondary)'
                      : analysis.vs_last_month_percent <= 0
                        ? 'var(--status-savings)'
                        : 'var(--status-over)',
                }}
              >
                {analysis.vs_last_month_percent !== null
                  ? `${analysis.vs_last_month_percent > 0 ? '+' : ''}${analysis.vs_last_month_percent}%`
                  : '—'}
              </div>
              <div className="text-[10px] font-medium truncate" style={{ color: 'var(--ink-secondary)' }}>
                {analysis.vs_last_month_percent === null
                  ? 'Bulan awal'
                  : analysis.vs_last_month_percent <= 0
                    ? 'Lebih hemat'
                    : 'Lebih tinggi'}
              </div>
            </div>
          </div>

          {/* 6-Month Interactive Expense Trend Bar Chart */}
          <div className="pt-1 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-extrabold" style={{ color: 'var(--ink-primary)' }}>
                Tren Pengeluaran ({analysis.trend_6_months.length} Bulan)
              </span>
              <span className="text-[10px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
                Ketuk bulan
              </span>
            </div>

            <div className="grid grid-cols-6 gap-2 items-end h-[116px] pt-5">
              {analysis.trend_6_months.map((item) => {
                const heightPct = Math.max(10, Math.round((item.total_expense / maxTrendExpense) * 100));
                return (
                  <button
                    key={item.period_id}
                    type="button"
                    onClick={() => {
                      if (!item.is_active) onSwitchPeriod(item.period_id);
                    }}
                    className="flex flex-col items-center justify-end h-full gap-1.5 cursor-pointer group"
                    aria-label={`Lihat laporan ${item.display_label}`}
                  >
                    <span
                      className="currency-num text-[9.5px] font-bold"
                      style={{ color: item.is_active ? 'var(--emerald-vault)' : 'var(--ink-secondary)' }}
                    >
                      {formatCompactRupiah(item.total_expense)}
                    </span>
                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        className="w-full max-w-[28px] rounded-t-lg transition-all duration-600"
                        style={{
                          height: barsReady ? `${heightPct}%` : '4%',
                          backgroundColor: item.is_active ? 'var(--emerald-mid)' : 'var(--bg-surface-muted)',
                          border: item.is_active ? '1px solid var(--status-savings)' : '1px solid var(--border-subtle)',
                        }}
                      />
                    </div>
                    <span
                      className="text-[10px] font-bold"
                      style={{ color: item.is_active ? 'var(--ink-primary)' : 'var(--ink-secondary)' }}
                    >
                      {item.short_label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Automatic Insights */}
          {analysis.insights.length > 0 && (
            <ul className="space-y-1.5 pt-2 border-t text-[11.5px]" style={{ borderColor: 'var(--border-subtle)' }}>
              {analysis.insights.map((line, i) => (
                <li key={i} className="flex items-start gap-2" style={{ color: 'var(--ink-secondary)' }}>
                  <span
                    className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                    style={{ backgroundColor: i === 0 ? 'var(--accent-primary)' : 'var(--status-savings)' }}
                  />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* ==================== SS 16: SPLIT EKSPOR LAPORAN 3 FORMAT ==================== */}
      <div ref={menuWrapRef} className="relative pt-1">
        {formatMenuOpen && (
          <div
            role="menu"
            className="absolute right-0 bottom-full mb-2 w-48 rounded-2xl border shadow-xl p-1.5 z-30 animate-fade-slide"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {FORMAT_META.map((opt) => {
              const active = opt.id === selectedFormat;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setSelectedFormat(opt.id);
                    setFormatMenuOpen(false);
                  }}
                  className="w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--bg-surface-muted)' : 'transparent',
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-7 h-7 rounded-lg inline-flex items-center justify-center"
                      style={{ backgroundColor: opt.bg, color: opt.color }}
                    >
                      {renderFormatIcon(opt.id, 14)}
                    </span>
                    <div>
                      <div className="text-xs font-bold" style={{ color: 'var(--ink-primary)' }}>
                        {opt.label}
                      </div>
                      <div className="text-[10px]" style={{ color: 'var(--ink-secondary)' }}>
                        {opt.ext}
                      </div>
                    </div>
                  </div>
                  {active && <Check size={14} style={{ color: 'var(--status-savings)' }} />}
                </button>
              );
            })}
          </div>
        )}

        <div className="sb-card flex items-stretch overflow-hidden" style={{ borderRadius: '18px' }}>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportClick}
            className="flex-1 py-3.5 px-4 inline-flex items-center justify-center gap-2 text-[13px] font-extrabold cursor-pointer transition-opacity hover:opacity-85 disabled:opacity-50"
            style={{ color: 'var(--ink-primary)' }}
          >
            <Download size={16} />
            <span>{exporting ? 'Menyiapkan...' : 'Ekspor Laporan'}</span>
          </button>

          <button
            type="button"
            aria-label="Pilih Format Ekspor"
            aria-expanded={formatMenuOpen}
            onClick={() => setFormatMenuOpen((v) => !v)}
            className="px-3.5 border-l inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer transition-colors"
            style={{
              borderColor: 'var(--border-subtle)',
              color: activeFormatMeta.color,
              backgroundColor: 'var(--bg-canvas)',
            }}
          >
            {renderFormatIcon(activeFormatMeta.id, 14)}
            <span>{activeFormatMeta.label}</span>
            <ChevronDown size={13} />
          </button>
        </div>
      </div>
    </div>
  );
};
