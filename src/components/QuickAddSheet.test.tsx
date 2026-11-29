import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resetDatabaseForTesting } from '../db/database';
import { budgetService } from '../services/budgetService';

import { QuickAddSheet } from './QuickAddSheet';

describe('QuickAddSheet UI/UX interactions', () => {
  let periodId = '';

  beforeEach(async () => {
    await resetDatabaseForTesting();
    const period = await budgetService.initPeriod({
      periodKey: '2026-11',
      plannedIncome: 8_000_000,
    });
    periodId = period.id;
  });

  it('accumulates quick chips, creates an inline category + custom tag, and saves expense', async () => {
    const onClose = vi.fn();
    const onSaved = vi.fn();

    render(
      <QuickAddSheet
        open={true}
        periodId={periodId}
        periodStartDate="2026-11-01"
        periodEndDate="2026-11-30"
        categories={[]}
        onClose={onClose}
        onSaved={onSaved}
      />,
    );

    // Quick chips accumulate nominal: +15rb + +50rb = Rp 65.000
    fireEvent.click(screen.getByRole('button', { name: '+15rb' }));
    fireEvent.click(screen.getByRole('button', { name: '+50rb' }));
    expect(screen.getByLabelText('NOMINAL')).toHaveValue('65.000');

    // Create category inline without losing entered nominal
    fireEvent.click(screen.getByRole('button', { name: '+ Kategori Baru' }));
    fireEvent.change(screen.getByPlaceholderText('Nama (mis. Hobi)'), {
      target: { value: 'Hobi Sepeda' },
    });
    fireEvent.change(screen.getByPlaceholderText('Jatah Rp (mis. 500.000)'), {
      target: { value: '500000' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Buat & Pilih/i }));

    expect(await screen.findByRole('button', { name: 'Hobi Sepeda' })).toBeInTheDocument();

    // Add custom tag inline
    fireEvent.click(screen.getByRole('button', { name: 'Tag' }));
    fireEvent.change(screen.getByPlaceholderText(/Nama tag baru/i), {
      target: { value: 'Gowes Pagi' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Tambah' }));
    expect(await screen.findByRole('button', { name: '#gowes-pagi' })).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Catatan singkat (opsional)'), {
      target: { value: 'Ganti ban dalam' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Transaksi' }));

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith('Pengeluaran Rp 65.000 tersimpan');
      expect(onClose).toHaveBeenCalled();
    });

    const txs = await budgetService.queryTransactions(periodId, { tag: 'gowes-pagi' });
    expect(txs).toHaveLength(1);
    expect(txs[0].category_name).toBe('Hobi Sepeda');
  });

  it('switches to Pemasukan / Bonus mode, hides category picker, and validates Rp 0', async () => {
    const onSaved = vi.fn();
    render(<QuickAddSheet open={true} periodId={periodId} categories={[]} onClose={vi.fn()} onSaved={onSaved} />);

    // Submitting Rp 0 shows validation error
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Transaksi' }));
    expect(screen.getByText(/Masukkan nominal lebih dari Rp 0/i)).toBeInTheDocument();

    // Switch to Pemasukan / Bonus
    fireEvent.click(screen.getByRole('button', { name: 'Pemasukan / Bonus' }));
    expect(screen.queryByText('Pilih Kategori')).not.toBeInTheDocument();
    expect(screen.getByText(/Laporan Pemasukan/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '+250rb' }));
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Transaksi' }));

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith('Pemasukan Rp 250.000 masuk ke Laporan');
    });
  });
});
