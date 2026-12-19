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

  // 4. Tab Pengaturan (1-Layar) -> Data Locked & no FAB
  await page.getByRole('button', { name: 'Pengaturan', exact: true }).click();
  await expect(page.getByText('Data Locked')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tambah Transaksi' })).toHaveCount(0);

  // 5. Laporan -> Peta Uang, Skor 91 Sehat, Tren 6 Bulan, Ekspor 3 Format
  await page.getByRole('button', { name: /Laporan/i }).click();
  await expect(page.getByText('PETA PENGGUNAAN UANG')).toBeVisible();
  await expect(page.getByText('Skor Kesehatan Keuangan')).toBeVisible();
  await expect(page.getByText('Sehat', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Pengaturan', exact: true }).first().click();

  // 6. Aplikasi & Data -> Floating Glass + Dark Mode + Impor Excel + Hapus Semua Data
  await page.getByRole('button', { name: /Aplikasi & Data/i }).click();
  await expect(page.getByRole('button', { name: /Impor Data Excel/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /Hapus Semua Data/i })).toBeVisible();

  // Open Impor Data Excel modal -> verify template & upload buttons
  await page.getByRole('button', { name: /Impor Data Excel/i }).click();
  await expect(page.getByText('1. Unduh Template Resmi (.xlsx)')).toBeVisible();
  await expect(page.getByText('2. Pilih File Excel untuk Diimpor')).toBeVisible();
  await page.getByRole('button', { name: 'Tutup' }).click();

  // Open Hapus Semua Data modal -> confirmation button disabled until checkbox ticked
  await page.getByRole('button', { name: /Hapus Semua Data/i }).click();
  const confirmBtn = page.getByRole('button', { name: 'Konfirmasi Hapus Semua Data' });
  await expect(confirmBtn).toBeDisabled();
  await page.getByRole('checkbox').check();
  await expect(confirmBtn).toBeEnabled();
  await page.getByRole('button', { name: 'Batal' }).click();

  await page.getByRole('button', { name: /Gaya Navigasi/i }).click();
  await page.getByText('Floating Glass').click();
  await page.getByRole('switch', { name: /Mode Tampilan/i }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);

  expect(errors).toEqual([]);
});
