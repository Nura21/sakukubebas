import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resetDatabaseForTesting } from '../db/database';
import { budgetService } from '../services/budgetService';
import type { CategoryDashboardItem } from '../types/budget';

import { ReallocateModal } from './ReallocateModal';

describe('ReallocateModal UI/UX & guardrails', () => {
  let periodId = '';
  let categories: CategoryDashboardItem[] = [];
  let targetOver: CategoryDashboardItem;

  beforeEach(async () => {
    await resetDatabaseForTesting();
    const period = await budgetService.initPeriod({
      periodKey: '2026-11',
      plannedIncome: 8_000_000,
    });
    periodId = period.id;

    const cDonor = await budgetService.upsertCategory({
      periodId,
      name: 'Makan & Transport',
      allocatedAmount: 850_000,
      bucketNatureCode: 'NEEDS',
    });
    const cZero = await budgetService.upsertCategory({
      periodId,
      name: 'Tabungan Penuh',
      allocatedAmount: 500_000,
      bucketNatureCode: 'SAVINGS',
    });
    const cOver = await budgetService.upsertCategory({
      periodId,
      name: 'Kopi & Nongkrong',
      allocatedAmount: 700_000,
      bucketNatureCode: 'WANTS',
    });

    await budgetService.createTransaction({
      periodId,
      type: 'EXPENSE',
      amount: 500_000,
      categoryId: cZero.id,
    });
    await budgetService.createTransaction({
      periodId,
      type: 'EXPENSE',
      amount: 820_000,
      categoryId: cOver.id,
    });

    const dash = await budgetService.getPeriodDashboard(periodId);
    categories = dash.categories;
    targetOver = categories.find((c) => c.id === cOver.id)!;
    expect(cDonor.id).toBeTruthy();
  });

  it('lists only positive-balance donors, auto-fills deficit, blocks excess, and commits valid shift', async () => {
    const onClose = vi.fn();
    const onSuccess = vi.fn();

    render(
      <ReallocateModal
        open={true}
        periodId={periodId}
        targetCategory={targetOver}
        categories={categories}
        onClose={onClose}
        onSuccess={onSuccess}
      />,
    );

    // Donor with remaining > 0 is shown; Rp 0 category is excluded
    expect(screen.getByText('Makan & Transport')).toBeInTheDocument();
    expect(screen.queryByText('Tabungan Penuh')).not.toBeInTheDocument();

    // Auto-filled with exact deficit 120.000
    const amountInput = screen.getByLabelText('Nominal dipindahkan (Rp)');
    expect(amountInput).toHaveValue('120.000');

    // Attempt to move more than donor's 850.000 -> guardrail error shown
    fireEvent.change(amountInput, { target: { value: '950000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Pindahkan Jatah Sekarang' }));
    expect(screen.getByText(/Maksimal yang dapat diambil/i)).toBeInTheDocument();
    expect(onSuccess).not.toHaveBeenCalled();

    // Valid transfer of 120.000 succeeds
    fireEvent.change(amountInput, { target: { value: '120000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Pindahkan Jatah Sekarang' }));

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledWith('Berhasil geser Rp 120.000 ke Kopi & Nongkrong');
      expect(onClose).toHaveBeenCalled();
    });
  });
});
