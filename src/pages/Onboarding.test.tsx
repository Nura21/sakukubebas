import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resetDatabaseForTesting } from '../db/database';
import { budgetService } from '../services/budgetService';

import { Onboarding } from './Onboarding';

describe('Onboarding & Formula Anggaran v3.0 Flows', () => {
  beforeEach(async () => {
    await resetDatabaseForTesting();
  });

  it('supports irregular income button (Rp 0) + Custom pack skipping directly to empty state', async () => {
    const onCompleted = vi.fn();
    render(<Onboarding onCompleted={onCompleted} />);

    expect(screen.getByText(/Privasi terjaga/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Penghasilan tidak tetap/i }));
    expect(await screen.findByText('Pilih template kantongmu')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Custom (Buat Sendiri)'));
    fireEvent.click(screen.getByRole('button', { name: /Mulai Layar Bersih/i }));

    await waitFor(() => {
      expect(onCompleted).toHaveBeenCalledWith(true);
    });

    const period = await budgetService.getActivePeriod();
    expect(period?.planned_income).toBe(0);
    const dash = await budgetService.getPeriodDashboard(period!.id);
    expect(dash.categories).toHaveLength(0);
  });

  it('allows quick income chip, Research Info (i) modal, and inline editing on Step 3 Preview', async () => {
    const onCompleted = vi.fn();
    render(<Onboarding onCompleted={onCompleted} />);

    fireEvent.click(screen.getByRole('button', { name: '12 jt' }));
    expect(screen.getByLabelText('PEMASUKAN BULANAN')).toHaveValue('12.000.000');

    fireEvent.click(screen.getByRole('button', { name: 'Lanjut Pilih Formula' }));
    expect(await screen.findByText('Pilih template kantongmu')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Info riset Prioritas Tabungan/i }));
    expect(await screen.findByText('Dasar Riset Formula Anggaran')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Lihat Referensi Sumber/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mengerti' }));

    fireEvent.click(screen.getByRole('button', { name: 'Lihat Preview & Terapkan' }));
    expect(await screen.findByText('Preview Kantong')).toBeInTheDocument();

    const firstCatInput = screen.getByLabelText('Nama kategori 1');
    fireEvent.change(firstCatInput, { target: { value: 'Dana Darurat & Emas' } });
    fireEvent.click(screen.getByRole('button', { name: 'Selesai & Mulai Pakai' }));

    await waitFor(() => {
      expect(onCompleted).toHaveBeenCalledWith(true);
    });

    const period = await budgetService.getActivePeriod();
    expect(period?.planned_income).toBe(12_000_000);
    const dash = await budgetService.getPeriodDashboard(period!.id);
    expect(dash.categories.some((c) => c.name === 'Dana Darurat & Emas')).toBe(true);
  });

  it('shows safe back pill (<- Pengaturan) when opened from Pengaturan -> Formula Anggaran', async () => {
    const onBack = vi.fn();
    render(
      <Onboarding
        onCompleted={vi.fn()}
        fromSettings={{
          periodId: 'p1',
          plannedIncome: 8_000_000,
          currentPackId: 'pack_40_30_20_10',
          onBackToSettings: onBack,
          onApplied: vi.fn(),
        }}
      />,
    );

    expect(await screen.findByText('Pilih template kantongmu')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Pengaturan/i }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
