# SakuBebas — Atur uang, tanpa kaku

Aplikasi manajemen anggaran pribadi **Offline-First** berbasis **Ionic React + TypeScript + Tailwind CSS + Capacitor + SQLite (11 tabel)** yang dirancang mobile-first (baseline 360 dp Xiaomi Redmi 13C) dengan dukungan Web PWA dan Android Native.

## Fitur Utama

- **Onboarding 3 Langkah Berbasis Riset**: Plafon bulanan (siklus tetap 1–31 + opsi penghasilan tidak tetap), 3 Starter Pack (*50/30/20 Warren & Tyagi*, *Pay-Yourself-First OJK 40/30/20/10*, dan *Custom Mental Budgeting*), modal info riset `(i)`, serta edit inline sebelum mulai.
- **Tab Kantong**: Hero Summary Card dengan mood dompet dinamis, 4 state kartu visual (*Target tercapai* emerald, *Normal*, *Warning ≥80%*, *Over-budget* + tombol **Tutup Selisih / Reallocate**), *Guided Empty State*, dan **Salin Bulan Baru 1-Klik**.
- **Catat Cepat (`+`)**: Pengeluaran dengan *quick chips*, **Tambah Kategori Inline**, **Pemasukan / Bonus** tanpa mengubah plafon kantong, serta **Tag Bebas (`#`)**.
- **Tab Laporan & Export Excel**:
  - **Ringkasan**: Arus Kas Aktual, grafik Donat SVG per Sifat Pos, dan Log Geser Jatah (*Reallocate*).
  - **Riwayat**: Pencarian, filter tipe & Tag `#`, serta *Soft-Delete* dengan **Undo Toast 4,2 detik**.
  - **Export Excel (`.xlsx`)**: Mengekspor laporan bulan aktif ke 3 sheet berwarna (*Ringkasan*, *Riwayat Transaksi*, *Log Geser Jatah*) 100% offline.
- **Tab Pengaturan Minimalis**: Plafon Bulanan, Kantong & Arsip (*soft-archive*), Starter Pack, Mode Gelap/Terang, Backup & Restore JSON (`schema_version: 1`), Data Dummy & Reset, serta Panduan Aplikasi (*App Tour* 4 langkah).

## Menjalankan Proyek

```bash
# Install dependensi
npm install --legacy-peer-deps

# Jalankan dev server Web/PWA
npm run dev

# Lint, Type-check & Unit/UI Tests (28 test)
npm run lint
npm run test:unit

# Build produksi & sinkronisasi Android
npm run build
npx cap sync android
```

---

Developed by [Nura](https://www.linkedin.com/in/muhammad-irfansyahfalah/)
