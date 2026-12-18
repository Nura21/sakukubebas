import React, { useEffect } from 'react';

import { SakuBebasLogo } from './SakuBebasLogo';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onComplete();
    }, 950);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <div
      className="min-h-[100dvh] flex flex-col items-center justify-center px-6"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--ink-primary)' }}
    >
      <div className="flex flex-col items-center text-center max-w-[320px] w-full">
        <div
          className="animate-scale-pop w-24 h-24 rounded-[26px] flex items-center justify-center shadow-lg border"
          style={{
            background: 'linear-gradient(135deg, #062C20 0%, #0B4331 100%)',
            borderColor: 'rgba(5, 150, 105, 0.28)',
          }}
        >
          <div className="animate-sb-float">
            <SakuBebasLogo size={54} variant="primary" />
          </div>
        </div>

        <h1 className="mt-5 text-[24px] font-extrabold tracking-tight">Saku Bebas</h1>
        <p className="mt-1 text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>
          Atur uang, tanpa kaku
        </p>

        <div
          className="mt-7 w-40 h-1.5 rounded-full overflow-hidden"
          style={{ backgroundColor: 'var(--border-subtle)' }}
        >
          <div
            className="h-full rounded-full animate-splash-progress"
            style={{ backgroundColor: 'var(--status-savings)' }}
          />
        </div>
        <p className="mt-2.5 text-[11px] font-medium" style={{ color: 'var(--ink-secondary)' }}>
          Menyiapkan kantong-kantong lokalmu...
        </p>
      </div>
    </div>
  );
};
