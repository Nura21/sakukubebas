import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { ToastMessage } from '../components/UndoToast';
import { budgetService } from '../services/budgetService';
import type { BudgetPeriod, PeriodDashboard, TransactionListItem } from '../types/budget';
import { consumeTopBackHandler } from '../utils/backHandlerRegistry';

function triggerLightHaptic(): void {
  if (!Capacitor.isNativePlatform()) return;
  Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
}

async function syncNativeStatusBar(mode: 'light' | 'dark'): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({ color: mode === 'dark' ? '#0E1117' : '#FAF9F6' });
    await StatusBar.setStyle({ style: mode === 'dark' ? Style.Dark : Style.Light });
  } catch {
    // Non-fatal on devices without status bar API support
  }
}

export type TabKey = 'kantong' | 'laporan' | 'pengaturan';

export interface AppWorkspace {
  splashDone: boolean;
  dbReady: boolean;
  initError: string | null;
  onboardingDone: boolean;
  activeTab: TabKey;
  tabTransitioning: boolean;
  themeMode: 'light' | 'dark';
  isDummyData: boolean;
  periods: BudgetPeriod[];
  dashboard: PeriodDashboard | null;
  showReallocateTip: boolean;
  refreshTick: number;
  quickAddOpen: boolean;
  tourOpen: boolean;
  tourStep: number;
  toast: ToastMessage | null;
  setQuickAddOpen: (open: boolean) => void;
  setShowReallocateTip: (show: boolean) => void;
  dismissToast: () => void;
  loadWorkspace: (toastText?: string) => Promise<void>;
  handleSplashComplete: () => void;
  handleOnboardingCompleted: (startTour: boolean) => Promise<void>;
  handleSwitchTab: (nextTab: TabKey) => void;
  handleSwitchPeriod: (periodId: string) => Promise<void>;
  handleToggleTheme: () => Promise<void>;
  handleReplayTour: () => void;
  handleTourStepChange: (next: number) => void;
  handleFinishTour: () => Promise<void>;
  handleSoftDeleteTransaction: (tx: TransactionListItem) => Promise<void>;
  handleExportExcel: () => Promise<void>;
}

export function useAppWorkspace(): AppWorkspace {
  const [splashDone, setSplashDone] = useState(false);
  const [dbReady, setDbReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [onboardingDone, setOnboardingDone] = useState(false);

  const [activeTab, setActiveTab] = useState<TabKey>('kantong');
  const [tabTransitioning, setTabTransitioning] = useState(false);
  const tabTimerRef = useRef<number | null>(null);

  const [themeMode, setThemeMode] = useState<'light' | 'dark'>('light');
  const [isDummyData, setIsDummyData] = useState(false);
  const [periods, setPeriods] = useState<BudgetPeriod[]>([]);
  const [dashboard, setDashboard] = useState<PeriodDashboard | null>(null);
  const [showReallocateTip, setShowReallocateTip] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);

  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(1);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const lastBackPressRef = useRef<number>(0);

  const applyThemeClass = useCallback((mode: 'light' | 'dark') => {
    document.documentElement.classList.toggle('dark', mode === 'dark');
    void syncNativeStatusBar(mode);
  }, []);

  const showToast = useCallback(
    (text: string, opts?: { actionLabel?: string; onAction?: () => void; durationMs?: number }) => {
      setToast({
        id: String(Date.now()),
        text,
        actionLabel: opts?.actionLabel,
        onAction: opts?.onAction,
        durationMs: opts?.durationMs ?? 4200,
      });
    },
    [],
  );

  const loadWorkspace = useCallback(
    async (toastText?: string) => {
      const settings = await budgetService.getAllSettings();
      const mode: 'light' | 'dark' = settings.theme_mode === 'dark' ? 'dark' : 'light';
      setThemeMode(mode);
      applyThemeClass(mode);

      setShowReallocateTip(settings.has_seen_reallocate_tip !== '1');
      setIsDummyData(settings.is_dummy_data === '1');
      const hasCompleted = settings.has_completed_onboarding === '1';
      setOnboardingDone(hasCompleted);

      if (hasCompleted) {
        const activePeriod =
          (await budgetService.getActivePeriod()) ?? (await budgetService.initPeriod({ plannedIncome: 0 }));

        const [allPeriods, dash] = await Promise.all([
          budgetService.getAllPeriods(),
          budgetService.getPeriodDashboard(activePeriod.id),
        ]);
        setPeriods(allPeriods);
        setDashboard(dash);
        setRefreshTick((t) => t + 1);
      }

      if (toastText) showToast(toastText);
    },
    [applyThemeClass, showToast],
  );

  useEffect(() => {
    let active = true;
    budgetService
      .init()
      .then(() => budgetService.ensureInitialDemoData())
      .then(() => loadWorkspace())
      .then(() => {
        if (active) setDbReady(true);
      })
      .catch((err) => {
        console.error('SakuBebas init error:', err);
        if (active) {
          setInitError(err instanceof Error ? err.message : 'Gagal memuat database SQLite lokal');
        }
      });

    return () => {
      active = false;
      if (tabTimerRef.current !== null) window.clearTimeout(tabTimerRef.current);
    };
  }, [loadWorkspace]);

  // Android hardware / gesture Back button handler
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const listenerPromise = CapacitorApp.addListener('backButton', () => {
      // 1. Close topmost BottomSheet if open
      if (consumeTopBackHandler()) return;

      // 2. Close App Tour if open
      if (tourOpen) {
        setTourOpen(false);
        budgetService.setSetting('has_seen_tour', '1').catch(() => {});
        return;
      }

      // 3. Navigate back to Tab Kantong from other tabs
      if (onboardingDone && activeTab !== 'kantong') {
        setActiveTab('kantong');
        return;
      }

      // 4. Double-tap Back within 2s to exit app cleanly
      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        CapacitorApp.exitApp();
        return;
      }
      lastBackPressRef.current = now;
      showToast('Tekan sekali lagi buat pamit dari SakuBebas 👋', { durationMs: 2000 });
    });

    return () => {
      listenerPromise.then((handle) => handle.remove()).catch(() => {});
    };
  }, [activeTab, onboardingDone, tourOpen, showToast]);

  const handleSplashComplete = useCallback(() => setSplashDone(true), []);

  const handleOnboardingCompleted = async (startTour: boolean) => {
    try {
      await loadWorkspace();
      setActiveTab('kantong');
      if (startTour) {
        setTourStep(1);
        setTourOpen(true);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat kantong anggaran');
    }
  };

  const handleSwitchTab = (nextTab: TabKey) => {
    if (nextTab === activeTab) return;
    triggerLightHaptic();
    if (tabTimerRef.current !== null) window.clearTimeout(tabTimerRef.current);
    setTabTransitioning(true);
    setActiveTab(nextTab);
    tabTimerRef.current = window.setTimeout(() => {
      setTabTransitioning(false);
      tabTimerRef.current = null;
    }, 240);
  };

  const handleSwitchPeriod = async (periodId: string) => {
    try {
      await budgetService.setActivePeriod(periodId);
      await loadWorkspace();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal berpindah periode');
    }
  };

  const handleToggleTheme = async () => {
    triggerLightHaptic();
    const next: 'light' | 'dark' = themeMode === 'dark' ? 'light' : 'dark';
    setThemeMode(next);
    applyThemeClass(next);
    try {
      await budgetService.setSetting('theme_mode', next);
    } catch {
      showToast('Gagal menyimpan preferensi tema');
    }
  };

  const handleReplayTour = () => {
    setActiveTab('kantong');
    setTourStep(1);
    setTourOpen(true);
  };

  const handleTourStepChange = (next: number) => {
    setTourStep(next);
    if (next === 3) setActiveTab('laporan');
    else if (next === 4) setActiveTab('pengaturan');
    else setActiveTab('kantong');
  };

  const handleFinishTour = async () => {
    setTourOpen(false);
    try {
      await budgetService.setSetting('has_seen_tour', '1');
    } catch {
      // non-fatal preference error
    }
  };

  const handleSoftDeleteTransaction = async (tx: TransactionListItem) => {
    try {
      await budgetService.softDeleteWithUndo(tx.id);
      await loadWorkspace();
      showToast('Transaksi dihapus', {
        actionLabel: 'Urungkan',
        durationMs: 4200,
        onAction: async () => {
          try {
            await budgetService.undoDeleteTransaction(tx.id);
            await loadWorkspace('Transaksi dikembalikan');
          } catch {
            showToast('Gagal mengembalikan transaksi');
          }
        },
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus transaksi');
    }
  };

  const handleExportExcel = async () => {
    if (!dashboard) return;
    triggerLightHaptic();
    try {
      const { excelExportService } = await import('../services/excelExportService');
      const fileName = await excelExportService.exportActiveMonthExcel(dashboard.period.id);
      showToast(`Laporan Excel siap: ${fileName} 📊`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengekspor laporan Excel');
    }
  };

  return {
    splashDone,
    dbReady,
    initError,
    onboardingDone,
    activeTab,
    tabTransitioning,
    themeMode,
    isDummyData,
    periods,
    dashboard,
    showReallocateTip,
    refreshTick,
    quickAddOpen,
    tourOpen,
    tourStep,
    toast,
    setQuickAddOpen,
    setShowReallocateTip,
    dismissToast: () => setToast(null),
    loadWorkspace,
    handleSplashComplete,
    handleOnboardingCompleted,
    handleSwitchTab,
    handleSwitchPeriod,
    handleToggleTheme,
    handleReplayTour,
    handleTourStepChange,
    handleFinishTour,
    handleSoftDeleteTransaction,
    handleExportExcel,
  };
}
