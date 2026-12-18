import React, { useRef, useState } from 'react';

import type { NavStyle } from '../types/budget';

import { AppIcon } from './AppIcons';

export type MainTabKey = 'kantong' | 'transaksi' | 'pengaturan';

interface NavigationChromeProps {
  navStyle: NavStyle;
  activeTab: MainTabKey;
  showAddButton: boolean;
  onSelectTab: (tab: MainTabKey) => void;
  onQuickAdd: () => void;
}

const NAV_ITEMS: { key: MainTabKey; label: string; icon: string }[] = [
  { key: 'kantong', label: 'Kantong', icon: 'pouch' },
  { key: 'transaksi', label: 'Transaksi', icon: 'receipt-dollar' },
  { key: 'pengaturan', label: 'Pengaturan', icon: 'sliders' },
];

export const NavigationChrome: React.FC<NavigationChromeProps> = ({
  navStyle,
  activeTab,
  showAddButton,
  onSelectTab,
  onQuickAdd,
}) => {
  const [sideOpen, setSideOpen] = useState(false);
  const dragStartXRef = useRef<number | null>(null);

  const activeIdx = Math.max(
    0,
    NAV_ITEMS.findIndex((t) => t.key === activeTab),
  );

  // ==================== 1. KLASIK (STANDAR) ====================
  if (navStyle === 'classic') {
    return (
      <>
        {showAddButton && (
          <button
            type="button"
            aria-label="Tambah Transaksi"
            onClick={onQuickAdd}
            className="fixed z-40 w-[50px] h-[50px] rounded-[18px] flex items-center justify-center shadow-lg cursor-pointer sb-card-press"
            style={{
              right: 'max(20px, calc((100vw - 560px) / 2 + 20px))',
              bottom: 'calc(92px + var(--safe-bottom))',
              backgroundColor: 'var(--fab-bg)',
              color: 'var(--fab-ink)',
            }}
          >
            <AppIcon name="plus" size={22} strokeWidth={2.4} />
          </button>
        )}

        <nav
          aria-label="Navigasi Utama"
          className="fixed bottom-0 left-0 right-0 z-30 border-t"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            paddingBottom: 'calc(8px + var(--safe-bottom))',
          }}
        >
          <div className="sb-container grid grid-cols-3 pt-2 px-3 gap-2">
            {NAV_ITEMS.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => onSelectTab(tab.key)}
                  aria-current={isActive ? 'page' : undefined}
                  className="flex flex-col items-center justify-center py-1.5 rounded-2xl cursor-pointer transition-colors"
                  style={{
                    backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                    color: isActive ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                  }}
                >
                  <span className={isActive ? 'animate-nav-pop' : ''}>
                    <AppIcon name={tab.icon} size={20} strokeWidth={isActive ? 2.1 : 1.8} />
                  </span>
                  <span className="mt-0.5 text-[11px] font-bold">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </>
    );
  }

  // ==================== 2. FLOATING GLASS ====================
  if (navStyle === 'floating') {
    return (
      <nav
        aria-label="Navigasi Utama"
        className="fixed left-0 right-0 z-40 flex justify-center px-4 pointer-events-none"
        style={{ bottom: 'calc(16px + var(--safe-bottom))' }}
      >
        <div
          className="pointer-events-auto flex items-center p-1.5 rounded-full border backdrop-blur-md transition-all"
          style={{
            backgroundColor: 'var(--glass-bg)',
            borderColor: 'var(--glass-border)',
            boxShadow: 'var(--glass-shadow)',
          }}
        >
          {/* 3 Icon-only tabs with sliding pill indicator */}
          <div className="relative grid grid-cols-3 items-center w-[216px]">
            <div
              aria-hidden="true"
              className="absolute top-0 bottom-0 left-0 w-1/3 rounded-full"
              style={{
                backgroundColor: 'var(--glass-pill)',
                transform: `translateX(${activeIdx * 100}%)`,
                transition: 'transform 290ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            />
            {NAV_ITEMS.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  aria-label={tab.label}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onSelectTab(tab.key)}
                  className="relative z-10 h-11 flex items-center justify-center rounded-full cursor-pointer transition-colors"
                  style={{
                    color: isActive ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                  }}
                >
                  <AppIcon name={tab.icon} size={20} strokeWidth={isActive ? 2.2 : 1.85} />
                </button>
              );
            })}
          </div>

          {/* Integrated + button flush with right capsule curve (w: 58px per v3.1 Spec) */}
          {showAddButton && (
            <button
              type="button"
              aria-label="Tambah Transaksi"
              onClick={onQuickAdd}
              className="ml-1.5 w-[58px] h-11 rounded-full flex items-center justify-center shrink-0 cursor-pointer sb-card-press shadow-sm"
              style={{
                backgroundColor: 'var(--fab-bg)',
                color: 'var(--fab-ink)',
              }}
            >
              <AppIcon name="plus" size={20} strokeWidth={2.5} />
            </button>
          )}
        </div>
      </nav>
    );
  }

  // ==================== 3. SIDE EDGE (SAMPING KANAN) ====================
  const handlePointerDown = (e: React.PointerEvent) => {
    dragStartXRef.current = e.clientX;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (dragStartXRef.current === null) return;
    const dx = e.clientX - dragStartXRef.current;
    if (!sideOpen && dx < -18) {
      setSideOpen(true);
      dragStartXRef.current = null;
    } else if (sideOpen && dx > 18) {
      setSideOpen(false);
      dragStartXRef.current = null;
    }
  };

  const handlePointerUp = () => {
    dragStartXRef.current = null;
  };

  return (
    <>
      {sideOpen && <div aria-hidden="true" className="fixed inset-0 z-30" onClick={() => setSideOpen(false)} />}

      <div
        className="fixed right-0 top-1/2 -translate-y-1/2 z-40 flex items-center"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        {/* Sleek 16x64px right-edge handle at top: 50% (no wide < arrow button per v3.1 Parity Spec) */}
        {!sideOpen && (
          <button
            type="button"
            aria-label="Buka Panel Navigasi"
            onClick={() => setSideOpen(true)}
            className="w-[16px] h-[64px] rounded-l-full border border-r-0 flex items-center justify-center backdrop-blur-md cursor-pointer shadow-sm transition-transform active:scale-95"
            style={{
              backgroundColor: 'var(--glass-bg)',
              borderColor: 'var(--glass-border)',
            }}
          >
            <span
              aria-hidden="true"
              className="w-[3.5px] h-7 rounded-full"
              style={{ backgroundColor: 'var(--ink-secondary)', opacity: 0.55 }}
            />
          </button>
        )}

        {/* Expanded vertical Side Edge panel */}
        <nav
          aria-label="Navigasi Utama"
          aria-hidden={!sideOpen}
          className="mr-2 rounded-[26px] border backdrop-blur-md p-1.5 flex flex-col items-center gap-1"
          style={{
            backgroundColor: 'var(--glass-bg)',
            borderColor: 'var(--glass-border)',
            boxShadow: 'var(--glass-shadow)',
            transform: sideOpen ? 'translateX(0)' : 'translateX(120%)',
            opacity: sideOpen ? 1 : 0,
            pointerEvents: sideOpen ? 'auto' : 'none',
            transition: 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease',
            position: sideOpen ? 'relative' : 'fixed',
            right: sideOpen ? undefined : 0,
          }}
        >
          {NAV_ITEMS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                aria-label={tab.label}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  onSelectTab(tab.key);
                  setSideOpen(false);
                }}
                className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer transition-colors"
                style={{
                  backgroundColor: isActive ? 'var(--ink-primary)' : 'transparent',
                  color: isActive ? 'var(--bg-surface)' : 'var(--ink-secondary)',
                }}
              >
                <AppIcon name={tab.icon} size={19} strokeWidth={isActive ? 2.2 : 1.85} />
              </button>
            );
          })}

          {showAddButton && (
            <button
              type="button"
              aria-label="Tambah Transaksi"
              onClick={() => {
                setSideOpen(false);
                onQuickAdd();
              }}
              className="mt-1 w-11 h-11 rounded-full flex items-center justify-center cursor-pointer sb-card-press shadow-sm"
              style={{
                backgroundColor: 'var(--fab-bg)',
                color: 'var(--fab-ink)',
              }}
            >
              <AppIcon name="plus" size={20} strokeWidth={2.5} />
            </button>
          )}
        </nav>
      </div>
    </>
  );
};
