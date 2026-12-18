import React, { useEffect, useState } from 'react';

import logoImg from '../assets/saku_bebas_logo_rounded_512.png';

interface SplashScreenProps {
  onComplete: () => void;
  durationMs?: number;
}

/**
 * In-App Splash Screen Saku Bebas (100% Parity Canvas v3.1)
 * - Money-Vault Emerald full gradient (#05241A -> #0B3F2E -> #125B42)
 * - Official white logo 96x96px inside frosted glass frame (bg-white/10 rounded-[30px] p-2)
 * - Floating banknote & Rp coin motifs + tagline "Atur uang, tanpa kaku"
 * - 3 bouncing Rp coins + emerald-gold gradient progress bar
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete, durationMs = 1350 }) => {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => setFading(true), Math.max(0, durationMs - 260));
    const t2 = window.setTimeout(onComplete, durationMs);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [durationMs, onComplete]);

  return (
    <div
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden transition-opacity duration-300 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{
        background: 'linear-gradient(160deg, #05241A 0%, #0B3F2E 52%, #125B42 100%)',
      }}
    >
      {/* Ambient Emerald & Gold Glow */}
      <div className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-emerald-400/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-amber-300/15 blur-3xl" />

      {/* Official Floating Banknote & Rp Coin Motifs */}
      <svg
        aria-hidden="true"
        viewBox="0 0 120 120"
        className="sb-money-drift pointer-events-none absolute top-10 -left-4 w-28 h-28"
        fill="none"
        stroke="#A7F3D0"
        strokeOpacity="0.12"
        strokeWidth="1.6"
      >
        <rect x="12" y="30" width="96" height="58" rx="12" />
        <circle cx="60" cy="59" r="15" />
        <path d="M56 54h8m-8 5h8m-4-9v18" strokeLinecap="round" />
        <circle cx="27" cy="59" r="4" />
        <circle cx="93" cy="59" r="4" />
      </svg>

      <svg
        aria-hidden="true"
        viewBox="0 0 48 48"
        className="pointer-events-none absolute top-20 right-6 w-12 h-12"
        fill="none"
        stroke="#FCD34D"
        strokeOpacity="0.18"
        strokeWidth="1.8"
      >
        <circle cx="24" cy="24" r="19" />
        <circle cx="24" cy="24" r="14" strokeDasharray="3 3" />
        <text
          x="24"
          y="29"
          textAnchor="middle"
          fontSize="13"
          fontWeight="800"
          fill="#FCD34D"
          fillOpacity="0.18"
          stroke="none"
        >
          Rp
        </text>
      </svg>

      <svg
        aria-hidden="true"
        viewBox="0 0 48 48"
        className="pointer-events-none absolute bottom-28 left-7 w-12 h-12"
        fill="none"
        stroke="#FCD34D"
        strokeOpacity="0.18"
        strokeWidth="1.8"
      >
        <circle cx="24" cy="24" r="19" />
        <circle cx="24" cy="24" r="14" strokeDasharray="3 3" />
        <text
          x="24"
          y="29"
          textAnchor="middle"
          fontSize="13"
          fontWeight="800"
          fill="#FCD34D"
          fillOpacity="0.18"
          stroke="none"
        >
          Rp
        </text>
      </svg>

      <svg
        aria-hidden="true"
        viewBox="0 0 120 120"
        className="sb-money-drift pointer-events-none absolute bottom-8 -right-4 w-28 h-28"
        fill="none"
        stroke="#A7F3D0"
        strokeOpacity="0.12"
        strokeWidth="1.6"
      >
        <rect x="12" y="30" width="96" height="58" rx="12" />
        <circle cx="60" cy="59" r="15" />
        <path d="M56 54h8m-8 5h8m-4-9v18" strokeLinecap="round" />
        <circle cx="27" cy="59" r="4" />
        <circle cx="93" cy="59" r="4" />
      </svg>

      {/* Official Logo Card */}
      <div className="relative z-10 flex flex-col items-center">
        <div className="animate-scale-pop rounded-[30px] bg-white/10 p-2 shadow-2xl ring-1 ring-emerald-200/25 backdrop-blur-md">
          <img src={logoImg} alt="Saku Bebas" className="h-24 w-24 rounded-[24px] bg-white object-cover shadow-md" />
        </div>

        <p className="mt-5 text-[13px] font-medium tracking-wide text-emerald-100/90">Atur uang, tanpa kaku</p>

        {/* 3 Bouncing Rp Coins */}
        <div className="mt-6 flex items-center gap-2.5" aria-hidden="true">
          <span className="sb-coin-bounce-1 flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-[10px] font-extrabold text-amber-950 shadow-md ring-2 ring-amber-200/50">
            Rp
          </span>
          <span className="sb-coin-bounce-2 flex h-7 w-7 items-center justify-center rounded-full bg-emerald-400 text-[10px] font-extrabold text-emerald-950 shadow-md ring-2 ring-emerald-200/50">
            Rp
          </span>
          <span className="sb-coin-bounce-3 flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-[10px] font-extrabold text-amber-950 shadow-md ring-2 ring-amber-200/50">
            Rp
          </span>
        </div>

        {/* Gradient Progress Bar */}
        <div className="mt-4 h-1.5 w-36 overflow-hidden rounded-full bg-white/15">
          <div
            className="sb-splash-bar h-full rounded-full"
            style={{
              background: 'linear-gradient(90deg, #34D399 0%, #FBBF24 50%, #34D399 100%)',
            }}
          />
        </div>
      </div>
    </div>
  );
};
