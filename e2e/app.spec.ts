import { expect, test } from '@playwright/test';

test('Saku Bebas v3.0 360x800 (Redmi 13C) visual & functional audit', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');

  // 1. Wait for main Kantong tab with 6-month seeded demo data
  await expect(page.getByText('Sisa Uang Bulan Ini')).toBeVisible({ timeout: 8000 });
  await expect(page.getByText('Rp 2.000.000')).toBeVisible();
  // v3.1 Parity: no + Tambah button in Kantong section header
  await expect(page.getByRole('button', { name: '+ Tambah' })).toHaveCount(0);

  // No horizontal overflow at 360px baseline
  const hasOverflowKantong = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(hasOverflowKantong).toBe(false);

  // 2. Expand Hero Card -> shows Terpakai & Pemasukan Bulanan (no Kantong Kosong)
  await page.getByRole('button', { name: 'Buka rincian Hero' }).click();
  await expect(page.getByText('Pemasukan Bulanan')).toBeVisible();

  // 3. Tap pocket card -> Detail Kantong with Amber lock banner
  await page.getByRole('button', { name: /Detail kantong Tabungan/i }).click();
  await expect(page.getByText(/Masih ada 1 transaksi/i)).toBeVisible();

  // Jump to Transaksi pre-filtered to Tabungan
  await page.getByRole('button', { name: 'Kelola Transaksi Kantong' }).click();
  await expect(page.getByText('DAFTAR TRANSAKSI (1)')).toBeVisible();

  // Tap Transaksi nav again -> auto-resets to Semua Transaksi (9 items)
  await page.getByRole('button', { name: 'Transaksi', exact: true }).click();
  await expect(page.getByText('DAFTAR TRANSAKSI (9)')).toBeVisible();

  // Open merged Opsi button -> Edit Transaksi -> update nominal & note -> verify instant update
  await page.getByRole('button', { name: /Opsi transaksi Isi Bensin/i }).click();
  await expect(page.getByRole('button', { name: /Edit Transaksi/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /Hapus Transaksi/i })).toBeVisible();
  await page.getByRole('button', { name: /Edit Transaksi/i }).click();
  await page.getByLabel('Nominal').fill('450000');
  await page.getByLabel('Keterangan').fill('Isi Bensin Revisi');
  await page.getByRole('button', { name: 'Simpan Perubahan' }).click();
  await expect(page.getByText('Isi Bensin Revisi')).toBeVisible();

  // 4. Tab Pengaturan (1-Layar) -> Data Locked & no FAB
  await page.getByRole('button', { name: 'Pengaturan', exact: true }).click();
  await expect(page.getByText('Data Locked')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tambah Transaksi' })).toHaveCount(0);

  // 5. Laporan -> Peta Uang, Skor 91 Sehat, Tren 6 Bulan (no export buttons here)
  await page.getByRole('button', { name: /^Laporan/i }).click();
  await expect(page.getByText('PETA PENGGUNAAN UANG')).toBeVisible();
  await expect(page.getByText('Skor Kesehatan Keuangan')).toBeVisible();
  await expect(page.getByText('Sehat', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /Ekspor Laporan/i })).toHaveCount(0);
  await page.getByRole('button', { name: 'Pengaturan', exact: true }).first().click();

  // 6. Ekspor & Impor Data (directly below Laporan) -> Excel/PDF/CSV + side-by-side Download Template & Impor Laporan
  await page.getByRole('button', { name: /Ekspor & Impor Data/i }).click();
  await expect(page.getByText('Ekspor Laporan Bulan Ini')).toBeVisible();
  await expect(page.getByRole('button', { name: /Excel/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /PDF/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /CSV/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /Download Template/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /Impor Laporan/i })).toBeVisible();
  await page.getByRole('button', { name: 'Pengaturan', exact: true }).first().click();

  // 7. Aplikasi & Data -> Backup & Restore Data (.json) above unified Hapus Data checklist (NO Impor Data Excel here)
  await page.getByRole('button', { name: /Aplikasi & Data/i }).click();
  await expect(page.getByRole('button', { name: /Impor Data Excel/i })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Muat Data Simulasi/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /Backup & Restore Data/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /Hapus Data/i })).toBeVisible();

  // Open Backup & Restore Data modal -> verify Backup & Restore JSON buttons
  await page.getByRole('button', { name: /Backup & Restore Data/i }).click();
  await expect(page.getByRole('button', { name: /Backup Data \(\.json\)/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /Restore Data \(\.json\)/i })).toBeVisible();
  await page.getByRole('button', { name: 'Tutup' }).click();

  // Open unified Hapus Data modal -> verify Tandai Semua + confirmation guard
  await page.getByRole('button', { name: /Hapus Data/i }).click();
  await expect(page.getByText('Bulan Tersedia (6)')).toBeVisible();
  await page.getByRole('button', { name: 'Tandai Semua', exact: true }).click();
  const deleteAllBtn = page.getByRole('button', { name: 'Hapus Semua Data' });
  await expect(deleteAllBtn).toBeDisabled();
  await page.getByRole('checkbox').check();
  await expect(deleteAllBtn).toBeEnabled();
  await page.getByRole('button', { name: 'Batal', exact: true }).click();

  await page.getByRole('button', { name: /Gaya Navigasi/i }).click();
  await page.getByText('Floating Glass').click();
  await page.getByRole('switch', { name: /Mode Tampilan/i }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);

  expect(errors).toEqual([]);
});
