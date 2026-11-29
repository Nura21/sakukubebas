import React, { useEffect } from 'react';

import { SakuBebasLogo } from './SakuBebasLogo';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onComplete();
    }, 1150);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <div
      className="min-h-[100dvh] flex flex-col items-center justify-center px-6"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--ink-primary)' }}
    >
      <div className="flex flex-col items-center text-center max-w-[320px] w-full">
        <div
          className="animate-scale-pop w-24 h-24 rounded-3xl flex items-center justify-center shadow-lg border"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="animate-sb-float">
            <SakuBebasLogo size={54} variant="primary" />
          </div>
        </div>

        <h1 className="mt-5 text-[24px] font-extrabold tracking-tight">SakuBebas</h1>
        <p className="mt-1 text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
          Atur uang, tanpa kaku
        </p>

        {/* Smooth progress bar */}
        <div
          className="mt-7 w-40 h-1.5 rounded-full overflow-hidden"
          style={{ backgroundColor: 'var(--border-subtle)' }}
        >
          <div
            className="h-full rounded-full animate-splash-progress"
            style={{ backgroundColor: 'var(--accent-primary)' }}
          />
        </div>
        <p className="mt-2.5 text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
          Lagi nyiapin kantong-kantongmu... 👛
        </p>

        {/* Subtle skeleton preview */}
        <div
          className="mt-10 w-full rounded-2xl p-4 border space-y-2.5 text-left opacity-80"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="sb-shimmer h-3 w-28 rounded-full" />
          <div className="sb-shimmer h-10 w-full rounded-xl" />
          <div className="sb-shimmer h-7 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
};
