import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

import { pushBackHandler } from '../utils/backHandlerRegistry';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({ open, onClose, title, footer, children }) => {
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
      <div className="fixed inset-0 bg-black/55 backdrop-blur-[2px] transition-opacity" onClick={onClose} />
      <div
        className="animate-sheet-spring relative z-10 w-full max-w-[440px] max-h-[86dvh] flex flex-col overflow-hidden shadow-2xl sm:rounded-3xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          color: 'var(--ink-primary)',
          borderTopLeftRadius: 'var(--radius-sheet)',
          borderTopRightRadius: 'var(--radius-sheet)',
          border: '1px solid var(--border-subtle)',
          paddingBottom: footer ? '0px' : 'calc(16px + var(--safe-bottom))',
        }}
      >
        {/* Drag handle */}
        <div className="flex justify-center pt-2.5 pb-1 shrink-0">
          <div className="w-10 h-1 rounded-full" style={{ backgroundColor: 'var(--border-subtle)' }} />
        </div>

        {title && (
          <div
            className="flex items-center justify-between px-5 pt-1.5 pb-2.5 shrink-0 border-b"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <h2 className="text-[15px] font-extrabold tracking-tight" style={{ color: 'var(--ink-primary)' }}>
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="text-xs font-semibold px-2.5 py-1 rounded-lg hover:opacity-80 cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface-muted)',
                color: 'var(--ink-secondary)',
              }}
            >
              Tutup
            </button>
          </div>
        )}

        <div className="overflow-y-auto px-5 pt-3 pb-3 flex-1">{children}</div>

        {footer && (
          <div
            className="px-5 pt-2.5 border-t shrink-0"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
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
