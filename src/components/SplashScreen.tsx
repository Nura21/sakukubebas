import React, { useEffect } from 'react';

import { SakuBebasLogo } from './SakuBebasLogo';

interface SplashScreenProps {
  onComplete: () => void;
}

const COINS = [
  { delay: '0ms', bg: 'linear-gradient(145deg, #FBBF24 0%, #D97706 100%)', ring: 'rgba(251, 191, 36, 0.45)' },
  { delay: '160ms', bg: 'linear-gradient(145deg, #34D399 0%, #059669 100%)', ring: 'rgba(52, 211, 153, 0.45)' },
  { delay: '320ms', bg: 'linear-gradient(145deg, #FBBF24 0%, #D97706 100%)', ring: 'rgba(251, 191, 36, 0.45)' },
];

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onComplete();
    }, 1150);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <div
      className="min-h-[100dvh] relative overflow-hidden flex flex-col items-center justify-center px-6"
      style={{
        background: 'linear-gradient(160deg, #05241A 0%, #0B3F2E 52%, #125B42 100%)',
        color: '#FFFFFF',
      }}
    >
      {/* Subtle decorative money/coin Rp background motifs (SS 00) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 360 800"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.08]"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.5"
      >
        <rect x="-12" y="42" width="96" height="58" rx="12" transform="rotate(-10 36 71)" />
        <circle cx="36" cy="71" r="14" />
        <circle cx="308" cy="110" r="24" />
        <text x="308" y="115" textAnchor="middle" fill="#FFFFFF" stroke="none" fontSize="13" fontWeight="700">
          Rp
        </text>
        <circle cx="46" cy="640" r="26" />
        <text x="46" y="645" textAnchor="middle" fill="#FFFFFF" stroke="none" fontSize="14" fontWeight="700">
          Rp
        </text>
        <rect x="272" y="680" width="96" height="58" rx="12" transform="rotate(12 320 709)" />
        <circle cx="320" cy="709" r="14" />
      </svg>

      <div className="relative z-10 flex flex-col items-center text-center">
        {/* Frosted glass frame rounded-[30px] + official white 96x96 logo tile */}
        <div
          className="animate-scale-pop p-3.5 rounded-[30px] border backdrop-blur-md shadow-2xl"
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.1)',
            borderColor: 'rgba(255, 255, 255, 0.18)',
          }}
        >
          <div
            className="w-[96px] h-[96px] rounded-[24px] bg-white flex flex-col items-center justify-center shadow-md"
            style={{ color: '#062C20' }}
          >
            <SakuBebasLogo size={50} variant="emerald" />
            <span className="mt-1 text-[11px] font-extrabold tracking-tight" style={{ color: '#062C20' }}>
              Saku Bebas
            </span>
          </div>
        </div>

        {/* Tagline only (no "Menyiapkan kantong..." text per v3.1 Parity Spec) */}
        <p className="mt-5 text-[13px] font-semibold tracking-tight" style={{ color: 'rgba(236, 253, 245, 0.88)' }}>
          Atur uang, tanpa kaku
        </p>

        {/* 3 Bouncing Rp Coins (delay 0 / 160 / 320ms, 900ms bounce) */}
        <div className="mt-5 flex items-center gap-2.5" aria-hidden="true">
          {COINS.map((coin, i) => (
            <span
              key={i}
              className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[10px] font-extrabold text-white shadow-md animate-coin-bounce"
              style={{
                background: coin.bg,
                boxShadow: `0 0 0 2px ${coin.ring}`,
                animationDelay: coin.delay,
              }}
            >
              Rp
            </span>
          ))}
        </div>

        {/* Gradient Progress Bar (1100ms 0 -> 100%) */}
        <div
          className="mt-5 w-36 h-[4.5px] rounded-full overflow-hidden"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.16)' }}
        >
          <div
            className="h-full rounded-full animate-splash-progress"
            style={{ background: 'linear-gradient(90deg, #34D399 0%, #FBBF24 100%)' }}
          />
        </div>
      </div>
    </div>
  );
};
