import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import App from './App';
import { resetDatabaseForTesting } from './db/database';

describe('Saku Bebas v3.0 End-to-End UI/UX Flows', () => {
  beforeEach(async () => {
    await resetDatabaseForTesting();
    document.documentElement.classList.remove('dark');
  });

  it('completes full v3.0 journey: Splash -> Onboarding -> Tour -> Hero -> QuickAdd -> Transaksi & Undo -> Pengaturan (Laporan, Aplikasi & Data, Dark Mode)', async () => {
    render(<App />);

    // 1. Splash screen with official v3.1 logo
    expect(screen.getByAltText('Saku Bebas')).toBeInTheDocument();
    expect(screen.getByText('Atur uang, tanpa kaku')).toBeInTheDocument();

    // 2. Onboarding Step 1 -> Step 2 -> Step 3
    await waitFor(
      () => {
        expect(screen.getByText('Berapa pemasukan bulananmu?')).toBeInTheDocument();
      },
      { timeout: 3000 },
    );

    fireEvent.click(screen.getByRole('button', { name: 'Lanjut Pilih Formula' }));
    expect(await screen.findByText('Pilih template kantongmu')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Lihat Preview & Terapkan' }));
    expect(await screen.findByText('Preview Kantong')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Selesai & Mulai Pakai' }));

    // 3. Spotlight App Tour 1..4
    expect(await screen.findByText('APP TOUR • 1 / 4')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Lewati' }));

    // 4. Tab Kantong: Hero Card Emerald + expand/auto-collapse
    expect(await screen.findByText('Sisa Uang Bulan Ini')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Buka rincian Hero' }));
    expect(screen.getByText('Pemasukan Bulanan')).toBeInTheDocument();

    // 5. Tambah Transaksi (+250rb)
    fireEvent.click(screen.getByRole('button', { name: 'Tambah Transaksi' }));
    expect(await screen.findByText('Pengeluaran')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '+250rb' }));
    fireEvent.change(screen.getByPlaceholderText(/Contoh: Makan siang/i), {
      target: { value: 'Makan siang tim' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan Transaksi' }));

    await waitFor(() => {
      expect(screen.queryByText('Simpan Transaksi')).not.toBeInTheDocument();
    });

    // 6. Tab Transaksi -> visible + Delete with slide-out + Undo ("Urungkan")
    fireEvent.click(screen.getByRole('button', { name: 'Transaksi' }));
    expect(await screen.findByText('Makan siang tim', {}, { timeout: 2000 })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Hapus transaksi Makan siang tim/i }));

    const undoBtn = await screen.findByRole('button', { name: 'Urungkan' }, { timeout: 2000 });
    await waitFor(() => {
      expect(screen.queryByText('Makan siang tim')).not.toBeInTheDocument();
    });
    fireEvent.click(undoBtn);
    expect(await screen.findByText('Makan siang tim')).toBeInTheDocument();

    // 7. Tab Pengaturan (1-Layar) -> FAB hidden + Sub-halaman Laporan + Aplikasi & Data (Dark Mode & Gaya Navigasi)
    fireEvent.click(screen.getByRole('button', { name: 'Pengaturan' }));
    expect(await screen.findByText('Data Locked')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tambah Transaksi' })).not.toBeInTheDocument();

    // Open Laporan sub-page
    fireEvent.click(screen.getByRole('button', { name: /Laporan/i }));
    expect(await screen.findByText('PETA PENGGUNAAN UANG')).toBeInTheDocument();
    expect(screen.getByText('ANALISIS KEUANGAN')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ekspor Laporan/i })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Pengaturan' })[0]);

    // Open Aplikasi & Data -> toggle Dark Mode & switch Gaya Navigasi to Floating Glass
    fireEvent.click(screen.getByRole('button', { name: /Aplikasi & Data/i }));
    expect(await screen.findByText('Lihat Panduan Penggunaan')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('switch', { name: /Mode Tampilan/i }));
    await waitFor(() => {
      expect(document.documentElement.classList.contains('dark')).toBe(true);
    });

    fireEvent.click(screen.getByRole('button', { name: /Gaya Navigasi/i }));
    fireEvent.click(await screen.findByText('Floating Glass'));
    expect(await screen.findByText(/Gaya navigasi diubah ke Floating Glass/i)).toBeInTheDocument();
  }, 15_000);
});
