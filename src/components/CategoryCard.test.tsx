import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { CategoryDashboardItem } from '../types/budget';

import { CategoryCard } from './CategoryCard';

const baseCategory: CategoryDashboardItem = {
  id: 'cat-1',
  name: 'Makan & Transport',
  icon: 'utensils',
  color_hex: '#0891B2',
  bucket_nature_code: 'NEEDS',
  bucket_nature_label: 'Kebutuhan Wajib',
  allocated_amount: 2_200_000,
  realloc_in: 0,
  realloc_out: 0,
  effective_budget: 2_200_000,
  total_spent: 1_350_000,
  remaining_balance: 850_000,
  percent_used: 61,
  status: 'normal',
  sort_order: 1,
};

describe('CategoryCard UI/UX states & accessibility', () => {
  it('renders normal state and supports click + keyboard activation to edit', () => {
    const onEdit = vi.fn();
    const onReallocate = vi.fn();

    render(<CategoryCard category={baseCategory} onEdit={onEdit} onReallocate={onReallocate} />);

    expect(screen.getByText('Makan & Transport')).toBeInTheDocument();
    expect(screen.getByText('Rp 850.000')).toBeInTheDocument();
    expect(screen.getByText('Tersisa')).toBeInTheDocument();
    expect(screen.getByText('61%')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tutup Selisih/i })).not.toBeInTheDocument();

    const card = screen.getByRole('button', { name: /Makan & Transport/i });
    fireEvent.click(card);
    fireEvent.keyDown(card, { key: 'Enter' });
    expect(onEdit).toHaveBeenCalledTimes(2);
  });

  it('renders savings_complete (100%) as positive "Target tercapai" instead of warning', () => {
    const savingsCat: CategoryDashboardItem = {
      ...baseCategory,
      id: 'cat-savings',
      name: 'Tabungan & Investasi',
      bucket_nature_code: 'SAVINGS',
      bucket_nature_label: 'Simpanan',
      effective_budget: 1_600_000,
      total_spent: 1_600_000,
      remaining_balance: 0,
      percent_used: 100,
      status: 'savings_complete',
    };

    render(<CategoryCard category={savingsCat} onEdit={vi.fn()} onReallocate={vi.fn()} />);

    expect(screen.getByText('Target tercapai')).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(screen.queryByText('Lewat batas')).not.toBeInTheDocument();
  });

  it('renders over-budget state with "Tutup Selisih" CTA without triggering card edit', () => {
    const onEdit = vi.fn();
    const onReallocate = vi.fn();
    const overCat: CategoryDashboardItem = {
      ...baseCategory,
      id: 'cat-over',
      name: 'Kopi & Nongkrong',
      bucket_nature_code: 'WANTS',
      bucket_nature_label: 'Keinginan',
      effective_budget: 700_000,
      total_spent: 820_000,
      remaining_balance: -120_000,
      percent_used: 117,
      status: 'over',
    };

    render(<CategoryCard category={overCat} onEdit={onEdit} onReallocate={onReallocate} />);

    expect(screen.getByText('-Rp 120.000')).toBeInTheDocument();
    expect(screen.getByText('Lewat batas')).toBeInTheDocument();

    const reallocateBtn = screen.getByRole('button', { name: /Tutup Selisih/i });
    fireEvent.click(reallocateBtn);
    expect(onReallocate).toHaveBeenCalledWith(overCat);
    expect(onEdit).not.toHaveBeenCalled();
  });
});
