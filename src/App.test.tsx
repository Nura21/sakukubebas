import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import App from './App';
import { resetDatabaseForTesting } from './db/database';

describe('SakuBebas End-to-End UI/UX Flows', () => {
  beforeEach(async () => {
    await resetDatabaseForTesting();
    document.documentElement.classList.remove('dark');
  });

  it('completes full journey: Splash -> Onboarding -> App Tour 1-4 -> QuickAdd -> Laporan & Undo -> Pengaturan Dark Mode', async () => {
    render(<App />);

    // 1. Splash screen
    expect(screen.getByText('SakuBebas')).toBeInTheDocument();
    expect(screen.getByText('Atur uang, tanpa kaku')).toBeInTheDocument();

    // 2. Onboarding Step 1 -> Step 2 -> Info (i) -> Step 3
    await waitFor(
      () => {
        expect(screen.getByText('Berapa plafon anggaran bulananmu?')).toBeInTheDocument();
      },
      { timeout: 3000 },
    );

    fireEvent.click(screen.getByRole('button', { name: 'Lanjut Pilih Starter Pack' }));
    expect(await screen.findByText('Pilih gaya awal kantongmu')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Info riset Seimbang/i }));
    expect(await screen.findByText('Dasar Riset Starter Pack')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mengerti' }));

    fireEvent.click(screen.getByRole('button', { name: 'Lihat Preview & Terapkan' }));
    expect(await screen.findByText('Preview Kantong')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Selesai & Mulai App Tour' }));

    // 3. Spotlight App Tour steps 1 -> 2 -> 3 -> 4 -> Selesai
    expect(await screen.findByText('App Tour • 1 / 4')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Lanjut' }));
    expect(await screen.findByText('App Tour • 2 / 4')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Lanjut' }));
    expect(await screen.findByText('App Tour • 3 / 4')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Lanjut' }));
    expect(await screen.findByText('App Tour • 4 / 4')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Selesai' }));

    // Switch back to Kantong
    fireEvent.click(screen.getByRole('button', { name: 'Kantong' }));
    expect(await screen.findByText('Sisa Anggaran Bulan Ini', {}, { timeout: 2000 })).toBeInTheDocument();

    // 4. Quick Add Expense with note & tag
    fireEvent.click(screen.getByRole('button', { name: 'Catat Cepat' }));
    expect(await screen.findByText('Pengeluaran')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '+250rb' }));
    fireEvent.click(screen.getByRole('button', { name: '#kantor' }));
    fireEvent.change(screen.getByPlaceholderText('Catatan singkat (opsional)'), {
      target: { value: 'Makan siang tim' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Transaksi' }));

    await waitFor(() => {
      expect(screen.queryByText('Simpan Transaksi')).not.toBeInTheDocument();
    });

    // 5. Tab Laporan -> Ringkasan + Riwayat -> Soft Delete + Undo ("Urungkan")
    fireEvent.click(screen.getByRole('button', { name: 'Laporan' }));
    expect(await screen.findByText('Arus Kas Aktual', {}, { timeout: 2000 })).toBeInTheDocument();
    const riwayatBtn = await screen.findByRole('button', { name: 'Riwayat (1)' });
    fireEvent.click(riwayatBtn);

    expect(await screen.findByText('Makan siang tim', {}, { timeout: 2000 })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Hapus transaksi Makan siang tim/i }));

    // Undo Toast appears and transaction disappears from Riwayat, then restores on "Urungkan"
    const undoBtn = await screen.findByRole('button', { name: 'Urungkan' });
    await waitFor(() => {
      expect(screen.queryByText('Makan siang tim')).not.toBeInTheDocument();
    });
    fireEvent.click(undoBtn);
    expect(await screen.findByText('Makan siang tim')).toBeInTheDocument();

    // 6. Tab Pengaturan -> FAB hidden + Dark Mode switch + Manage Archive modal
    fireEvent.click(screen.getByRole('button', { name: 'Pengaturan' }));
    expect(await screen.findByText('Plafon Bulanan', {}, { timeout: 2000 })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Catat Cepat' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('switch', { name: /Mode Gelap/i }));
    await waitFor(() => {
      expect(document.documentElement.classList.contains('dark')).toBe(true);
    });

    fireEvent.click(screen.getByRole('button', { name: /Kantong & Arsip/i }));
    expect(await screen.findByText('Kategori Aktif (4)')).toBeInTheDocument();
  }, 15_000);

  it('shows Guided Empty State for Custom Starter Pack and supports Copy to Next Month', async () => {
    render(<App />);

    await waitFor(
      () => {
        expect(screen.getByText('Berapa plafon anggaran bulananmu?')).toBeInTheDocument();
      },
      { timeout: 3000 },
    );

    // Lewati skips straight to Custom empty state
    fireEvent.click(screen.getByRole('button', { name: 'Lewati' }));
    expect(await screen.findByText('App Tour • 1 / 4')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Lewati' }));

    // Guided Empty State CTA visible
    expect(screen.getByText('Guided Empty State (Paket Custom)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '+ Buat Kategori Pertama' }));

    // Create first custom category
    fireEvent.change(screen.getByLabelText('Nama Kategori*'), {
      target: { value: 'Dana Liburan' },
    });
    fireEvent.change(screen.getByLabelText('Jatah Bulanan (Rp)*'), {
      target: { value: '1000000' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Kategori' }));

    expect(await screen.findByText('Dana Liburan')).toBeInTheDocument();

    // Copy to Next Month (1-click)
    fireEvent.click(screen.getByRole('button', { name: 'Bulan Baru' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Salin 1 Klik' }));

    await waitFor(() => {
      expect(screen.getByText(/Kantong berhasil disalin/i)).toBeInTheDocument();
    });
  });
});
