import { AlertTriangle, CheckSquare, Square, Trash2 } from 'lucide-react';
import React, { useState } from 'react';

import type { PeriodDeletionSummary } from '../types/budget';
import { formatRupiah } from '../utils/format';

import { BottomSheet } from './BottomSheet';

interface DeleteDataModalProps {
  open: boolean;
  summaries: PeriodDeletionSummary[];
  activePeriodId: string;
  onClose: () => void;
  onConfirmDelete: (periodIds: string[], restartOnboardingIfAll: boolean) => Promise<void>;
}

export const DeleteDataModal: React.FC<DeleteDataModalProps> = ({
  open,
  summaries,
  activePeriodId,
  onClose,
  onConfirmDelete,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);

  const validSelected = selectedIds.filter((id) => summaries.some((s) => s.id === id));
  const allSelected = summaries.length > 0 && validSelected.length === summaries.length;
  const selectedSet = new Set(validSelected);

  const resetAndClose = () => {
    if (busy) return;
    setSelectedIds([]);
    setConfirmed(false);
    onClose();
  };

  const togglePeriod = (id: string) => {
    if (busy) return;
    setConfirmed(false);
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (busy) return;
    setConfirmed(false);
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(summaries.map((s) => s.id));
    }
  };

  const handleConfirm = async (restartOnboardingIfAll: boolean) => {
    if (validSelected.length === 0 || !confirmed || busy) return;
    setBusy(true);
    try {
      await onConfirmDelete(validSelected, restartOnboardingIfAll);
      setSelectedIds([]);
      setConfirmed(false);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const footerNode =
    summaries.length > 0 ? (
      <div className="space-y-2">
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={resetAndClose}
            className="sb-btn rounded-2xl border disabled:opacity-50"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--ink-primary)',
            }}
          >
            Batal
          </button>
          <button
            type="button"
            disabled={validSelected.length === 0 || !confirmed || busy}
            onClick={() => handleConfirm(false)}
            className="sb-btn rounded-2xl disabled:opacity-40"
            style={{ backgroundColor: 'var(--rose-alert)', color: '#FFFFFF' }}
          >
            {busy
              ? 'Menghapus...'
              : allSelected
                ? 'Hapus Semua Data'
                : validSelected.length > 0
                  ? `Hapus ${validSelected.length} Bulan`
                  : 'Pilih Bulan Dulu'}
          </button>
        </div>

        {allSelected && (
          <button
            type="button"
            disabled={!confirmed || busy}
            onClick={() => handleConfirm(true)}
            className="sb-btn w-full rounded-2xl border text-xs disabled:opacity-40"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'rgba(225, 29, 72, 0.35)',
              color: 'var(--status-over)',
            }}
          >
            Hapus Semua &amp; Ulangi Onboarding Awal
          </button>
        )}
      </div>
    ) : undefined;

  return (
    <BottomSheet
      open={open}
      onClose={resetAndClose}
      title="Hapus Data"
      subtitle="Pilih bulan yang ingin dihapus atau tandai semua bulan"
      headerIcon={
        <span
          className="w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0"
          style={{ backgroundColor: 'var(--status-over-soft)', color: 'var(--status-over)' }}
        >
          <Trash2 size={17} />
        </span>
      }
      footer={footerNode}
    >
      <div className="space-y-3.5">
        {summaries.length === 0 ? (
          <p className="text-xs leading-relaxed text-center py-4" style={{ color: 'var(--ink-secondary)' }}>
            Belum ada data periode yang tersimpan di perangkat ini.
          </p>
        ) : (
          <>
            {/* Top bar: available months count + Tandai Semua toggle */}
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: 'var(--ink-secondary)' }}
              >
                Bulan Tersedia ({summaries.length})
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={toggleSelectAll}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold px-2.5 py-1 rounded-xl border cursor-pointer transition-colors"
                style={{
                  backgroundColor: allSelected ? 'var(--status-over-soft)' : 'var(--bg-canvas)',
                  borderColor: allSelected ? 'rgba(225, 29, 72, 0.35)' : 'var(--border-subtle)',
                  color: allSelected ? 'var(--status-over)' : 'var(--ink-primary)',
                }}
              >
                {allSelected ? <CheckSquare size={14} /> : <Square size={14} />}
                <span>{allSelected ? 'Batal Tandai Semua' : 'Tandai Semua'}</span>
              </button>
            </div>

            {/* Available Months Checklist */}
            <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
              {summaries.map((item) => {
                const checked = selectedSet.has(item.id);
                const isActive = item.id === activePeriodId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={busy}
                    onClick={() => togglePeriod(item.id)}
                    aria-pressed={checked}
                    className="w-full rounded-2xl px-3.5 py-2.5 border flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                    style={{
                      backgroundColor: checked ? 'var(--status-over-soft)' : 'var(--bg-canvas)',
                      borderColor: checked ? 'rgba(225, 29, 72, 0.35)' : 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="shrink-0"
                        style={{ color: checked ? 'var(--status-over)' : 'var(--ink-secondary)' }}
                      >
                        {checked ? <CheckSquare size={18} /> : <Square size={18} />}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[13px] font-extrabold truncate">{item.display_label}</span>
                          {isActive && (
                            <span
                              className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-md shrink-0"
                              style={{
                                backgroundColor: 'var(--status-savings-soft)',
                                color: 'var(--status-savings)',
                              }}
                            >
                              Aktif
                            </span>
                          )}
                        </div>
                        <div className="text-[10.5px]" style={{ color: 'var(--ink-secondary)' }}>
                          {item.pocket_count} kantong • {item.tx_count} transaksi
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="currency-num text-[11px] font-bold" style={{ color: 'var(--ink-primary)' }}>
                        {formatRupiah(item.total_expense)}
                      </div>
                      <div className="text-[9.5px]" style={{ color: 'var(--ink-secondary)' }}>
                        Pengeluaran
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Warning + Explicit Confirmation Checkbox once at least 1 month is selected */}
            {validSelected.length > 0 && (
              <div className="space-y-2.5 pt-0.5">
                <div
                  className="rounded-2xl p-3 border flex items-start gap-2 text-[11.5px] leading-relaxed"
                  style={{
                    backgroundColor: 'var(--status-over-soft)',
                    borderColor: 'rgba(225, 29, 72, 0.25)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  <AlertTriangle size={16} className="shrink-0 mt-0.5" style={{ color: 'var(--status-over)' }} />
                  <div>
                    {allSelected ? (
                      <>
                        Seluruh <strong>{summaries.length} bulan</strong> yang tersimpan akan dihapus permanen dan
                        beranda akan dikosongkan agar siap mulai baru atau impor Excel.
                      </>
                    ) : (
                      <>
                        <strong>{validSelected.length} bulan terpilih</strong> beserta transaksi di dalamnya akan
                        dihapus permanen. {summaries.length - validSelected.length} bulan lainnya tetap aman.
                      </>
                    )}
                  </div>
                </div>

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
                    Saya yakin ingin menghapus permanen{' '}
                    {allSelected ? 'semua data lokal' : `${validSelected.length} bulan terpilih`}
                  </span>
                </label>
              </div>
            )}
          </>
        )}
      </div>
    </BottomSheet>
  );
};
