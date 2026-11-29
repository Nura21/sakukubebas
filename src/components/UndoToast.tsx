import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

export interface ToastMessage {
  id: string;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
}

interface UndoToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export const UndoToast: React.FC<UndoToastProps> = ({ toast, onDismiss }) => {
  useEffect(() => {
    if (!toast) return;
    const ms = toast.durationMs ?? 4200;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, ms);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  return createPortal(
    <div
      className="fixed left-1/2 -translate-x-1/2 z-[90] w-[calc(100%-32px)] max-w-[400px] animate-fade-slide"
      style={{ bottom: 'calc(138px + var(--safe-bottom))' }}
      role="status"
      aria-live="polite"
    >
      <div
        className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl shadow-xl border"
        style={{
          backgroundColor: '#181B24',
          color: '#F8FAFC',
          borderColor: '#2E3648',
        }}
      >
        <span className="text-xs font-medium leading-snug flex-1">{toast.text}</span>
        {toast.actionLabel && toast.onAction && (
          <button
            type="button"
            onClick={() => {
              toast.onAction?.();
              onDismiss();
            }}
            className="text-xs font-bold px-3 py-1.5 rounded-lg shrink-0 cursor-pointer"
            style={{ backgroundColor: '#4338CA', color: '#FFFFFF' }}
          >
            {toast.actionLabel}
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
};
