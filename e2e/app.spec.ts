import { expect, test } from '@playwright/test';

test('SakuBebas 360x800 (Redmi 13C) real-browser UI/UX & responsive audit', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');

  // 1. Splash transitions automatically to Onboarding Step 1
  await expect(page.getByText('Berapa plafon anggaran bulananmu?')).toBeVisible({ timeout: 8000 });

  // No horizontal overflow at 360px baseline
  const hasOverflowStep1 = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(hasOverflowStep1).toBe(false);

  await page.getByRole('button', { name: 'Lanjut Pilih Starter Pack' }).click();

  // 2. Onboarding Step 2 & Research Info modal (i)
  await expect(page.getByText('Pilih gaya awal kantongmu')).toBeVisible();
  await page.getByRole('button', { name: /Info riset Seimbang/i }).click();
  await expect(page.getByText('Dasar Riset Starter Pack')).toBeVisible();
  await page.getByRole('button', { name: 'Mengerti' }).click();

  await page.getByRole('button', { name: 'Lihat Preview & Terapkan' }).click();

  // 3. Onboarding Step 3 -> Tab Kantong + App Tour 1/4
  await expect(page.getByText('Preview Kantong')).toBeVisible();
  await page.getByRole('button', { name: 'Selesai & Mulai App Tour' }).click();
  await expect(page.getByText('App Tour • 1 / 4')).toBeVisible();
  await page.getByRole('button', { name: 'Lewati' }).click();

  // 4. Verify Hero Summary Card & 4 categories without horizontal overflow
  await expect(page.getByText('Sisa Anggaran Bulan Ini')).toBeVisible();
  const hasOverflowKantong = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(hasOverflowKantong).toBe(false);

  // 5. Quick Add Expense (+250rb)
  await page.getByRole('button', { name: 'Catat Cepat' }).click();
  await page.getByRole('button', { name: '+250rb' }).click();
  await page.getByPlaceholder('Catatan singkat (opsional)').fill('Belanja uji E2E');
  await page.getByRole('button', { name: 'Simpan Transaksi' }).click();
  await expect(page.getByText('Pengeluaran Rp 250.000 tersimpan')).toBeVisible();

  // 6. Tab Laporan -> Ringkasan Donut + Riwayat + Undo Toast
  await page.getByRole('button', { name: 'Laporan' }).click();
  await expect(page.getByText('Arus Kas Aktual')).toBeVisible();
  await page.getByRole('button', { name: 'Riwayat (1)' }).click();
  await expect(page.getByText('Belanja uji E2E')).toBeVisible();

  // 7. Tab Pengaturan -> FAB hidden + Dark Mode toggle
  await page.getByRole('button', { name: 'Pengaturan' }).click();
  await expect(page.getByText('Plafon Bulanan')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Catat Cepat' })).toHaveCount(0);

  await page.getByRole('switch', { name: /Mode Gelap/i }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);

  // Zero console or uncaught runtime errors across the entire real-browser session
  expect(errors).toEqual([]);
});
