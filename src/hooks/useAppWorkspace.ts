import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { StatusBar, Style } from '@capacitor/status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { MainTabKey } from '../components/NavigationChrome';
import type { ToastMessage } from '../components/UndoToast';
import type { PengaturanSubView } from '../pages/TabPengaturan';
import { budgetService } from '../services/budgetService';
import type { BudgetPeriod, ExportFormat, NavStyle, PeriodDashboard, TransactionListItem } from '../types/budget';
import { consumeTopBackHandler } from '../utils/backHandlerRegistry';

function triggerLightHaptic(): void {
  if (!Capacitor.isNativePlatform()) return;
  Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
}

async function syncNativeStatusBar(mode: 'light' | 'dark'): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setBackgroundColor({ color: mode === 'dark' ? '#0B0E14' : '#F7F8FA' });
    await StatusBar.setStyle({ style: mode === 'dark' ? Style.Dark : Style.Light });
  } catch {
    // Non-fatal on devices without status bar API support
  }
}

export type TabKey = MainTabKey;

export interface AppWorkspace {
  splashDone: boolean;
  dbReady: boolean;
  initError: string | null;
  onboardingDone: boolean;
  activeTab: TabKey;
  pengaturanSubView: PengaturanSubView;
  themeMode: 'light' | 'dark';
  hideBalances: boolean;
  navStyle: NavStyle;
  heroExpanded: boolean;
  monthSlideDir: 'left' | 'right' | null;
  txFilterCatId: string;
  txSearch: string;
  highlightedTxId: string | null;
  periods: BudgetPeriod[];
  dashboard: PeriodDashboard | null;
  refreshTick: number;
  quickAddOpen: boolean;
  tourOpen: boolean;
  tourStep: number;
  toast: ToastMessage | null;
  setQuickAddOpen: (open: boolean) => void;
  setPengaturanSubView: (view: PengaturanSubView) => void;
  setTxFilterCatId: (catId: string) => void;
  setTxSearch: (q: string) => void;
  toggleHeroExpanded: () => void;
  showToast: (text: string, opts?: { actionLabel?: string; onAction?: () => void; durationMs?: number }) => void;
  dismissToast: () => void;
  loadWorkspace: (toastText?: string, highlightTxId?: string) => Promise<void>;
  handleSplashComplete: () => void;
  handleOnboardingCompleted: (startTour: boolean) => Promise<void>;
  handleSwitchTab: (nextTab: TabKey) => void;
  handleJumpToPocketTransactions: (categoryId: string) => void;
  handleSwitchPeriod: (periodId: string, dir?: 'left' | 'right') => Promise<void>;
  handleToggleTheme: () => Promise<void>;
  handleToggleHideBalances: () => Promise<void>;
  handleChangeNavStyle: (style: NavStyle) => Promise<void>;
  handleReplayTour: () => void;
  handleTourStepChange: (next: number) => void;
  handleFinishTour: () => Promise<void>;
  handleSoftDeleteTransaction: (tx: TransactionListItem) => Promise<void>;
  handleExportReport: (format: ExportFormat) => Promise<void>;
}

export function useAppWorkspace(): AppWorkspace {
  const [splashDone, setSplashDone] = useState(false);
  const [dbReady, setDbReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [onboardingDone, setOnboardingDone] = useState(false);

  const [activeTab, setActiveTab] = useState<TabKey>('kantong');
  const [pengaturanSubView, setPengaturanSubView] = useState<PengaturanSubView>('root');
  const [themeMode, setThemeMode] = useState<'light' | 'dark'>('light');
  const [hideBalances, setHideBalances] = useState(false);
  const [navStyle, setNavStyle] = useState<NavStyle>('classic');
  const [heroExpanded, setHeroExpanded] = useState(false);
  const [monthSlideDir, setMonthSlideDir] = useState<'left' | 'right' | null>(null);

  const [txFilterCatId, setTxFilterCatId] = useState<string>('ALL');
  const [txSearch, setTxSearch] = useState<string>('');
  const [highlightedTxId, setHighlightedTxId] = useState<string | null>(null);

  const [periods, setPeriods] = useState<BudgetPeriod[]>([]);
  const [dashboard, setDashboard] = useState<PeriodDashboard | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(1);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const lastBackPressRef = useRef<number>(0);
  const highlightTimerRef = useRef<number | null>(null);
  const slideTimerRef = useRef<number | null>(null);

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
        durationMs: opts?.durationMs ?? (opts?.actionLabel ? 2400 : 1800),
      });
    },
    [],
  );

  const triggerHighlightTx = useCallback((txId?: string) => {
    if (!txId) return;
    if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current);
    setHighlightedTxId(txId);
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedTxId(null);
      highlightTimerRef.current = null;
    }, 1150);
  }, []);

  const loadWorkspace = useCallback(
    async (toastText?: string, highlightTxId?: string) => {
      const settings = await budgetService.getAllSettings();
      const mode: 'light' | 'dark' = settings.theme_mode === 'dark' ? 'dark' : 'light';
      setThemeMode(mode);
      applyThemeClass(mode);
      setHideBalances(settings.hide_balances === '1');

      const savedNav = settings.nav_style;
      if (savedNav === 'classic' || savedNav === 'floating' || savedNav === 'side') {
        setNavStyle(savedNav);
      }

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

      if (highlightTxId) triggerHighlightTx(highlightTxId);
      if (toastText) showToast(toastText);
    },
    [applyThemeClass, showToast, triggerHighlightTx],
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
      if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current);
      if (slideTimerRef.current !== null) window.clearTimeout(slideTimerRef.current);
    };
  }, [loadWorkspace]);

  // Android hardware / gesture Back button handler
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const listenerPromise = CapacitorApp.addListener('backButton', () => {
      if (consumeTopBackHandler()) return;

      if (tourOpen) {
        setTourOpen(false);
        budgetService.setSetting('has_seen_tour', '1').catch(() => {});
        return;
      }

      if (onboardingDone && activeTab === 'pengaturan' && pengaturanSubView !== 'root') {
        setPengaturanSubView('root');
        return;
      }

      if (onboardingDone && activeTab !== 'kantong') {
        setHeroExpanded(false);
        setActiveTab('kantong');
        return;
      }

      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        CapacitorApp.exitApp();
        return;
      }
      lastBackPressRef.current = now;
      showToast('Tekan sekali lagi untuk keluar dari Saku Bebas', { durationMs: 2000 });
    });

    return () => {
      listenerPromise.then((handle) => handle.remove()).catch(() => {});
    };
  }, [activeTab, pengaturanSubView, onboardingDone, tourOpen, showToast]);

  const handleSplashComplete = useCallback(() => setSplashDone(true), []);

  const handleOnboardingCompleted = async (startTour: boolean) => {
    try {
      await loadWorkspace();
      setActiveTab('kantong');
      setPengaturanSubView('root');
      if (startTour) {
        setTourStep(1);
        setTourOpen(true);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat kantong anggaran');
    }
  };

  /**
   * Matriks Perilaku State UI (Page 10):
   * - Auto-collapse Hero dropdown on tab change
   * - Auto-reset Transaksi filters (txFilterCatId = 'ALL', txSearch = '') whenever tapping Transaksi nav
   * - Reset Pengaturan sub-view to root when tapping Pengaturan nav
   */
  const handleSwitchTab = (nextTab: TabKey) => {
    triggerLightHaptic();
    setHeroExpanded(false);
    // Dismiss lingering toast when switching tabs so it never obstructs the next screen
    setToast(null);

    if (nextTab === 'transaksi') {
      setTxFilterCatId('ALL');
      setTxSearch('');
    }
    if (nextTab === 'pengaturan') {
      setPengaturanSubView('root');
    }
    setActiveTab(nextTab);
  };

  /**
   * Matriks Perilaku State UI (Page 10):
   * Jump from Detail Kantong -> Kelola Transaksi pre-filtered to that pocket.
   */
  const handleJumpToPocketTransactions = (categoryId: string) => {
    triggerLightHaptic();
    setHeroExpanded(false);
    setTxSearch('');
    setTxFilterCatId(categoryId);
    setActiveTab('transaksi');
  };

  const handleSwitchPeriod = async (periodId: string, dir?: 'left' | 'right') => {
    try {
      setHeroExpanded(false);
      // Auto-reset Transaksi filter when changing month (Page 10)
      setTxFilterCatId('ALL');
      setTxSearch('');

      if (dir) {
        if (slideTimerRef.current !== null) window.clearTimeout(slideTimerRef.current);
        setMonthSlideDir(dir);
        slideTimerRef.current = window.setTimeout(() => {
          setMonthSlideDir(null);
          slideTimerRef.current = null;
        }, 310);
      }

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
      showToast('Gagal menyimpan preferensi tampilan');
    }
  };

  const handleToggleHideBalances = async () => {
    triggerLightHaptic();
    const next = !hideBalances;
    setHideBalances(next);
    try {
      await budgetService.setSetting('hide_balances', next ? '1' : '0');
    } catch {
      // non-fatal
    }
  };

  const handleChangeNavStyle = async (style: NavStyle) => {
    triggerLightHaptic();
    setNavStyle(style);
    try {
      await budgetService.setSetting('nav_style', style);
      const label = style === 'classic' ? 'Klasik (Standar)' : style === 'floating' ? 'Floating Glass' : 'Side Edge';
      showToast(`Gaya navigasi diubah ke ${label}`);
    } catch {
      showToast('Gagal menyimpan gaya navigasi');
    }
  };

  const handleReplayTour = () => {
    setPengaturanSubView('root');
    setActiveTab('kantong');
    setTourStep(1);
    setTourOpen(true);
  };

  const handleTourStepChange = (next: number) => {
    setTourStep(next);
    if (next === 3) setActiveTab('transaksi');
    else if (next === 4) {
      setPengaturanSubView('root');
      setActiveTab('pengaturan');
    } else setActiveTab('kantong');
  };

  const handleFinishTour = async () => {
    setTourOpen(false);
    try {
      await budgetService.setSetting('has_seen_tour', '1');
    } catch {
      // non-fatal
    }
  };

  const handleSoftDeleteTransaction = async (tx: TransactionListItem) => {
    try {
      await budgetService.softDeleteWithUndo(tx.id);
      await loadWorkspace();
      showToast('Transaksi dihapus', {
        actionLabel: 'Urungkan',
        durationMs: 2400,
        onAction: async () => {
          try {
            await budgetService.undoDeleteTransaction(tx.id);
            await loadWorkspace('Transaksi dikembalikan', tx.id);
          } catch {
            showToast('Gagal mengembalikan transaksi');
          }
        },
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus transaksi');
    }
  };

  const handleExportReport = async (format: ExportFormat) => {
    if (!dashboard) return;
    triggerLightHaptic();
    try {
      const { reportExportService } = await import('../services/reportExportService');
      const fileName = await reportExportService.exportReport(dashboard.period.id, format);
      const label = format === 'excel' ? 'Excel' : format === 'pdf' ? 'PDF A4' : 'CSV';
      showToast(`Laporan ${label} siap: ${fileName}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengekspor laporan');
    }
  };

  return {
    splashDone,
    dbReady,
    initError,
    onboardingDone,
    activeTab,
    pengaturanSubView,
    themeMode,
    hideBalances,
    navStyle,
    heroExpanded,
    monthSlideDir,
    txFilterCatId,
    txSearch,
    highlightedTxId,
    periods,
    dashboard,
    refreshTick,
    quickAddOpen,
    tourOpen,
    tourStep,
    toast,
    setQuickAddOpen,
    setPengaturanSubView,
    setTxFilterCatId,
    setTxSearch,
    toggleHeroExpanded: () => setHeroExpanded((v) => !v),
    showToast,
    dismissToast: () => setToast(null),
    loadWorkspace,
    handleSplashComplete,
    handleOnboardingCompleted,
    handleSwitchTab,
    handleJumpToPocketTransactions,
    handleSwitchPeriod,
    handleToggleTheme,
    handleToggleHideBalances,
    handleChangeNavStyle,
    handleReplayTour,
    handleTourStepChange,
    handleFinishTour,
    handleSoftDeleteTransaction,
    handleExportReport,
  };
}
