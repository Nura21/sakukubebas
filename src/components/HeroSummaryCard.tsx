import React from 'react';

import type { PeriodDashboard } from '../types/budget';
import { formatRupiah } from '../utils/format';

interface HeroSummaryCardProps {
  dashboard: PeriodDashboard;
}

function getWalletMood(dashboard: PeriodDashboard): { emoji: string; label: string } {
  if (dashboard.categories.length === 0) {
    return { emoji: '🐣', label: 'Yuk isi kantong pertamamu!' };
  }
  if (dashboard.remaining_budget < 0 || dashboard.has_over_budget) {
    return { emoji: '🫠', label: 'Ada yg meleset dikit, geser yuk!' };
  }
  if (dashboard.used_percent >= 80) {
    return { emoji: '🫣', label: 'Mulai tipis nih, pelan-pelan ya' };
  }
  if (dashboard.used_percent >= 50) {
    return { emoji: '✨', label: 'Masih aman terkendali!' };
  }
  return { emoji: '😎', label: 'Dompet masih santuy banget!' };
}

export const HeroSummaryCard: React.FC<HeroSummaryCardProps> = ({ dashboard }) => {
  const barPercent = Math.min(100, Math.max(0, dashboard.used_percent));
  const mood = getWalletMood(dashboard);

  return (
    <section
      className="rounded-2xl p-4 shadow-md border relative overflow-hidden"
      style={{
        backgroundColor: 'var(--hero-bg)',
        color: 'var(--hero-ink)',
        borderColor: 'rgba(255,255,255,0.08)',
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium" style={{ color: 'var(--hero-ink-muted)' }}>
          Sisa Anggaran Bulan Ini
        </span>
        <span
          className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
          style={{ backgroundColor: 'rgba(129, 140, 248, 0.22)', color: '#C7D2FE' }}
        >
          {dashboard.used_percent}% terpakai
        </span>
      </div>

      <div className="mt-1.5 flex items-baseline justify-between gap-2">
        <div className="currency-num font-extrabold tracking-tight" style={{ fontSize: 'var(--text-hero)' }}>
          {formatRupiah(dashboard.remaining_budget)}
        </div>
        <span className="text-lg leading-none select-none animate-sb-float" aria-hidden="true">
          {mood.emoji}
        </span>
      </div>

      {/* Playful mood caption */}
      <div className="mt-1 text-[11px] font-semibold" style={{ color: '#A5B4FC' }}>
        {mood.label}
      </div>

      <div
        className="mt-3 h-2 w-full rounded-full overflow-hidden"
        style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}
      >
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${barPercent}%`,
            background:
              dashboard.remaining_budget < 0
                ? 'linear-gradient(90deg, #F59E0B, #E11D48)'
                : 'linear-gradient(90deg, #6366F1, #38BDF8)',
          }}
        />
      </div>

      <div className="mt-2.5 flex items-center justify-between text-[11px] font-semibold">
        <span className="currency-num" style={{ color: 'var(--hero-ink-muted)' }}>
          Terpakai {formatRupiah(dashboard.total_spent)}
        </span>
        <span className="currency-num" style={{ color: 'var(--hero-ink-muted)' }}>
          Jatah {formatRupiah(dashboard.total_effective_budget)}
        </span>
      </div>

      <div
        className="mt-3 pt-2.5 border-t flex items-center justify-between text-xs"
        style={{ borderColor: 'rgba(255,255,255,0.1)' }}
      >
        <span style={{ color: 'var(--hero-ink-muted)' }}>Belum dialokasikan</span>
        <span className="currency-num font-bold">{formatRupiah(dashboard.unallocated_amount)}</span>
      </div>
    </section>
  );
};
