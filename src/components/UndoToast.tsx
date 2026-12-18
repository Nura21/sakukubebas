import React, { useEffect, useState } from 'react';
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

const EXIT_MS = 200;

export const UndoToast: React.FC<UndoToastProps> = ({ toast, onDismiss }) => {
  const [exitingId, setExitingId] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const totalMs = toast.durationMs ?? (toast.actionLabel ? 2400 : 1800);
    const fadeStartMs = Math.max(150, totalMs - EXIT_MS);

    const fadeTimer = window.setTimeout(() => {
      setExitingId(toast.id);
    }, fadeStartMs);

    const doneTimer = window.setTimeout(() => {
      onDismiss();
    }, totalMs);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [toast, onDismiss]);

  if (!toast) return null;

  const isExiting = exitingId === toast.id;
  const totalMs = toast.durationMs ?? (toast.actionLabel ? 2400 : 1800);

  const handleManualDismiss = () => {
    setExitingId(toast.id);
    window.setTimeout(() => onDismiss(), EXIT_MS);
  };

  return createPortal(
    <div
      key={toast.id}
      className={`fixed left-1/2 z-[90] w-[calc(100%-32px)] max-w-[400px] ${
        isExiting ? 'animate-toast-out pointer-events-none' : 'animate-toast-in'
      }`}
      style={{ bottom: 'calc(90px + var(--safe-bottom))' }}
      role="status"
      aria-live="polite"
    >
      <div
        onClick={handleManualDismiss}
        className="relative overflow-hidden flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl shadow-xl border backdrop-blur-md cursor-pointer"
        style={{
          backgroundColor: 'rgba(24, 27, 36, 0.94)',
          color: '#F8FAFC',
          borderColor: 'rgba(148, 163, 184, 0.18)',
        }}
      >
        <span className="text-xs font-semibold leading-snug flex-1">{toast.text}</span>
        {toast.actionLabel && toast.onAction && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toast.onAction?.();
              onDismiss();
            }}
            className="text-xs font-bold px-3 py-1.5 rounded-xl shrink-0 cursor-pointer active:scale-95 transition-transform"
            style={{ backgroundColor: '#4F46E5', color: '#FFFFFF' }}
          >
            {toast.actionLabel}
          </button>
        )}

        {/* Smooth countdown indicator bar */}
        <div
          aria-hidden="true"
          className="absolute left-0 right-0 bottom-0 h-[2px] origin-left animate-toast-timer"
          style={{
            backgroundColor: toast.actionLabel ? '#818CF8' : '#34D399',
            animationDuration: `${totalMs}ms`,
          }}
        />
      </div>
    </div>,
    document.body,
  );
};
