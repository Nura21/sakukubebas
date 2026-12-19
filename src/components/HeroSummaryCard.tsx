import { ArrowUpRight, ChevronDown, ChevronUp, Eye, EyeOff, Wallet } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import type { PeriodDashboard } from '../types/budget';
import { formatRupiah } from '../utils/format';

const MASKED_BALANCE = 'Rp ••••••';

interface HeroSummaryCardProps {
  dashboard: PeriodDashboard;
  expanded: boolean;
  hideBalances?: boolean;
  onToggleExpand: () => void;
  onToggleHideBalances?: () => void;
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

export const HeroSummaryCard: React.FC<HeroSummaryCardProps> = ({
  dashboard,
  expanded,
  hideBalances = false,
  onToggleExpand,
  onToggleHideBalances,
}) => {
  const animatedRemaining = useCountUp(dashboard.remaining_budget, 420);
  const [barReady, setBarReady] = useState(false);
  const [showPercentTip, setShowPercentTip] = useState(false);
  const tipTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => setBarReady(true));
    return () => window.cancelAnimationFrame(id);
  }, [dashboard.period.id]);

  useEffect(() => {
    return () => {
      if (tipTimerRef.current !== null) window.clearTimeout(tipTimerRef.current);
    };
  }, []);

  const handleTogglePercentTip = () => {
    if (tipTimerRef.current !== null) {
      window.clearTimeout(tipTimerRef.current);
      tipTimerRef.current = null;
    }
    setShowPercentTip((prev) => {
      const next = !prev;
      if (next) {
        tipTimerRef.current = window.setTimeout(() => {
          setShowPercentTip(false);
          tipTimerRef.current = null;
        }, 2600);
      }
      return next;
    });
  };

  const barPercent = barReady ? Math.min(100, Math.max(0, dashboard.used_percent)) : 0;
  const tipAnchorPercent = Math.min(86, Math.max(14, dashboard.used_percent));

  return (
    <section className="sb-hero-vault p-4.5">
      {/* Subtle metallic vault light sheen sweeping gently across card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-1/2 sb-hero-sheen"
        style={{
          background:
            'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(167,243,208,0.09) 50%, rgba(255,255,255,0) 100%)',
        }}
      />

      {/* Floating miniature coins rising subtly around the banknote */}
      <svg
        aria-hidden="true"
        width="138"
        height="132"
        viewBox="0 0 138 132"
        className="pointer-events-none absolute right-0 -bottom-2"
        fill="none"
      >
        {/* Coin 1 (top-left of banknote) */}
        <g className="sb-hero-coin-1">
          <circle cx="38" cy="40" r="8" stroke="#A7F3D0" strokeWidth="1.4" fill="rgba(167, 243, 208, 0.08)" />
          <path d="M38 35.5v9M36 37.8h4M36 42.2h4" stroke="#A7F3D0" strokeWidth="1.2" strokeLinecap="round" />
        </g>

        {/* Coin 2 (upper-right) */}
        <g className="sb-hero-coin-2">
          <circle cx="106" cy="34" r="6.5" stroke="#6EE7B7" strokeWidth="1.3" fill="rgba(110, 231, 183, 0.08)" />
          <circle cx="106" cy="34" r="2.2" fill="#6EE7B7" fillOpacity="0.45" />
        </g>

        {/* Coin 3 (mid-left glint) */}
        <g className="sb-hero-coin-3">
          <circle cx="72" cy="24" r="5" stroke="#D1FAE5" strokeWidth="1.2" fill="rgba(209, 250, 229, 0.08)" />
          <path d="M72 21.5v5M69.5 24h5" stroke="#D1FAE5" strokeWidth="1.1" strokeLinecap="round" />
        </g>

        {/* Living Official Hero Banknote Watermark (gentle floating tilt) */}
        <g transform="translate(14, 14)">
          <g
            className="sb-hero-banknote-float"
            style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
            stroke="#A7F3D0"
            strokeOpacity="0.14"
            strokeWidth="1.6"
          >
            <rect x="14" y="28" width="92" height="58" rx="12" transform="rotate(-12 60 57)" />
            <circle cx="60" cy="57" r="16" transform="rotate(-12 60 57)" />
            <path d="M56 51h8m-8 6h8m-4-10v20" strokeLinecap="round" />
            <circle cx="28" cy="57" r="4" transform="rotate(-12 60 57)" />
            <circle cx="92" cy="57" r="4" transform="rotate(-12 60 57)" />
          </g>
        </g>
      </svg>

      <div className="relative z-10">
        <div className="text-[11.5px] font-medium" style={{ color: 'var(--hero-ink-muted)' }}>
          Sisa Uang Bulan Ini
        </div>

        {/* Main Hero Balance + clean inline Eye toggle right beside the money */}
        <div className="mt-1.5 flex items-center gap-2.5 min-w-0">
          <div
            className="currency-num font-extrabold tracking-tight leading-none truncate"
            style={{ fontSize: 'var(--text-hero)' }}
          >
            {hideBalances ? MASKED_BALANCE : formatRupiah(animatedRemaining)}
          </div>
          {onToggleHideBalances && (
            <button
              type="button"
              aria-label={hideBalances ? 'Tampilkan saldo' : 'Sembunyikan saldo'}
              title={hideBalances ? 'Tampilkan saldo' : 'Sembunyikan saldo'}
              onClick={onToggleHideBalances}
              className="w-10 h-10 -my-1.5 -ml-1 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer transition-opacity opacity-90 hover:opacity-100 active:scale-90"
              style={{ color: '#D1FAE5' }}
            >
              {hideBalances ? <EyeOff size={20} strokeWidth={2.1} /> : <Eye size={20} strokeWidth={2.1} />}
            </button>
          )}
        </div>

        {/* Interactive Progress Bar: tap the bar to pop the "% terpakai" tooltip right on the line */}
        <div className="relative mt-2.5">
          {showPercentTip && (
            <div
              role="status"
              className="pointer-events-none absolute -top-7 -translate-x-1/2 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold whitespace-nowrap shadow-md animate-fade-slide"
              style={{
                left: `${tipAnchorPercent}%`,
                backgroundColor: 'rgba(6, 44, 32, 0.92)',
                border: '1px solid rgba(167, 243, 208, 0.35)',
                color: '#D1FAE5',
              }}
            >
              {dashboard.used_percent}% terpakai
            </div>
          )}

          <button
            type="button"
            aria-label={`Pemakaian anggaran ${dashboard.used_percent}% terpakai. Ketuk untuk lihat detail`}
            onClick={handleTogglePercentTip}
            className="w-full py-2 -my-1 block cursor-pointer text-left"
          >
            <div
              className="h-[6px] w-full rounded-full overflow-hidden"
              style={{ backgroundColor: 'rgba(255, 255, 255, 0.16)' }}
            >
              <div
                className="h-full rounded-full sb-progress-fill relative overflow-hidden"
                style={{
                  width: `${barPercent}%`,
                  background:
                    dashboard.remaining_budget < 0
                      ? 'linear-gradient(90deg, #F59E0B, #FB7185)'
                      : 'linear-gradient(90deg, #34D399, #10B981)',
                }}
              >
                {barPercent > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-1/2 sb-hero-bar-glide"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.42) 50%, rgba(255,255,255,0) 100%)',
                    }}
                  />
                )}
              </div>
            </div>
          </button>
        </div>

        {/* Smooth GPU accordion for Expandable Details (2 Glass Cards: Terpakai & Pemasukan Bulanan) */}
        <div
          className="grid transition-[grid-template-rows,opacity,margin] duration-260 ease-out"
          style={{
            gridTemplateRows: expanded ? '1fr' : '0fr',
            opacity: expanded ? 1 : 0,
            marginTop: expanded ? '12px' : '0px',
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
        <div className="mt-2 flex justify-center">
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
