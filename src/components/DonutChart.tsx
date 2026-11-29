import React from 'react';

import type { NatureBreakdownItem } from '../types/budget';

interface DonutChartProps {
  items: NatureBreakdownItem[];
}

export const DonutChart: React.FC<DonutChartProps> = ({ items }) => {
  const size = 112;
  const strokeWidth = 18;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);
  const segments = items.reduce<{ code: string; color: string; dashLength: number; offset: number; nextCum: number }[]>(
    (acc, item) => {
      const prevCum = acc.length > 0 ? acc[acc.length - 1].nextCum : 0;
      const fraction = totalAmount > 0 ? item.amount / totalAmount : 0;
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
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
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
  );
};
