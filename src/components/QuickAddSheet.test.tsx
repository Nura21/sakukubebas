import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resetDatabaseForTesting } from '../db/database';
import { budgetService } from '../services/budgetService';
import { getPeriodBounds, getPeriodKey, getTodayIsoDate } from '../utils/format';

import { QuickAddSheet } from './QuickAddSheet';

describe('QuickAddSheet v3.0 (Tambah Transaksi & Anti-Saldo-Minus)', () => {
  let periodId = '';

  beforeEach(async () => {
    await resetDatabaseForTesting();
    const period = await budgetService.initPeriod({
      periodKey: '2026-11',
      plannedIncome: 8_000_000,
    });
    periodId = period.id;
  });

  it('accumulates quick chips, creates an inline pocket, enforces anti-saldo-minus, and saves expense', async () => {
    const onClose = vi.fn();
    const onSaved = vi.fn();
    const onErrorToast = vi.fn();

    render(
      <QuickAddSheet
        open={true}
        periodId={periodId}
        periodStartDate="2026-11-01"
        periodEndDate="2026-11-30"
        categories={[]}
        onClose={onClose}
        onSaved={onSaved}
        onErrorToast={onErrorToast}
      />,
    );

    // Quick chips accumulate nominal: +15rb + +50rb = Rp 65.000
    fireEvent.click(screen.getByRole('button', { name: '+15rb' }));
    fireEvent.click(screen.getByRole('button', { name: '+50rb' }));
    expect(screen.getByLabelText('NOMINAL')).toHaveValue('65.000');

    // Create pocket inline without losing entered nominal
    fireEvent.click(screen.getByRole('button', { name: '+ Kantong Baru' }));
    fireEvent.change(screen.getByPlaceholderText('Nama kantong (mis. Hobi)'), {
      target: { value: 'Hobi Sepeda' },
    });
    fireEvent.change(screen.getByPlaceholderText('Alokasi Rp (mis. 500.000)'), {
      target: { value: '50000' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Buat & Pilih/i }));

    expect(await screen.findByText(/Tersisa:/i)).toBeInTheDocument();

    // Anti-saldo-minus: 65.000 > 50.000 must be rejected with clear remaining balance message
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Transaksi' }));
    expect(onErrorToast).toHaveBeenCalledWith(expect.stringMatching(/Tersisa Rp 50\.000/i));
    expect(onSaved).not.toHaveBeenCalled();

    // Lower nominal to 45.000 -> succeeds cleanly
    fireEvent.change(screen.getByLabelText('NOMINAL'), { target: { value: '45000' } });
    fireEvent.change(screen.getByPlaceholderText(/Contoh: Makan siang/i), {
      target: { value: 'Ganti ban dalam' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Transaksi' }));

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith('Pengeluaran Rp 45.000 tersimpan', expect.any(String));
      expect(onClose).toHaveBeenCalled();
    });

    const txs = await budgetService.queryTransactions(periodId);
    expect(txs).toHaveLength(1);
    expect(txs[0].category_name).toBe('Hobi Sepeda');
  });

  it('switches to Pemasukan mode, hides pocket picker, and validates Rp 0', async () => {
    const onSaved = vi.fn();
    render(<QuickAddSheet open={true} periodId={periodId} categories={[]} onClose={vi.fn()} onSaved={onSaved} />);

    fireEvent.click(screen.getByRole('button', { name: 'Simpan Transaksi' }));
    expect(screen.getByText(/Masukkan nominal lebih dari Rp 0/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Pemasukan' }));
    expect(screen.queryByText('Pilih Kantong')).not.toBeInTheDocument();
    expect(screen.getByText(/Sisa Uang Bulan Ini/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '+250rb' }));
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Transaksi' }));

    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith('Pemasukan Rp 250.000 masuk ke Sisa Uang', expect.any(String));
    });
  });

  it('defaults date to today for current month and to the 1st of the month for past months (e.g. 2026-08-01)', () => {
    const todayIso = getTodayIsoDate();
    const currentBounds = getPeriodBounds(getPeriodKey());

    const { rerender } = render(
      <QuickAddSheet
        open={true}
        periodId={periodId}
        periodStartDate={currentBounds.startDate}
        periodEndDate={currentBounds.endDate}
        categories={[]}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    );
    expect(screen.getByLabelText('Tanggal transaksi')).toHaveValue(todayIso);

    // Switching to a past month (August 2026) defaults to 2026-08-01 with calendar bounded to August
    rerender(
      <QuickAddSheet
        open={false}
        periodId={periodId}
        periodStartDate="2026-08-01"
        periodEndDate="2026-08-31"
        categories={[]}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    );
    rerender(
      <QuickAddSheet
        open={true}
        periodId={periodId}
        periodStartDate="2026-08-01"
        periodEndDate="2026-08-31"
        categories={[]}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    );
    const pastDateInput = screen.getByLabelText('Tanggal transaksi');
    expect(pastDateInput).toHaveValue('2026-08-01');
    expect(pastDateInput).toHaveAttribute('min', '2026-08-01');
    expect(pastDateInput).toHaveAttribute('max', '2026-08-31');
  });
});
