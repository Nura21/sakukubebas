import { Check, Plus } from 'lucide-react';
import React from 'react';

import type { NavStyle } from '../types/budget';

import { BottomSheet } from './BottomSheet';

interface NavStyleSheetProps {
  open: boolean;
  currentStyle: NavStyle;
  onSelect: (style: NavStyle) => void;
  onClose: () => void;
}

const OPTIONS: {
  id: NavStyle;
  title: string;
  badge?: { label: string; bg: string; color: string };
  desc: string;
}[] = [
  {
    id: 'classic',
    title: 'Klasik (Standar)',
    desc: 'Bar navigasi menempel penuh di bagian bawah',
  },
  {
    id: 'floating',
    title: 'Floating Glass',
    badge: { label: 'Catchy', bg: 'rgba(59, 130, 246, 0.14)', color: '#2563EB' },
    desc: 'Kapsul kaca khusus ikon dengan tombol + terintegrasi',
  },
  {
    id: 'side',
    title: 'Side Edge',
    badge: { label: 'Samping Kanan', bg: 'rgba(5, 150, 105, 0.14)', color: '#059669' },
    desc: 'Ikon kecil + tombol tambah di kanan, tarik buka & tutup otomatis',
  },
];

export const NavStyleSheet: React.FC<NavStyleSheetProps> = ({ open, currentStyle, onSelect, onClose }) => {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Gaya Navigasi"
      subtitle="Pilih gaya navigasi bawah yang paling nyaman"
    >
      <div className="space-y-3 pb-2">
        {OPTIONS.map((opt) => {
          const active = currentStyle === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                onSelect(opt.id);
                onClose();
              }}
              className="w-full rounded-[20px] p-4 border text-left cursor-pointer transition-all sb-card-press"
              style={{
                backgroundColor: active ? 'var(--status-savings-soft)' : 'var(--bg-canvas)',
                borderColor: active ? 'var(--status-savings)' : 'var(--border-subtle)',
                borderWidth: active ? '1.5px' : '1px',
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[13.5px] font-extrabold" style={{ color: 'var(--ink-primary)' }}>
                      {opt.title}
                    </span>
                    {opt.badge && (
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: opt.badge.bg, color: opt.badge.color }}
                      >
                        {opt.badge.label}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] mt-0.5" style={{ color: 'var(--ink-secondary)' }}>
                    {opt.desc}
                  </p>
                </div>

                <span
                  className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 border"
                  style={{
                    backgroundColor: active ? 'var(--status-savings)' : 'transparent',
                    borderColor: active ? 'var(--status-savings)' : 'var(--border-subtle)',
                    color: '#FFFFFF',
                  }}
                >
                  {active && <Check size={12} strokeWidth={3} />}
                </span>
              </div>

              {/* Live Mini Visual Preview (SS 12) */}
              <div
                className="mt-3 rounded-xl h-11 px-3 flex items-center justify-center border relative overflow-hidden"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                {opt.id === 'classic' && (
                  <div className="w-full grid grid-cols-3 gap-4 items-center px-4">
                    <div className="h-2.5 rounded-full" style={{ backgroundColor: '#6366F1' }} />
                    <div className="h-2 rounded-full opacity-35" style={{ backgroundColor: 'var(--ink-secondary)' }} />
                    <div className="h-2 rounded-full opacity-35" style={{ backgroundColor: 'var(--ink-secondary)' }} />
                  </div>
                )}

                {opt.id === 'floating' && (
                  <div
                    className="flex items-center gap-3 px-3 py-1 rounded-full border shadow-sm"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <span className="w-4 h-2 rounded-full" style={{ backgroundColor: '#6366F1' }} />
                    <span
                      className="w-2 h-2 rounded-full opacity-40"
                      style={{ backgroundColor: 'var(--ink-secondary)' }}
                    />
                    <span
                      className="w-2 h-2 rounded-full opacity-40"
                      style={{ backgroundColor: 'var(--ink-secondary)' }}
                    />
                    <span
                      className="w-6 h-6 rounded-full inline-flex items-center justify-center -mr-1.5"
                      style={{ backgroundColor: 'var(--fab-bg)', color: 'var(--fab-ink)' }}
                    >
                      <Plus size={12} strokeWidth={2.5} />
                    </span>
                  </div>
                )}

                {opt.id === 'side' && (
                  <div className="w-full flex justify-end">
                    <div
                      className="w-6 py-1 rounded-xl border flex flex-col items-center gap-1"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <span className="w-3 h-1.5 rounded-full" style={{ backgroundColor: 'var(--ink-primary)' }} />
                      <span
                        className="w-2.5 h-1 rounded-full opacity-40"
                        style={{ backgroundColor: 'var(--ink-secondary)' }}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-full inline-flex items-center justify-center"
                        style={{ backgroundColor: 'var(--fab-bg)', color: 'var(--fab-ink)' }}
                      >
                        <Plus size={8} strokeWidth={3} />
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </BottomSheet>
  );
};
