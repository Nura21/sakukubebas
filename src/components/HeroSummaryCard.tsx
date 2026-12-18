import { ArrowUpRight, ChevronDown, ChevronUp, Wallet } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import type { PeriodDashboard } from '../types/budget';
import { formatRupiah } from '../utils/format';

interface HeroSummaryCardProps {
  dashboard: PeriodDashboard;
  expanded: boolean;
  onToggleExpand: () => void;
}

function useCountUp(target: number, durationMs = 420): number {
  const [display, setDisplay] = useState(target);
  const prevRef = useRef(target);

  useEffect(() => {
    const startVal = prevRef.current;
    prevRef.current = target;
    if (startVal === target || typeof window === 'undefined' || !window.requestAnimationFrame) {
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(startVal + (target - startVal) * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return display;
}

export const HeroSummaryCard: React.FC<HeroSummaryCardProps> = ({ dashboard, expanded, onToggleExpand }) => {
  const animatedRemaining = useCountUp(dashboard.remaining_budget, 420);
  const [barReady, setBarReady] = useState(false);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setBarReady(true));
    return () => window.cancelAnimationFrame(id);
  }, [dashboard.period.id]);

  const barPercent = barReady ? Math.min(100, Math.max(0, dashboard.used_percent)) : 0;

  return (
    <section className="sb-hero-vault p-4.5">
      {/* Official Hero Banknote Watermark (svg/hero_watermark_banknote.svg — v3.1 Parity Spec) */}
      <svg
        aria-hidden="true"
        width="124"
        height="124"
        viewBox="0 0 120 120"
        className="pointer-events-none absolute right-1 -bottom-3"
        fill="none"
        stroke="#A7F3D0"
        strokeOpacity="0.09"
        strokeWidth="1.5"
      >
        <rect x="14" y="28" width="92" height="58" rx="12" transform="rotate(-12 60 57)" />
        <circle cx="60" cy="57" r="16" transform="rotate(-12 60 57)" />
        <path d="M56 51h8m-8 6h8m-4-10v20" strokeLinecap="round" />
        <circle cx="28" cy="57" r="4" transform="rotate(-12 60 57)" />
        <circle cx="92" cy="57" r="4" transform="rotate(-12 60 57)" />
      </svg>

      <div className="relative z-10">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11.5px] font-medium" style={{ color: 'var(--hero-ink-muted)' }}>
            Sisa Uang Bulan Ini
          </span>
          <span
            className="text-[10.5px] font-bold px-2.5 py-0.5 rounded-full"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.14)', color: '#D1FAE5' }}
          >
            {dashboard.used_percent}% terpakai
          </span>
        </div>

        <div
          className="currency-num mt-1.5 font-extrabold tracking-tight leading-none"
          style={{ fontSize: 'var(--text-hero)' }}
        >
          {formatRupiah(animatedRemaining)}
        </div>

        {/* Progress Bar */}
        <div
          className="mt-3.5 h-[6px] w-full rounded-full overflow-hidden"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.16)' }}
        >
          <div
            className="h-full rounded-full sb-progress-fill"
            style={{
              width: `${barPercent}%`,
              background:
                dashboard.remaining_budget < 0
                  ? 'linear-gradient(90deg, #F59E0B, #FB7185)'
                  : 'linear-gradient(90deg, #34D399, #10B981)',
            }}
          />
        </div>

        {/* Smooth GPU accordion for Expandable Details (2 Glass Cards: Terpakai & Pemasukan Bulanan) */}
        <div
          className="grid transition-[grid-template-rows,opacity,margin] duration-260 ease-out"
          style={{
            gridTemplateRows: expanded ? '1fr' : '0fr',
            opacity: expanded ? 1 : 0,
            marginTop: expanded ? '14px' : '0px',
          }}
        >
          <div className="overflow-hidden">
            {expanded && (
              <div className="grid grid-cols-2 gap-2.5">
                <div
                  className="rounded-2xl p-3 border"
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.08)',
                    borderColor: 'rgba(255, 255, 255, 0.12)',
                  }}
                >
                  <span
                    className="w-6 h-6 rounded-lg inline-flex items-center justify-center mb-2"
                    style={{ backgroundColor: 'rgba(255, 255, 255, 0.12)', color: '#6EE7B7' }}
                  >
                    <ArrowUpRight size={13} />
                  </span>
                  <div className="text-[10.5px] font-medium" style={{ color: 'var(--hero-ink-muted)' }}>
                    Terpakai
                  </div>
                  <div className="currency-num text-[13.5px] font-extrabold mt-0.5 text-white">
                    {formatRupiah(dashboard.total_spent)}
                  </div>
                </div>

                <div
                  className="rounded-2xl p-3 border"
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.08)',
                    borderColor: 'rgba(255, 255, 255, 0.12)',
                  }}
                >
                  <span
                    className="w-6 h-6 rounded-lg inline-flex items-center justify-center mb-2"
                    style={{ backgroundColor: 'rgba(255, 255, 255, 0.12)', color: '#6EE7B7' }}
                  >
                    <Wallet size={13} />
                  </span>
                  <div className="text-[10.5px] font-medium" style={{ color: 'var(--hero-ink-muted)' }}>
                    {dashboard.extra_income > 0 ? 'Total Pemasukan' : 'Pemasukan Bulanan'}
                  </div>
                  <div className="currency-num text-[13.5px] font-extrabold mt-0.5 text-white">
                    {formatRupiah(dashboard.total_income)}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Chevron Toggle */}
        <div className="mt-2.5 flex justify-center">
          <button
            type="button"
            aria-label={expanded ? 'Tutup rincian Hero' : 'Buka rincian Hero'}
            aria-expanded={expanded}
            onClick={onToggleExpand}
            className="w-10 h-5 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors hover:bg-white/15"
            style={{
              backgroundColor: 'rgba(255, 255, 255, 0.09)',
              color: 'rgba(255, 255, 255, 0.85)',
            }}
          >
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>
      </div>
    </section>
  );
};
