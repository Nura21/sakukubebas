import { ArrowRight, FileSpreadsheet } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { AppIcon } from '../components/AppIcons';
import { DonutChart } from '../components/DonutChart';
import { RiwayatPanel } from '../components/RiwayatPanel';
import { budgetService } from '../services/budgetService';
import type {
  ActualCashflow,
  BudgetPeriod,
  NatureBreakdownItem,
  ReallocationLogItem,
  TagRecord,
  TransactionListItem,
  TransactionType,
} from '../types/budget';
import { formatRupiah, getPeriodBounds } from '../utils/format';

interface TabLaporanProps {
  period: BudgetPeriod;
  refreshTick: number;
  onSoftDeleteTransaction: (tx: TransactionListItem) => Promise<void>;
  onExportExcel: () => Promise<void>;
}

export const TabLaporan: React.FC<TabLaporanProps> = ({
  period,
  refreshTick,
  onSoftDeleteTransaction,
  onExportExcel,
}) => {
  const [subTab, setSubTab] = useState<'ringkasan' | 'riwayat'>('ringkasan');
  const [subLoading, setSubLoading] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const subTabTimerRef = useRef<number | null>(null);

  const [cashflow, setCashflow] = useState<ActualCashflow>({
    planned_income: period.planned_income,
    extra_income: 0,
    total_income: period.planned_income,
    total_expense: 0,
    net_balance: period.planned_income,
  });
  const [breakdown, setBreakdown] = useState<NatureBreakdownItem[]>([]);
  const [reallocations, setReallocations] = useState<ReallocationLogItem[]>([]);
  const [allTxCount, setAllTxCount] = useState(0);
  const [transactions, setTransactions] = useState<TransactionListItem[]>([]);
  const [tags, setTags] = useState<TagRecord[]>([]);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | TransactionType>('ALL');
  const [tagFilter, setTagFilter] = useState<string | null>(null);

  const bounds = getPeriodBounds(period.period_key);

  useEffect(() => {
    return () => {
      if (subTabTimerRef.current !== null) window.clearTimeout(subTabTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      budgetService.getActualCashflow(period.id),
      budgetService.getNatureBreakdown(period.id),
      budgetService.getReallocations(period.id),
      budgetService.queryTransactions(period.id),
      budgetService.getAllTags(),
    ]).then(([cf, bd, rl, allTx, tg]) => {
      if (!active) return;
      setCashflow(cf);
      setBreakdown(bd);
      setReallocations(rl);
      setAllTxCount(allTx.length);
      setTags(tg);
    });
    return () => {
      active = false;
    };
  }, [period.id, period.planned_income, refreshTick]);

  useEffect(() => {
    let active = true;
    budgetService.queryTransactions(period.id, { search, type: typeFilter, tag: tagFilter }).then((list) => {
      if (active) setTransactions(list);
    });
    return () => {
      active = false;
    };
  }, [period.id, search, typeFilter, tagFilter, refreshTick]);

  const handleSwitchSubTab = (target: 'ringkasan' | 'riwayat') => {
    if (target === subTab) return;
    if (subTabTimerRef.current !== null) window.clearTimeout(subTabTimerRef.current);
    setSubLoading(true);
    subTabTimerRef.current = window.setTimeout(() => {
      setSubTab(target);
      setSubLoading(false);
      subTabTimerRef.current = null;
    }, 180);
  };

  const handleExportClick = async () => {
    if (exportingExcel) return;
    setExportingExcel(true);
    try {
      await onExportExcel();
    } finally {
      setExportingExcel(false);
    }
  };

  return (
    <div className="sb-container space-y-4 animate-fade-slide">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold tracking-wider uppercase" style={{ color: 'var(--ink-secondary)' }}>
            {bounds.displayLabel.toUpperCase()}
          </div>
          <h1 className="font-extrabold tracking-tight" style={{ fontSize: 'var(--text-title)' }}>
            Laporan &amp; Riwayat
          </h1>
        </div>

        <button
          type="button"
          disabled={exportingExcel}
          onClick={handleExportClick}
          aria-label="Export Laporan Bulan Ini ke Excel"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer shrink-0 sb-card-press disabled:opacity-50"
          style={{
            backgroundColor: 'var(--status-savings-soft)',
            color: 'var(--status-savings)',
            border: '1px solid rgba(16, 185, 129, 0.28)',
          }}
        >
          <FileSpreadsheet size={15} />
          <span>{exportingExcel ? 'Menyiapkan...' : 'Excel'}</span>
        </button>
      </div>

      {/* Sub-tab Segmented Bar */}
      <div className="grid grid-cols-2 p-1 rounded-2xl" style={{ backgroundColor: 'var(--bg-surface-muted)' }}>
        {(
          [
            { key: 'ringkasan', label: 'Ringkasan' },
            { key: 'riwayat', label: `Riwayat (${allTxCount})` },
          ] as const
        ).map((tab) => {
          const active = subTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleSwitchSubTab(tab.key)}
              className="py-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
              style={{
                backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                color: active ? 'var(--ink-primary)' : 'var(--ink-secondary)',
                boxShadow: active ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {subLoading ? (
        <div className="space-y-3">
          <div className="sb-shimmer h-36 w-full rounded-2xl" />
          <div className="sb-shimmer h-36 w-full rounded-2xl" />
        </div>
      ) : subTab === 'ringkasan' ? (
        <div className="space-y-3.5 animate-fade-slide">
          <section className="sb-card p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-[14px] font-extrabold leading-snug">Arus Kas Aktual</h2>
              <span
                className="text-[10px] font-bold px-2.5 py-1 rounded-full shrink-0"
                style={{
                  backgroundColor: 'var(--status-savings-soft)',
                  color: 'var(--status-savings)',
                }}
              >
                Termasuk bonus/freelance
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span style={{ color: 'var(--ink-secondary)' }}>
                  Total Masuk
                  {cashflow.extra_income > 0 && (
                    <span className="ml-1 text-[10px]">(+{formatRupiah(cashflow.extra_income)} bonus)</span>
                  )}
                </span>
                <span className="currency-num font-extrabold" style={{ color: 'var(--status-savings)' }}>
                  {formatRupiah(cashflow.total_income)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span style={{ color: 'var(--ink-secondary)' }}>Total Keluar</span>
                <span className="currency-num font-extrabold">{formatRupiah(cashflow.total_expense)}</span>
              </div>
            </div>

            <div
              className="pt-2.5 border-t flex items-center justify-between text-xs"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <span className="font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                Selisih Bersih Bulan Ini {cashflow.net_balance >= 0 ? '🥳' : '🙈'}
              </span>
              <span
                className="currency-num text-[14px] font-extrabold"
                style={{
                  color: cashflow.net_balance >= 0 ? 'var(--status-savings)' : 'var(--status-over)',
                }}
              >
                {formatRupiah(cashflow.net_balance, { showSign: true })}
              </span>
            </div>
          </section>

          <section className="sb-card p-4 space-y-3">
            <h2 className="text-[14px] font-extrabold">Proporsi per Sifat Pos</h2>
            {breakdown.length === 0 ? (
              <div className="py-5 text-center space-y-1.5">
                <div
                  className="w-10 h-10 rounded-xl mx-auto flex items-center justify-center"
                  style={{
                    backgroundColor: 'var(--bg-surface-muted)',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  <AppIcon name="pie-chart" size={20} />
                </div>
                <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
                  Belum ada pengeluaran bulan ini untuk ditampilkan di grafik donat.
                </p>
              </div>
            ) : (
              <div className="flex items-center gap-4">
                <DonutChart items={breakdown} />
                <div className="flex-1 min-w-0 space-y-2">
                  {breakdown.map((item) => (
                    <div key={item.code} className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color_hex }}
                        />
                        <span className="truncate font-medium" style={{ color: 'var(--ink-secondary)' }}>
                          {item.label}
                        </span>
                      </div>
                      <span className="currency-num font-extrabold shrink-0" style={{ color: item.color_hex }}>
                        {item.percent}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="sb-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-extrabold">Log Geser Jatah (Reallocate)</h2>
              <span className="text-[11px] font-bold" style={{ color: 'var(--ink-secondary)' }}>
                {reallocations.length} catatan
              </span>
            </div>
            {reallocations.length === 0 ? (
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                Menampilkan seluruh riwayat pindah jatah antar kategori bulan ini. Belum ada pergeseran jatah.
              </p>
            ) : (
              <div className="space-y-2">
                {reallocations.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl p-3 border text-xs space-y-1"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-bold min-w-0">
                        <span className="truncate">{log.from_category_name}</span>
                        <ArrowRight size={12} className="shrink-0" style={{ color: 'var(--accent-primary)' }} />
                        <span className="truncate">{log.to_category_name}</span>
                      </div>
                      <span className="currency-num font-extrabold shrink-0" style={{ color: 'var(--accent-primary)' }}>
                        {formatRupiah(log.amount)}
                      </span>
                    </div>
                    {log.reason && (
                      <p className="text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
                        {log.reason}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <RiwayatPanel
          transactions={transactions}
          tags={tags}
          search={search}
          typeFilter={typeFilter}
          tagFilter={tagFilter}
          onSearchChange={setSearch}
          onTypeFilterChange={setTypeFilter}
          onTagFilterChange={setTagFilter}
          onDelete={onSoftDeleteTransaction}
        />
      )}
    </div>
  );
};
