import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resetDatabaseForTesting } from '../db/database';
import { budgetService } from '../services/budgetService';

import { Onboarding } from './Onboarding';

describe('Onboarding 3-Step UI/UX Flows', () => {
  beforeEach(async () => {
    await resetDatabaseForTesting();
  });

  it('supports irregular income button (Rp 0) + Custom pack skipping directly to empty state', async () => {
    const onCompleted = vi.fn();
    render(<Onboarding onCompleted={onCompleted} />);

    // Privacy banner visible on Step 1
    expect(screen.getByText(/Privasi terjaga/i)).toBeInTheDocument();

    // Irregular income sets plafon to Rp 0 and advances to Step 2
    fireEvent.click(screen.getByRole('button', { name: /Penghasilan tidak tetap/i }));
    expect(await screen.findByText('Pilih gaya awal kantongmu')).toBeInTheDocument();

    // Select Custom (Buat Sendiri) pack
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

  it('allows quick plafon selection, Research Info (i) modal, and inline editing on Step 3 Preview', async () => {
    const onCompleted = vi.fn();
    render(<Onboarding onCompleted={onCompleted} />);

    // Quick chip 12 jt
    fireEvent.click(screen.getByRole('button', { name: '12 jt' }));
    expect(screen.getByLabelText('TARGET PEMASUKAN BULANAN')).toHaveValue('12.000.000');

    fireEvent.click(screen.getByRole('button', { name: 'Lanjut Pilih Starter Pack' }));
    expect(await screen.findByText('Pilih gaya awal kantongmu')).toBeInTheDocument();

    // Open Research Info (i) modal for OJK pack
    fireEvent.click(screen.getByRole('button', { name: /Info riset Prioritas Tabungan/i }));
    expect(await screen.findByText('Dasar Riset Starter Pack')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Lihat Referensi Sumber/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mengerti' }));

    // Go to Step 3 Preview and edit first category name & nominal inline
    fireEvent.click(screen.getByRole('button', { name: 'Lihat Preview & Terapkan' }));
    expect(await screen.findByText('Preview Kantong')).toBeInTheDocument();

    const firstCatInput = screen.getByLabelText('Nama kategori 1');
    fireEvent.change(firstCatInput, { target: { value: 'Dana Darurat & Emas' } });
    fireEvent.click(screen.getByRole('button', { name: 'Selesai & Mulai App Tour' }));

    await waitFor(() => {
      expect(onCompleted).toHaveBeenCalledWith(true);
    });

    const period = await budgetService.getActivePeriod();
    expect(period?.planned_income).toBe(12_000_000);
    const dash = await budgetService.getPeriodDashboard(period!.id);
    expect(dash.categories.some((c) => c.name === 'Dana Darurat & Emas')).toBe(true);
  });
});
