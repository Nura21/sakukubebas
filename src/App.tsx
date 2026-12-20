import { IonApp, setupIonicReact } from '@ionic/react';
import React, { Suspense, lazy } from 'react';

/* Core CSS required for Ionic components to work properly */
import '@ionic/react/css/core.css';

/* Saku Bebas v3.0 Design Tokens & Tailwind */
import './theme/design-tokens.css';

import { AppTour } from './components/AppTour';
import { NavigationChrome } from './components/NavigationChrome';
import { QuickAddSheet } from './components/QuickAddSheet';
import { SplashScreen } from './components/SplashScreen';
import { TabSkeleton } from './components/TabSkeleton';
import { UndoToast } from './components/UndoToast';
import { useAppWorkspace } from './hooks/useAppWorkspace';
import { TabKantong } from './pages/TabKantong';
import { TabPengaturan } from './pages/TabPengaturan';
import { TabTransaksi } from './pages/TabTransaksi';

const Onboarding = lazy(() => import('./pages/Onboarding').then((mod) => ({ default: mod.Onboarding })));

setupIonicReact({ hardwareBackButton: false });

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
            <h1 className="text-base font-extrabold">Gagal Memuat Saku Bebas</h1>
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

  const showSplashOverlay = !ws.splashDone || !ws.dbReady;
  // + button is visible on Kantong & Transaksi, hidden on Pengaturan (Page 3 Spec)
  const showAddButton = ws.activeTab !== 'pengaturan';

  return (
    <IonApp>
      {ws.dbReady && (!ws.onboardingDone || !ws.dashboard) && (
        <Suspense fallback={<TabSkeleton variant="kantong" />}>
          <Onboarding onCompleted={ws.handleOnboardingCompleted} />
        </Suspense>
      )}

      {ws.dbReady && ws.onboardingDone && ws.dashboard && (
        <div className="sb-shell">
          <Suspense fallback={<TabSkeleton variant={ws.activeTab} />}>
            {ws.activeTab === 'kantong' && (
              <TabKantong
                dashboard={ws.dashboard}
                periods={ws.periods}
                navStyle={ws.navStyle}
                heroExpanded={ws.heroExpanded}
                hideBalances={ws.hideBalances}
                monthSlideDir={ws.monthSlideDir}
                onToggleHeroExpand={ws.toggleHeroExpanded}
                onToggleHideBalances={ws.handleToggleHideBalances}
                onSwitchPeriod={ws.handleSwitchPeriod}
                onJumpToPocketTransactions={ws.handleJumpToPocketTransactions}
                onRefresh={ws.loadWorkspace}
              />
            )}

            {ws.activeTab === 'transaksi' && (
              <TabTransaksi
                period={ws.dashboard.period}
                periods={ws.periods}
                categories={ws.dashboard.categories}
                navStyle={ws.navStyle}
                filterCategoryId={ws.txFilterCatId}
                searchQuery={ws.txSearch}
                highlightedTxId={ws.highlightedTxId}
                monthSlideDir={ws.monthSlideDir}
                refreshTick={ws.refreshTick}
                onFilterCategoryChange={ws.setTxFilterCatId}
                onSearchQueryChange={ws.setTxSearch}
                onSwitchPeriod={ws.handleSwitchPeriod}
                onSoftDeleteTransaction={ws.handleSoftDeleteTransaction}
                onRefresh={ws.loadWorkspace}
              />
            )}

            {ws.activeTab === 'pengaturan' && (
              <main
                className={`sb-scroll-area ${ws.navStyle === 'side' ? 'sb-scroll-area-side' : 'sb-scroll-area-no-fab'}`}
              >
                <TabPengaturan
                  period={ws.dashboard.period}
                  periods={ws.periods}
                  themeMode={ws.themeMode}
                  navStyle={ws.navStyle}
                  subView={ws.pengaturanSubView}
                  refreshTick={ws.refreshTick}
                  onSubViewChange={ws.setPengaturanSubView}
                  onToggleTheme={ws.handleToggleTheme}
                  onChangeNavStyle={ws.handleChangeNavStyle}
                  onReplayTour={ws.handleReplayTour}
                  onSwitchPeriod={ws.handleSwitchPeriod}
                  onExportReport={ws.handleExportReport}
                  onRefresh={ws.loadWorkspace}
                  onToast={(msg) => ws.showToast(msg)}
                />
              </main>
            )}
          </Suspense>

          {/* 3 Navigation Styles: Klasik (Standar), Floating Glass, Side Edge */}
          <NavigationChrome
            navStyle={ws.navStyle}
            activeTab={ws.activeTab}
            showAddButton={showAddButton}
            onSelectTab={ws.handleSwitchTab}
            onQuickAdd={() => ws.setQuickAddOpen(true)}
          />

          {/* SS 09: Tambah Transaksi */}
          <QuickAddSheet
            open={ws.quickAddOpen}
            periodId={ws.dashboard.period.id}
            periodStartDate={ws.dashboard.period.start_date}
            periodEndDate={ws.dashboard.period.end_date}
            categories={ws.dashboard.categories}
            onClose={() => ws.setQuickAddOpen(false)}
            onSaved={(msg, createdTxId) => ws.loadWorkspace(msg, createdTxId)}
            onErrorToast={(msg) => ws.showToast(msg)}
          />

          <AppTour
            open={ws.tourOpen}
            step={ws.tourStep}
            onStepChange={ws.handleTourStepChange}
            onFinish={ws.handleFinishTour}
          />

          <UndoToast toast={ws.toast} onDismiss={ws.dismissToast} />
        </div>
      )}
      {showSplashOverlay && <SplashScreen onComplete={ws.handleSplashComplete} />}
    </IonApp>
  );
};

export default App;
