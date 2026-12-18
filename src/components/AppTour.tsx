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
    position: 'middle',
  },
  {
    step: 2,
    title: '2. Tambah Transaksi Cepat (+)',
    body: 'Ketuk tombol + untuk mencatat pengeluaran (dengan proteksi anti-saldo-minus) atau pemasukan tambahan yang otomatis masuk ke Sisa Uang.',
    position: 'bottom-fab',
  },
  {
    step: 3,
    title: '3. Tab Transaksi & Filter Otomatis',
    body: 'Cari riwayat transaksi secara real-time tanpa kedip, filter per kantong, dan hapus transaksi dengan Undo Toast aman.',
    position: 'bottom-nav',
  },
  {
    step: 4,
    title: '4. Pengaturan, Laporan & Gaya Navigasi',
    body: 'Akses Laporan lengkap (Peta Uang, Skor Kesehatan, Tren 6 Bulan, Ekspor Excel/PDF/CSV), pilih Gaya Navigasi, dan kelola data lokal.',
    position: 'bottom-nav',
  },
] as const;

export const AppTour: React.FC<AppTourProps> = ({ open, step, onStepChange, onFinish }) => {
  if (!open) return null;

  const current = TOUR_STEPS[Math.min(Math.max(step, 1), 4) - 1];

  const alignClass =
    current.position === 'middle'
      ? 'items-center'
      : current.position === 'bottom-fab'
        ? 'items-end pb-32'
        : 'items-end pb-24';

  return createPortal(
    <div
      className={`fixed inset-0 z-[85] flex justify-center px-4 bg-slate-950/60 backdrop-blur-[1px] ${alignClass}`}
      role="dialog"
      aria-modal="true"
      aria-label="Spotlight App Tour Saku Bebas"
    >
      <div
        className="w-full max-w-[344px] rounded-[22px] p-4 shadow-2xl border animate-fade-slide"
        style={{
          backgroundColor: 'var(--bg-surface)',
          color: 'var(--ink-primary)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <span
            className="text-[10.5px] font-extrabold tracking-wider uppercase"
            style={{ color: 'var(--accent-primary)' }}
          >
            APP TOUR • {current.step} / 4
          </span>
          <button
            type="button"
            onClick={onFinish}
            className="text-xs font-semibold px-1.5 py-0.5 rounded-lg cursor-pointer hover:opacity-80"
            style={{ color: 'var(--ink-secondary)' }}
          >
            Lewati
          </button>
        </div>

        <h3 className="text-[14.5px] font-extrabold tracking-tight">{current.title}</h3>
        <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
          {current.body}
        </p>

        {/* Bottom bar: Step dots left + dark pill CTA right (SS 19) */}
        <div className="flex items-center justify-between gap-2 mt-4">
          <div className="flex items-center gap-1.5">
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

          <div className="flex items-center gap-2">
            {current.step > 1 && (
              <button
                type="button"
                onClick={() => onStepChange(current.step - 1)}
                className="text-xs font-semibold px-2.5 py-2 rounded-full cursor-pointer"
                style={{ color: 'var(--ink-secondary)' }}
              >
                Kembali
              </button>
            )}

            {current.step < 4 ? (
              <button
                type="button"
                onClick={() => onStepChange(current.step + 1)}
                className="text-xs font-bold px-4 py-2 rounded-full cursor-pointer sb-card-press"
                style={{
                  backgroundColor: 'var(--cta-bg)',
                  color: 'var(--cta-ink)',
                }}
              >
                Lanjut
              </button>
            ) : (
              <button
                type="button"
                onClick={onFinish}
                className="text-xs font-bold px-4 py-2 rounded-full cursor-pointer sb-card-press"
                style={{
                  backgroundColor: 'var(--cta-bg)',
                  color: 'var(--cta-ink)',
                }}
              >
                Selesai
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
