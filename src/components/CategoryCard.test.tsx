import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { CategoryDashboardItem } from '../types/budget';

import { CategoryCard } from './CategoryCard';

const baseCategory: CategoryDashboardItem = {
  id: 'cat-1',
  name: 'Tabungan & Investasi',
  icon: 'piggy',
  color_hex: '#10B981',
  bucket_nature_code: 'SAVINGS',
  bucket_nature_label: 'Simpanan',
  allocated_amount: 1_600_000,
  realloc_in: 0,
  realloc_out: 0,
  effective_budget: 1_600_000,
  total_spent: 1_200_000,
  remaining_balance: 400_000,
  percent_used: 75,
  linked_tx_count: 1,
  status: 'normal',
  sort_order: 1,
};

describe('CategoryCard v3.0 Pocket Card Anatomy', () => {
  it('renders pocket name, kelompok pill, Tersisa nominal, Terpakai & Dialokasikan, and opens detail on click/Enter', () => {
    const onOpenDetail = vi.fn();

    render(<CategoryCard category={baseCategory} onOpenDetail={onOpenDetail} />);

    expect(screen.getByText('Tabungan & Investasi')).toBeInTheDocument();
    expect(screen.getByText('Simpanan')).toBeInTheDocument();
    expect(screen.getByText('Rp 400.000')).toBeInTheDocument();
    expect(screen.getByText('Tersisa')).toBeInTheDocument();
    expect(screen.getByText(/Terpakai/i)).toBeInTheDocument();
    expect(screen.getByText(/Dialokasikan/i)).toBeInTheDocument();

    const card = screen.getByRole('button', { name: /Detail kantong Tabungan & Investasi/i });
    fireEvent.click(card);
    fireEvent.keyDown(card, { key: 'Enter' });
    expect(onOpenDetail).toHaveBeenCalledTimes(2);
    expect(onOpenDetail).toHaveBeenCalledWith(baseCategory);
  });
});
