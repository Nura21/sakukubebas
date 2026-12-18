# Saku Bebas — Atur uang, tanpa kaku (v3.0)

Aplikasi manajemen anggaran pribadi **Offline-First** (*Data Locked*) berbasis **Ionic React + TypeScript + Tailwind CSS + Capacitor + SQLite** yang dirancang mobile-first (baseline `360×800 dp` Xiaomi Redmi 13C) dengan tema **Money-Vault Emerald** (Light & Dark Mode) serta dukungan Web PWA dan Android/iOS Native.

## Fitur Utama (Visual Spec v3.0)

- **Foundation & Design Tokens**: Tema *Money-Vault Emerald* (`#062C20` / `#0B4331` / `#059669` / `#181B24` / `#F7F8FA` Light / `#0B0E14` Dark), tipografi `Inter` dengan `tabular-nums`, ikon baku Kantong serut `$` & Transaksi receipt `$`, serta animasi mikro 60fps.
- **Onboarding & Formula Anggaran**: Input Pemasukan Bulanan + chip cepat (`5 jt` – `15 jt`), 3 template berbasis riset (*Seimbang 50/30/20*, *Prioritas Tabungan & Cicilan OJK 40/30/20/10*, *Custom*), modal info riset `(i)`, serta tombol batal aman `← Pengaturan` saat dibuka dari Pengaturan.
- **Tab Kantong**: Header bulan + Hero Card *Sisa Uang Bulan Ini* tersemat (*pinned*) dengan rincian dropdown 2 kartu kaca (*Terpakai* & *Pemasukan Bulanan*, *auto-collapse* saat pindah tab/bulan), tanpa *Kantong Kosong* & tanpa *Geser Saldo*.
- **Aturan Akuntansi Ketat**:
  - **Alur Sisa Uang**: `Total Tersisa = (Pemasukan Bulanan + Pemasukan Tambahan) - Total Pengeluaran`.
  - **Anti-Saldo-Minus**: Pengeluaran melebihi sisa kantong diblokir; kantong tersisa `Rp 0` otomatis dikecualikan dari dropdown.
  - **Kunci Berbasis Transaksi**: Hapus kantong dan ubah input `Dialokasikan (Rp)` terkunci otomatis selama kantong masih memiliki transaksi aktif.
  - **Hapus Data FIFO (3 Bulan)**: Menghapus tepat 3 bulan terlama sebelum bulan aktif dengan konfirmasi eksplisit sambil melindungi bulan aktif.
- **Tab Transaksi**: Pencarian *real-time* tanpa kedip/animasi ulang, filter per kantong dengan *auto-reset* saat buka tab/ganti bulan, lompat terfilter dari *Detail Kantong*, animasi *pop* item baru/Undo, dan *slide-out* hapus + Undo Toast.
- **3 Gaya Navigasi**: **Klasik (Standar)**, **Floating Glass** (kapsul kaca melayang + tombol `+` menyatu), dan **Side Edge** (panel tarik kanan + tombol `+` menyatu, tutup otomatis).
- **Pengaturan 1-Layar & Sub-Halaman**: Pengaturan ringkas (Pemasukan Bulanan, Formula Anggaran, Kantong, Laporan, Aplikasi & Data) + *Data Locked*, serta **Laporan & Analisis Keuangan** (Peta Penggunaan Uang tepat 100%, Skor Kesehatan Keuangan, Tren Pengeluaran 6 Bulan interaktif, dan **Ekspor 3 Format**: **ExcelJS `.xlsx`**, **PDF A4 Portrait**, dan **CSV UTF-8 BOM**).

## Menjalankan Proyek

```bash
# Install dependensi
npm install --legacy-peer-deps

# Jalankan dev server Web/PWA
npm run dev

# Lint, Type-check & Unit/UI Tests
npm run lint
npm run test:unit

# Build produksi & sinkronisasi Android
npm run build
npx cap sync android
```

## Auto-Build CI/CD (Android APK & iOS IPA)

Setiap `push` ke branch `main` (atau tag `v*`) otomatis memicu GitHub Actions untuk membangun:
- **Android APK** (`SakuBebas-debug.apk` & `SakuBebas-release-unsigned.apk`) melalui `.github/workflows/build-android.yml`
- **iOS IPA Unsigned** (`SakuBebas-unsigned.ipa`) melalui `.github/workflows/build-ios.yml`

---

Created by [Nura (Muhammad Irfansyahfalah)](https://www.linkedin.com/in/muhammad-irfansyahfalah/)
