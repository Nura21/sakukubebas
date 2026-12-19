import { Activity, ArrowDownLeft, ArrowLeft, ArrowUpRight, Check, ChevronDown, Wallet } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { DonutChart, HealthScoreRing } from '../components/DonutChart';
import { MonthNavigatorHeader } from '../components/MonthNavigatorHeader';
import { useMonthSwipe } from '../hooks/useMonthSwipe';
import { budgetService } from '../services/budgetService';
import type { BudgetPeriod, FilteredReportData, ReportRangeKey } from '../types/budget';
import { formatCompactRupiah, formatRupiah } from '../utils/format';

interface TabLaporanProps {
  period: BudgetPeriod;
  periods: BudgetPeriod[];
  refreshTick: number;
  onBackToSettings: () => void;
  onSwitchPeriod: (periodId: string, dir?: 'left' | 'right') => void;
}

const RANGE_OPTIONS: { id: ReportRangeKey; label: string }[] = [
  { id: '1m', label: 'Bulan Ini' },
  { id: '3m', label: '3 Bulan' },
  { id: '6m', label: '6 Bulan' },
  { id: 'all', label: 'Semua' },
];

export const TabLaporan: React.FC<TabLaporanProps> = ({
  period,
  periods,
  refreshTick,
  onBackToSettings,
  onSwitchPeriod,
}) => {
  const { swipeHandlers } = useMonthSwipe({
    periods,
    activePeriodId: period.id,
    onSwitchPeriod,
  });
  const [rangeKey, setRangeKey] = useState<ReportRangeKey>('1m');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('ALL');
  const [pocketMenuOpen, setPocketMenuOpen] = useState(false);
  const [report, setReport] = useState<FilteredReportData | null>(null);
  const [barsReady, setBarsReady] = useState(false);
  const pocketWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    budgetService
      .getFilteredReport({
        anchorPeriodId: period.id,
        range: rangeKey,
        categoryId: selectedCategoryId,
      })
      .then((data) => {
        if (!active) return;
        setReport(data);
        setBarsReady(false);
        window.requestAnimationFrame(() => {
          if (active) setBarsReady(true);
        });
      });
    return () => {
      active = false;
    };
  }, [period.id, period.planned_income, rangeKey, selectedCategoryId, refreshTick]);

  useEffect(() => {
    if (!pocketMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (pocketWrapRef.current && !pocketWrapRef.current.contains(e.target as Node)) {
        setPocketMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPocketMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [pocketMenuOpen]);

  const cashflow = report?.cashflow ?? {
    planned_income: period.planned_income,
    extra_income: 0,
    total_income: period.planned_income,
    total_expense: 0,
    expense_count: 0,
    income_count: 0,
    net_balance: period.planned_income,
  };
  const breakdown = report?.breakdown ?? [];
  const analysis = report?.analysis ?? null;
  const availableCategories = report?.available_categories ?? [];
  const isPocketFiltered = report !== null && report.selected_category_id !== 'ALL';
  const isMultiMonth = (report?.period_count ?? 1) > 1;
  const isFiltered = rangeKey !== '1m' || selectedCategoryId !== 'ALL';

  const pocketOptions: { value: string; label: string; dotColor?: string }[] = [
    { value: 'ALL', label: 'Semua Kantong' },
    ...availableCategories.map((c) => ({
      value: c.id,
      label: c.name,
      dotColor: c.color_hex,
    })),
  ];
  const activePocketOption =
    pocketOptions.find((o) => o.value === (report?.selected_category_id ?? selectedCategoryId)) ?? pocketOptions[0];

  const maxTrendExpense = analysis ? Math.max(1, ...analysis.trend_6_months.map((m) => m.total_expense)) : 1;
  const donutTotal = breakdown.reduce((sum, item) => sum + item.amount, 0);

  const statusBadgeColor =
    analysis?.status === 'Sehat'
      ? { bg: 'var(--status-savings-soft)', color: 'var(--status-savings)' }
      : analysis?.status === 'Cukup'
        ? { bg: 'var(--accent-soft)', color: 'var(--accent-primary)' }
        : analysis?.status === 'Perhatian'
          ? { bg: 'var(--status-warning-soft)', color: 'var(--status-warning)' }
          : { bg: 'var(--status-over-soft)', color: 'var(--status-over)' };

  return (
    <div {...swipeHandlers} className="sb-container min-h-full space-y-4 pb-6 animate-fade-slide touch-pan-y">
      {/* Back Pill */}
      <div>
        <button type="button" onClick={onBackToSettings} className="sb-pill-back">
          <ArrowLeft size={14} /> Pengaturan
        </button>
      </div>

      {/* Header + Month Switcher */}
      <MonthNavigatorHeader
        eyebrow="LAPORAN"
        periods={periods}
        activePeriod={period}
        onSelectPeriod={(id, dir) => onSwitchPeriod(id, dir)}
      />

      {/* ==================== FILTER RINGAN: RENTANG WAKTU + KANTONG ==================== */}
      <div className="space-y-2">
        {/* 4 Segmented Range Pills */}
        <div
          role="group"
          aria-label="Filter Rentang Waktu Laporan"
          className="grid grid-cols-4 p-1 rounded-2xl border"
          style={{
            backgroundColor: 'var(--bg-surface-muted)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {RANGE_OPTIONS.map((opt) => {
            const active = rangeKey === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setRangeKey(opt.id)}
                className="py-2 px-1 rounded-xl text-[11.5px] font-bold transition-all cursor-pointer truncate"
                style={{
                  backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                  color: active ? 'var(--status-savings)' : 'var(--ink-secondary)',
                  boxShadow: active ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Custom Rounded Pocket Filter Dropdown */}
        <div ref={pocketWrapRef} className="relative">
          <button
            type="button"
            aria-label="Filter Kantong Laporan"
            aria-haspopup="listbox"
            aria-expanded={pocketMenuOpen}
            onClick={() => setPocketMenuOpen((v) => !v)}
            className="w-full text-xs font-bold pl-3.5 pr-4 py-2.5 rounded-2xl border flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: pocketMenuOpen ? 'var(--status-savings)' : 'var(--border-subtle)',
              color: 'var(--ink-primary)',
            }}
          >
            <span className="flex items-center gap-2 min-w-0">
              {activePocketOption.dotColor && (
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: activePocketOption.dotColor }}
                />
              )}
              <span className="truncate">{activePocketOption.label}</span>
            </span>
            <ChevronDown
              size={15}
              className="shrink-0 transition-transform duration-200"
              style={{
                color: 'var(--ink-secondary)',
                transform: pocketMenuOpen ? 'rotate(180deg)' : 'rotate(0deg)',
              }}
            />
          </button>

          {pocketMenuOpen && (
            <div
              role="listbox"
              aria-label="Pilihan Kantong Laporan"
              className="absolute left-0 right-0 top-full mt-1.5 z-40 rounded-2xl border p-1.5 shadow-xl max-h-60 overflow-y-auto animate-fade-slide"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {pocketOptions.map((opt) => {
                const selected = opt.value === activePocketOption.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      setSelectedCategoryId(opt.value);
                      setPocketMenuOpen(false);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-2 text-left text-xs cursor-pointer transition-colors"
                    style={{
                      backgroundColor: selected ? 'var(--status-savings-soft)' : 'transparent',
                      color: selected ? 'var(--status-savings)' : 'var(--ink-primary)',
                      fontWeight: selected ? 700 : 600,
                    }}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {opt.dotColor && (
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: opt.dotColor }} />
                      )}
                      <span className="truncate">{opt.label}</span>
                    </span>
                    {selected && <Check size={14} className="shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Active Filter Context Strip */}
        {isFiltered && report && (
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-[11px] font-semibold truncate" style={{ color: 'var(--ink-secondary)' }}>
              {report.range_label}
              {report.selected_category_name ? ` • ${report.selected_category_name}` : ''}
            </span>
            <button
              type="button"
              onClick={() => {
                setRangeKey('1m');
                setSelectedCategoryId('ALL');
              }}
              className="text-[11px] font-bold shrink-0 cursor-pointer"
              style={{ color: 'var(--accent-primary)' }}
            >
              Reset
            </button>
          </div>
        )}
      </div>

      {/* ==================== RINGKASAN KAS / KANTONG ==================== */}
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
            <div className="text-[11px] font-medium truncate" style={{ color: 'rgba(255, 255, 255, 0.78)' }}>
              {isPocketFiltered
                ? `Alokasi ${report?.selected_category_name}`
                : isMultiMonth
                  ? `Pemasukan (${report?.period_count} Bulan)`
                  : 'Pemasukan Bulanan'}
            </div>
            <div className="currency-num text-[20px] font-extrabold leading-tight mt-0.5">
              {formatRupiah(isPocketFiltered ? (report?.pocket_allocated_total ?? 0) : cashflow.planned_income)}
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
              {isPocketFiltered ? 'Terpakai' : 'Total Pengeluaran'}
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
              {isPocketFiltered ? 'Rata-rata / Bulan' : 'Total Pemasukan Tambahan'}
            </div>
            <div className="currency-num text-[14px] font-extrabold mt-0.5">
              {formatRupiah(isPocketFiltered ? (report?.pocket_average_per_month ?? 0) : cashflow.extra_income)}
            </div>
            <div className="text-[10px] font-medium mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
              {isPocketFiltered ? `Dalam ${report?.period_count ?? 1} bulan` : `${cashflow.income_count} transaksi`}
            </div>
          </div>
        </div>

        {/* Footer Balance Row */}
        <div
          className="pt-2.5 px-1 border-t flex items-center justify-between"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <span className="text-xs font-bold" style={{ color: 'var(--ink-secondary)' }}>
            {isPocketFiltered ? 'Sisa Alokasi Kantong' : 'Total Tersisa'}
          </span>
          <span
            className="currency-num text-[15px] font-extrabold"
            style={{ color: cashflow.net_balance >= 0 ? 'var(--status-savings)' : 'var(--status-over)' }}
          >
            {formatRupiah(cashflow.net_balance)}
          </span>
        </div>
      </section>

      {/* ==================== PETA PENGGUNAAN UANG ==================== */}
      <section className="sb-card p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[11px] font-extrabold tracking-wider uppercase" style={{ color: 'var(--ink-secondary)' }}>
            {isPocketFiltered ? 'PORSI PENGELUARAN KANTONG' : 'PETA PENGGUNAAN UANG'}
          </h2>
          {isMultiMonth && (
            <span className="text-[10px] font-bold" style={{ color: 'var(--ink-secondary)' }}>
              {report?.period_count} Bulan
            </span>
          )}
        </div>

        {breakdown.length === 0 ? (
          <p className="text-xs text-center py-6" style={{ color: 'var(--ink-secondary)' }}>
            Belum ada pengeluaran tercatat pada pilihan ini untuk ditampilkan.
          </p>
        ) : (
          <>
            <div className="flex justify-center py-1">
              <DonutChart items={breakdown} totalAmount={donutTotal} size={172} />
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

      {/* ==================== ANALISIS KEUANGAN + TREN ==================== */}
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
                {isPocketFiltered ? `Performa ${report?.selected_category_name}` : 'Skor Kesehatan Keuangan'}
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
                {isPocketFiltered ? 'Terpakai' : 'Tabungan'}
              </div>
              <div className="currency-num text-[14px] font-extrabold mt-0.5" style={{ color: 'var(--ink-primary)' }}>
                {isPocketFiltered
                  ? `${report && report.pocket_allocated_total > 0 ? Math.round((cashflow.total_expense / report.pocket_allocated_total) * 100) : 0}%`
                  : `${analysis.savings_ratio}%`}
              </div>
              <div className="currency-num text-[10px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
                {formatCompactRupiah(isPocketFiltered ? cashflow.total_expense : analysis.savings_amount, {
                  withPrefix: true,
                })}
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
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] font-extrabold truncate" style={{ color: 'var(--ink-primary)' }}>
                {isPocketFiltered
                  ? `Tren ${report?.selected_category_name} (${analysis.trend_6_months.length} Bln)`
                  : `Tren Pengeluaran (${analysis.trend_6_months.length} Bulan)`}
              </span>
              <span className="text-[10px] font-medium shrink-0" style={{ color: 'var(--ink-secondary)' }}>
                Ketuk bulan
              </span>
            </div>

            <div className="grid grid-cols-6 gap-2 items-end h-[116px] pt-5">
              {analysis.trend_6_months.map((item) => {
                const heightPct =
                  item.total_expense > 0 ? Math.max(10, Math.round((item.total_expense / maxTrendExpense) * 100)) : 4;
                const activeColor =
                  isPocketFiltered && report?.selected_category_color
                    ? report.selected_category_color
                    : 'var(--emerald-mid)';
                return (
                  <button
                    key={item.period_id}
                    type="button"
                    onClick={() => {
                      if (item.period_id !== period.id) onSwitchPeriod(item.period_id);
                    }}
                    className="flex flex-col items-center justify-end h-full gap-1.5 cursor-pointer group"
                    aria-label={`Lihat laporan ${item.display_label}`}
                  >
                    <span
                      className="currency-num text-[9.5px] font-bold"
                      style={{ color: item.is_active ? 'var(--status-savings)' : 'var(--ink-secondary)' }}
                    >
                      {formatCompactRupiah(item.total_expense)}
                    </span>
                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        className="w-full max-w-[28px] rounded-t-lg transition-all duration-500"
                        style={{
                          height: barsReady ? `${heightPct}%` : '4%',
                          backgroundColor: item.is_active ? activeColor : 'var(--bg-surface-muted)',
                          border: item.is_active ? `1px solid ${activeColor}` : '1px solid var(--border-subtle)',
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
    </div>
  );
};
