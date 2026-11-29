import { IonApp, setupIonicReact } from '@ionic/react';
import React, { Suspense, lazy } from 'react';

/* Core CSS required for Ionic components to work properly */
import '@ionic/react/css/core.css';

/* SakuBebas Design Tokens & Tailwind */
import './theme/design-tokens.css';

import { AppIcon } from './components/AppIcons';
import { AppTour } from './components/AppTour';
import { QuickAddSheet } from './components/QuickAddSheet';
import { SplashScreen } from './components/SplashScreen';
import { TabSkeleton } from './components/TabSkeleton';
import { UndoToast } from './components/UndoToast';
import { type TabKey, useAppWorkspace } from './hooks/useAppWorkspace';
import { TabKantong } from './pages/TabKantong';

const Onboarding = lazy(() => import('./pages/Onboarding').then((mod) => ({ default: mod.Onboarding })));
const TabLaporan = lazy(() => import('./pages/TabLaporan').then((mod) => ({ default: mod.TabLaporan })));
const TabPengaturan = lazy(() => import('./pages/TabPengaturan').then((mod) => ({ default: mod.TabPengaturan })));

setupIonicReact({ hardwareBackButton: false });

const TABS: { key: TabKey; label: string; icon: string }[] = [
  { key: 'kantong', label: 'Kantong', icon: 'wallet' },
  { key: 'laporan', label: 'Laporan', icon: 'pie-chart' },
  { key: 'pengaturan', label: 'Pengaturan', icon: 'sliders' },
];

const App: React.FC = () => {
  const ws = useAppWorkspace();

  if (ws.initError) {
    return (
      <IonApp>
        <div
          className="min-h-[100dvh] flex flex-col items-center justify-center p-6 text-center"
          style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--ink-primary)' }}
        >
          <div className="sb-card p-5 max-w-[360px] w-full space-y-3">
            <h1 className="text-base font-extrabold">Gagal Memuat SakuBebas</h1>
            <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
              {ws.initError}
            </p>
            <button type="button" onClick={() => window.location.reload()} className="sb-btn sb-btn-primary w-full">
              Muat Ulang
            </button>
          </div>
        </div>
      </IonApp>
    );
  }

  if (!ws.splashDone || !ws.dbReady) {
    return (
      <IonApp>
        <SplashScreen onComplete={ws.handleSplashComplete} />
      </IonApp>
    );
  }

  if (!ws.onboardingDone || !ws.dashboard) {
    return (
      <IonApp>
        <Suspense fallback={<TabSkeleton variant="kantong" />}>
          <Onboarding onCompleted={ws.handleOnboardingCompleted} />
        </Suspense>
      </IonApp>
    );
  }

  const showFab = ws.activeTab !== 'pengaturan';

  return (
    <IonApp>
      <div className="sb-shell">
        <main className={`sb-scroll-area ${ws.activeTab === 'pengaturan' ? 'sb-scroll-area-no-fab' : ''}`}>
          {ws.tabTransitioning ? (
            <TabSkeleton variant={ws.activeTab} />
          ) : (
            <Suspense fallback={<TabSkeleton variant={ws.activeTab} />}>
              {ws.activeTab === 'kantong' && (
                <TabKantong
                  dashboard={ws.dashboard}
                  periods={ws.periods}
                  showReallocateTip={ws.showReallocateTip}
                  onDismissReallocateTip={() => ws.setShowReallocateTip(false)}
                  onSwitchPeriod={ws.handleSwitchPeriod}
                  onRefresh={ws.loadWorkspace}
                />
              )}
              {ws.activeTab === 'laporan' && (
                <TabLaporan
                  period={ws.dashboard.period}
                  refreshTick={ws.refreshTick}
                  onSoftDeleteTransaction={ws.handleSoftDeleteTransaction}
                  onExportExcel={ws.handleExportExcel}
                />
              )}
              {ws.activeTab === 'pengaturan' && (
                <TabPengaturan
                  period={ws.dashboard.period}
                  themeMode={ws.themeMode}
                  isDummyData={ws.isDummyData}
                  refreshTick={ws.refreshTick}
                  onToggleTheme={ws.handleToggleTheme}
                  onReplayTour={ws.handleReplayTour}
                  onRefresh={ws.loadWorkspace}
                />
              )}
            </Suspense>
          )}
        </main>

        {showFab && (
          <button
            type="button"
            aria-label="Catat Cepat"
            onClick={() => ws.setQuickAddOpen(true)}
            className="fixed z-40 w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg cursor-pointer sb-card-press"
            style={{
              right: 'max(16px, calc((100vw - 720px) / 2 + 16px))',
              bottom: 'calc(78px + var(--safe-bottom))',
              backgroundColor: ws.themeMode === 'dark' ? 'var(--accent-primary)' : 'var(--ink-primary)',
              color: ws.themeMode === 'dark' ? '#0E1117' : 'var(--bg-canvas)',
            }}
          >
            <AppIcon name="plus" size={22} />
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
          <div className="sb-container grid grid-cols-3 pt-2 px-2">
            {TABS.map((tab) => {
              const isActive = ws.activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => ws.handleSwitchTab(tab.key)}
                  aria-current={isActive ? 'page' : undefined}
                  className="flex flex-col items-center justify-center py-1.5 rounded-xl cursor-pointer transition-colors"
                  style={{
                    backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                    color: isActive ? 'var(--accent-primary)' : 'var(--ink-secondary)',
                  }}
                >
                  <span className={isActive ? 'animate-nav-pop' : ''}>
                    <AppIcon name={tab.icon} size={20} />
                  </span>
                  <span className="mt-1 text-[11px] font-bold">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        <QuickAddSheet
          open={ws.quickAddOpen}
          periodId={ws.dashboard.period.id}
          periodStartDate={ws.dashboard.period.start_date}
          periodEndDate={ws.dashboard.period.end_date}
          categories={ws.dashboard.categories}
          onClose={() => ws.setQuickAddOpen(false)}
          onSaved={(msg) => ws.loadWorkspace(msg)}
        />

        <AppTour
          open={ws.tourOpen}
          step={ws.tourStep}
          onStepChange={ws.handleTourStepChange}
          onFinish={ws.handleFinishTour}
        />

        <UndoToast toast={ws.toast} onDismiss={ws.dismissToast} />
      </div>
    </IonApp>
  );
};

export default App;
