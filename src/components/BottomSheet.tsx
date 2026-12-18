import { X } from 'lucide-react';
import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

import { pushBackHandler } from '../utils/backHandlerRegistry';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  headerIcon?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  open,
  onClose,
  title,
  subtitle,
  headerIcon,
  footer,
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    const unregisterBack = pushBackHandler(onClose);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
      unregisterBack();
    };
  }, [open, onClose]);

  if (!open) return null;

  const sheet = (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Modal'}
    >
      <div className="fixed inset-0 bg-black/48 backdrop-blur-[2px] animate-backdrop-in" onClick={onClose} />
      <div
        className="animate-sheet-spring relative z-10 w-full max-w-[440px] max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl sm:rounded-[24px]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          color: 'var(--ink-primary)',
          borderTopLeftRadius: 'var(--radius-sheet)',
          borderTopRightRadius: 'var(--radius-sheet)',
          border: '1px solid var(--border-subtle)',
          paddingBottom: footer ? '0px' : 'calc(16px + var(--safe-bottom))',
        }}
      >
        <div className="flex justify-center pt-2.5 pb-1 shrink-0">
          <div className="w-10 h-1 rounded-full" style={{ backgroundColor: 'var(--border-subtle)' }} />
        </div>

        {(title || headerIcon) && (
          <div className="flex items-center justify-between gap-3 px-5 pt-2 pb-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              {headerIcon}
              <div className="min-w-0">
                {title && (
                  <h2
                    className="text-[16px] font-extrabold tracking-tight truncate"
                    style={{ color: 'var(--ink-primary)' }}
                  >
                    {title}
                  </h2>
                )}
                {subtitle && (
                  <p className="text-[11px] font-medium truncate mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              aria-label="Tutup"
              onClick={onClose}
              className="w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer transition-opacity hover:opacity-75"
              style={{ color: 'var(--ink-secondary)' }}
            >
              <X size={18} />
            </button>
          </div>
        )}

        <div className="overflow-y-auto px-5 pt-1 pb-3 flex-1">{children}</div>

        {footer && (
          <div
            className="px-5 pt-2.5 shrink-0"
            style={{
              backgroundColor: 'var(--bg-surface)',
              paddingBottom: 'calc(14px + var(--safe-bottom))',
            }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  return createPortal(sheet, document.body);
};
