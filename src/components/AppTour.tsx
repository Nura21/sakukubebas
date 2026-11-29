import React from 'react';
import { createPortal } from 'react-dom';

interface AppTourProps {
  open: boolean;
  step: number; // 1..4
  onStepChange: (nextStep: number) => void;
  onFinish: () => void;
}

const TOUR_STEPS = [
  {
    step: 1,
    title: '1. Kantong Anggaran Fleksibel',
    body: 'Semua nama, jatah, dan urutan kategori di sini bebas kamu ubah kapan saja sesuai gaya hidupmu.',
    position: 'top',
  },
  {
    step: 2,
    title: '2. Catat Cepat (+)',
    body: 'Ketuk tombol + di kanan bawah untuk mencatat pengeluaran dalam 3 detik, tambah kategori inline, atau catat bonus/freelance.',
    position: 'bottom-fab',
  },
  {
    step: 3,
    title: '3. Tab Laporan & Tag (#)',
    body: 'Pantau Arus Kas Aktual, grafik Donat Sifat Pos, log Geser Jatah, dan filter riwayat transaksi lintas kategori pakai Tag bebas (#).',
    position: 'bottom-nav',
  },
  {
    step: 4,
    title: '4. Tab Pengaturan',
    body: 'Ubah plafon bulanan, kelola arsip kategori, aktifkan Mode Gelap, Backup/Restore JSON, atau putar ulang panduan ini kapan saja.',
    position: 'bottom-nav',
  },
] as const;

export const AppTour: React.FC<AppTourProps> = ({ open, step, onStepChange, onFinish }) => {
  if (!open) return null;

  const current = TOUR_STEPS[Math.min(Math.max(step, 1), 4) - 1];

  const alignClass =
    current.position === 'top'
      ? 'items-start pt-16'
      : current.position === 'bottom-fab'
        ? 'items-end pb-32'
        : 'items-end pb-24';

  return createPortal(
    <div
      className={`fixed inset-0 z-[85] flex justify-center px-4 ${alignClass}`}
      style={{ backgroundColor: 'rgba(14, 17, 23, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Panduan Aplikasi SakuBebas"
    >
      <div
        className="w-full max-w-[360px] rounded-2xl p-4 shadow-2xl border animate-fade-slide"
        style={{
          backgroundColor: 'var(--bg-surface)',
          color: 'var(--ink-primary)',
          borderColor: 'var(--accent-primary)',
        }}
      >
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span
            className="text-[11px] font-bold px-2.5 py-1 rounded-full"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-primary)',
            }}
          >
            App Tour • {current.step} / 4
          </span>
          <button
            type="button"
            onClick={onFinish}
            className="text-xs font-semibold px-2 py-1 rounded-lg cursor-pointer hover:opacity-80"
            style={{ color: 'var(--ink-secondary)' }}
          >
            Lewati
          </button>
        </div>

        <h3 className="text-[14px] font-extrabold tracking-tight">{current.title}</h3>
        <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
          {current.body}
        </p>

        {/* Step dots */}
        <div className="flex items-center gap-1.5 mt-3.5">
          {[1, 2, 3, 4].map((dot) => (
            <span
              key={dot}
              className="h-1.5 rounded-full transition-all"
              style={{
                width: dot === current.step ? '18px' : '6px',
                backgroundColor: dot === current.step ? 'var(--accent-primary)' : 'var(--border-subtle)',
              }}
            />
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 mt-4">
          <button
            type="button"
            disabled={current.step === 1}
            onClick={() => onStepChange(current.step - 1)}
            className="text-xs font-semibold px-3 py-2 rounded-xl disabled:opacity-35 cursor-pointer"
            style={{ color: 'var(--ink-secondary)' }}
          >
            Kembali
          </button>

          {current.step < 4 ? (
            <button
              type="button"
              onClick={() => onStepChange(current.step + 1)}
              className="text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              style={{
                backgroundColor: 'var(--ink-primary)',
                color: 'var(--bg-canvas)',
              }}
            >
              Lanjut
            </button>
          ) : (
            <button
              type="button"
              onClick={onFinish}
              className="text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: '#FFFFFF',
              }}
            >
              Selesai
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};
