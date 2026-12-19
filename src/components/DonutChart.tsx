import React, { useEffect, useState } from 'react';

import type { NatureBreakdownItem } from '../types/budget';
import { formatRupiah } from '../utils/format';

interface DonutChartProps {
  items: NatureBreakdownItem[];
  totalAmount?: number;
  size?: number;
  hideBalances?: boolean;
}

export const DonutChart: React.FC<DonutChartProps> = ({ items, totalAmount, size = 164, hideBalances = false }) => {
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const computedTotal = totalAmount ?? items.reduce((sum, item) => sum + item.amount, 0);
  const segments = items.reduce<{ code: string; color: string; dashLength: number; offset: number; nextCum: number }[]>(
    (acc, item) => {
      const prevCum = acc.length > 0 ? acc[acc.length - 1].nextCum : 0;
      const fraction = computedTotal > 0 ? item.amount / computedTotal : 0;
      acc.push({
        code: item.code,
        color: item.color_hex,
        dashLength: fraction * circumference,
        offset: -prevCum * circumference,
        nextCum: prevCum + fraction,
      });
      return acc;
    },
    [],
  );

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--bg-surface-muted)"
          strokeWidth={strokeWidth}
        />
        {segments.map((seg) => (
          <circle
            key={seg.code}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={seg.color}
            strokeWidth={strokeWidth}
            strokeDasharray={`${seg.dashLength} ${circumference}`}
            strokeDashoffset={seg.offset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ))}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-5">
        <span className="text-[10px] font-semibold" style={{ color: 'var(--ink-secondary)' }}>
          Total Pengeluaran
        </span>
        <span className="currency-num text-[13px] font-extrabold mt-0.5" style={{ color: 'var(--ink-primary)' }}>
          {hideBalances ? 'Rp ••••••' : formatRupiah(computedTotal)}
        </span>
      </div>
    </div>
  );
};

interface HealthScoreRingProps {
  score: number;
  size?: number;
}

export const HealthScoreRing: React.FC<HealthScoreRingProps> = ({ score, size = 56 }) => {
  const canAnimate = typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function';
  const [displayScore, setDisplayScore] = useState(canAnimate ? 0 : score);
  const strokeWidth = 5.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    if (!canAnimate) return;
    let rafId = 0;
    const start = performance.now();
    const duration = 420;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayScore(Math.round(score * eased));
      if (p < 1) rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [score, canAnimate]);

  const color = score >= 75 ? '#059669' : score >= 55 ? '#D97706' : '#E11D48';
  const dashOffset = circumference * (1 - Math.min(100, Math.max(0, displayScore)) / 100);

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--bg-surface-muted)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="currency-num absolute text-[15px] font-extrabold" style={{ color }}>
        {displayScore}
      </span>
    </div>
  );
};
