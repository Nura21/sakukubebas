import { AlertTriangle, Trash2 } from 'lucide-react';
import React, { useState } from 'react';

import { BottomSheet } from './BottomSheet';

interface ClearAllDataModalProps {
  open: boolean;
  periodCount: number;
  onClose: () => void;
  onConfirmClear: (restartOnboarding: boolean) => Promise<void>;
}

export const ClearAllDataModal: React.FC<ClearAllDataModalProps> = ({ open, periodCount, onClose, onConfirmClear }) => {
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleClose = () => {
    if (busy) return;
    setConfirmed(false);
    onClose();
  };

  const handleAction = async (restartOnboarding: boolean) => {
    if (!confirmed || busy) return;
    setBusy(true);
    try {
      await onConfirmClear(restartOnboarding);
      setConfirmed(false);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={handleClose}
      title="Hapus Semua Data"
      subtitle="Bersihkan seluruh database lokal di perangkat ini"
      headerIcon={
        <span
          className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
          style={{ backgroundColor: 'var(--status-over-soft)', color: 'var(--status-over)' }}
        >
          <Trash2 size={17} />
        </span>
      }
    >
      <div className="space-y-4">
        <div
          className="rounded-2xl p-3.5 border flex items-start gap-2.5 text-xs leading-relaxed"
          style={{
            backgroundColor: 'var(--status-over-soft)',
            borderColor: 'rgba(225, 29, 72, 0.25)',
            color: 'var(--ink-primary)',
          }}
        >
          <AlertTriangle size={17} className="shrink-0 mt-0.5" style={{ color: 'var(--status-over)' }} />
          <div>
            Tindakan ini akan menghapus permanen seluruh{' '}
            <strong>{periodCount} periode bulan, kantong anggaran, dan riwayat transaksi</strong> di perangkat ini.
            Pastikan kamu sudah mencadangkan data jika masih dibutuhkan.
          </div>
        </div>

        {/* Explicit confirmation toggle */}
        <label
          className="rounded-2xl p-3 border flex items-start gap-2.5 cursor-pointer select-none"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: confirmed ? 'var(--rose-alert)' : 'var(--border-subtle)',
          }}
        >
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            disabled={busy}
            className="mt-0.5 w-4 h-4 accent-[#E11D48] shrink-0 cursor-pointer"
          />
          <span className="text-xs font-semibold leading-snug">
            Saya yakin ingin menghapus seluruh data lokal secara permanen
          </span>
        </label>

        <div className="space-y-2 pt-0.5">
          <button
            type="button"
            disabled={!confirmed || busy}
            onClick={() => handleAction(false)}
            className="sb-btn w-full rounded-2xl disabled:opacity-40"
            style={{ backgroundColor: 'var(--rose-alert)', color: '#FFFFFF' }}
          >
            {busy ? 'Menghapus semua data...' : 'Konfirmasi Hapus Semua Data'}
          </button>

          <button
            type="button"
            disabled={!confirmed || busy}
            onClick={() => handleAction(true)}
            className="sb-btn w-full rounded-2xl border disabled:opacity-40"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'rgba(225, 29, 72, 0.35)',
              color: 'var(--status-over)',
            }}
          >
            Hapus &amp; Ulangi Onboarding Awal
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleClose}
            className="sb-btn w-full rounded-2xl border disabled:opacity-50"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-primary)',
            }}
          >
            Batal
          </button>
        </div>
      </div>
    </BottomSheet>
  );
};
