import React from 'react';

import { budgetService } from '../services/budgetService';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  backupStatus: string | null;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '', backupStatus: null };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'Terjadi kesalahan yang tidak terduga.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('SakuBebas ErrorBoundary:', error, info.componentStack);
  }

  private handleEmergencyBackup = async () => {
    try {
      const payload = await budgetService.exportBackupJson();
      const fileName = await budgetService.saveAndShareBackup(payload);
      this.setState({ backupStatus: `Backup darurat tersimpan: ${fileName}` });
    } catch {
      this.setState({ backupStatus: 'Gagal mengekspor backup darurat.' });
    }
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        className="min-h-[100dvh] flex flex-col items-center justify-center p-6 text-center"
        style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--ink-primary)' }}
      >
        <div className="sb-card p-6 max-w-[380px] w-full space-y-4">
          <h1 className="text-base font-extrabold">Terjadi Gangguan Tampilan</h1>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            Data anggaranmu tetap aman tersimpan secara lokal di SQLite perangkat. Kamu dapat memuat ulang aplikasi atau
            mengunduh cadangan JSON terlebih dahulu.
          </p>
          {this.state.errorMessage && (
            <pre
              className="text-[10px] text-left p-2.5 rounded-xl overflow-x-auto"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                color: 'var(--ink-secondary)',
              }}
            >
              {this.state.errorMessage}
            </pre>
          )}
          {this.state.backupStatus && (
            <p className="text-xs font-semibold" style={{ color: 'var(--status-savings)' }}>
              {this.state.backupStatus}
            </p>
          )}
          <div className="space-y-2">
            <button type="button" onClick={() => window.location.reload()} className="sb-btn sb-btn-primary w-full">
              Muat Ulang Aplikasi
            </button>
            <button
              type="button"
              onClick={this.handleEmergencyBackup}
              className="sb-btn w-full border"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--ink-primary)',
              }}
            >
              Unduh Backup Darurat (JSON)
            </button>
          </div>
        </div>
      </div>
    );
  }
}
