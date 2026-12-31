<!--
  SIM-SPPG
  Dokumentasi proyek resmi.
-->

<div align="center">
  <img src="fav.svg" width="92" height="92" alt="Logo SIM-SPPG" />

  <h1>SIM-SPPG</h1>
  <p><strong>Sistem Informasi Manajemen Satuan Pelayanan Pemenuhan Gizi</strong></p>
  <p>Kelola operasional dapur, transaksi, pencairan, impor, dan pelaporan dalam satu workspace.</p>

  <p>
    <a href="https://rversse.github.io/sim-sppg/"><strong>BUKA APLIKASI ↗</strong></a>
    &nbsp;·&nbsp;
    <a href="#panduan-menjalankan">Panduan Lokal</a>
    &nbsp;·&nbsp;
    <a href="#modul-aplikasi">Modul</a>
  </p>

  <p>
    <a href="https://github.com/Rversse/sim-sppg/actions/workflows/check.yml"><img alt="CI" src="https://github.com/Rversse/sim-sppg/actions/workflows/check.yml/badge.svg?branch=main" /></a>
    <a href="https://github.com/Rversse/sim-sppg/actions/workflows/deploy.yml"><img alt="GitHub Pages" src="https://github.com/Rversse/sim-sppg/actions/workflows/deploy.yml/badge.svg?branch=main" /></a>
    <img alt="React 19" src="https://img.shields.io/badge/React-19-20232A?logo=react&logoColor=61DAFB" />
    <img alt="TypeScript 6" src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white" />
    <img alt="Vite 8" src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" />
    <img alt="Supabase" src="https://img.shields.io/badge/Supabase-PostgreSQL-3FCF8E?logo=supabase&logoColor=white" />
  </p>
</div>

---

## Tentang proyek

**SIM-SPPG** adalah aplikasi operasional untuk membantu pengelolaan Satuan Pelayanan Pemenuhan Gizi (SPPG). Aplikasi menyatukan data dapur, rekening, transaksi bank, transaksi operasional, impor Maker, pencairan, supplier, kendaraan, perhitungan insentif, serta laporan.

Repository ini bersifat publik untuk transparansi dan pengelolaan kode. Aplikasi menggunakan layanan Supabase yang dikonfigurasi untuk autentikasi, database, fungsi backend, dan sinkronisasi. Repository tidak menyediakan akun, PIN, password, token, maupun kredensial akses.

<p align="center">
  <img src="https://img.shields.io/badge/Status-Aktif%20Dikembangkan-16a34a?style=flat-square" alt="Status aktif dikembangkan" />
  <img src="https://img.shields.io/badge/Frontend-GitHub%20Pages-222222?style=flat-square&logo=github" alt="Frontend GitHub Pages" />
  <img src="https://img.shields.io/badge/Backend-Supabase-3fcf8e?style=flat-square&logo=supabase" alt="Backend Supabase" />
</p>

## Kondisi aplikasi saat ini

**Dokumentasi diperbarui: 31 Desember 2026**  
Informasi di bawah merangkum implementasi yang terlihat pada branch `main`; ketersediaan fitur tetap mengikuti konfigurasi backend dan hak akses akun.

- Dashboard operasional dengan ringkasan, filter periode, dan filter dapur.
- Master data dapur, rekening, supplier, serta kendaraan.
- Ledger Transaksi Bank untuk mutasi, saldo, transfer, koreksi, dan ekspor.
- Input transaksi RAB / Real sesuai role dan alur operasional.
- Import Maker dengan validasi, pemeriksaan duplikat, keputusan manual, batch, dan jejak audit.
- Modul Pencairan terintegrasi dalam navigasi SIM-SPPG untuk pengguna yang berwenang.
- Laporan operasional, laporan KPM, dan perhitungan alokasi insentif.
- Login terpisah berdasarkan role, termasuk pemilihan dapur untuk akun Akuntan.
- Pembatasan sesi dan mekanisme pemulihan login sesuai implementasi autentikasi.

**Role aplikasi yang aktif:** Admin, Operator, Koperasi, dan Akuntan. Role Viewer tidak lagi didukung oleh frontend aplikasi. Istilah Guest yang mungkin masih ditemukan pada migration atau snapshot database merupakan jejak historis kebijakan backend, bukan role aktif pada login/navigasi aplikasi.

## Modul aplikasi

| Area | Modul | Fungsi utama |
| --- | --- | --- |
| **Ringkasan** | Dashboard | Ringkasan transaksi dan realisasi, status operasional, aktivitas, serta filter periode/dapur. |
| **Master Data** | Data Dapur | Identitas, PIC, yayasan, alamat, penerima operasional, dan status dapur. |
|  | Data Rekening | Rekening, saldo awal, rekening tujuan, dan mapping rekening per dapur. |
|  | Data Supplier | Profil supplier, kontak, alamat, kategori produk, dan rekening terkait. |
|  | Data Kendaraan | Identitas kendaraan, nomor polisi, masa berlaku dokumen, dan notifikasi. |
| **Transaksi** | Transaksi Bank | Mutasi rekening, transfer masuk/keluar, biaya admin, koreksi, riwayat, dan ekspor Excel. |
|  | Input RAB / Real | Pencatatan transaksi sesuai hak akses. |
|  | Belanja Harian Real | Input nominal harian oleh Koperasi, riwayat milik akun, dan koreksi sesuai aturan aplikasi. |
|  | Import Maker | Parsing, pencocokan rekening, validasi, pemeriksaan duplikat, konfirmasi batch, dan audit sumber. |
| **Pencairan** | Maker-Pencairan | Workspace pencairan, Operasional Real, Riwayat, dan Admin Panel sesuai permission. |
| **Laporan** | Laporan Operasional | Rekap transaksi dan operasional berdasarkan periode, termasuk ekspor dan cetak. |
|  | Laporan KPM | Riwayat dan ringkasan KPM sesuai akses yang diberikan. |
|  | Simulasi Insentif | Perhitungan alokasi insentif per dapur berdasarkan konfigurasi persentase. |

### Alur dan aturan penting

#### Import Maker

Data Maker diproses menjadi draft transaksi yang dapat diperiksa sebelum disimpan. Alur mencakup identifikasi tanggal dan dapur, parsing kategori transaksi, pencocokan penerima/bank/rekening, validasi nominal, keputusan untuk baris tertentu, pemeriksaan duplikat, dan penyimpanan jejak audit batch.

**Pemisahan GAS dan OPS HARIAN:** kategori dan catatan transaksi mengikuti identitas sumber serta aturan mapping yang berlaku. Catatan kosong tidak boleh otomatis diubah menjadi teks kategori lain. Secara khusus, catatan OPS HARIAN Arutala harus tetap mempertahankan isi sumber; transaksi OPS tidak boleh tercampur sebagai GAS hanya karena catatannya kosong.

#### Belanja Harian Real

Role Koperasi diarahkan ke menu **Belanja Harian Real**. Pengguna dapat memasukkan nominal sesuai dapur dan tanggal, melihat transaksi milik akunnya, serta melakukan koreksi atau penghapusan sesuai kebijakan backend.

#### Modul Pencairan

Modul Pencairan tersedia di dalam navigasi utama, bukan sebagai embedded website. Akses menu mengikuti permission. Akuntan mendapatkan ruang kerja pencairan sesuai dapur yang dipilih; menu Admin Panel dibatasi untuk Admin.

#### Perhitungan insentif

Modul menghitung alokasi berdasarkan persentase yang dikonfigurasi per dapur dan periode. Perubahan formula, persentase, sumber RAB, atau aturan pembulatan harus ditinjau sebagai perubahan bisnis dan dilengkapi pengujian.

#### Pemisahan pencatatan

SIM-SPPG memiliki dua domain data yang tidak boleh disamakan:

- **Transaksi Bank** mencatat saldo dan mutasi rekening, termasuk transfer serta biaya admin.
- **Transaksi operasional** mencatat RAB, GAS, OPS, pencairan operasional, dan kategori program lainnya.

Saldo rekening bukan sinonim total realisasi belanja atau pencairan pada dashboard.

### Aplikasi pendamping

Untuk pengguna yang memiliki akses terkait, aplikasi pendamping berikut tetap merupakan layanan terpisah:

- [Maker-Pencairan](https://rversse.github.io/maker-pencairan/)
- [Pencairan-Gen](https://rversse.github.io/catatan-pencairan-gen/)

Keduanya bukan bundle atau route yang di-host dari repository SIM-SPPG ini. Tautan aplikasi pendamping tidak menggantikan pemeriksaan permission di aplikasi utama.

## Hak akses

| Role aktif | Ruang lingkup akses |
| --- | --- |
| **Admin** | Akses seluruh modul dan fungsi administrasi sesuai permission aplikasi/backend. |
| **Operator** | Dashboard, Data Dapur, Supplier, Kendaraan, Transaksi Bank, dan fungsi operasional yang secara eksplisit diizinkan. |
| **Koperasi** | Belanja Harian Real dan transaksi milik akun sesuai aturan backend. |
| **Akuntan** | Modul Pencairan sesuai dapur/identitas akun; tidak mendapat akses ke modul operasional utama. |

Route frontend dilindungi oleh `ProtectedRoute` dan `RoleRoute`; aksi juga menggunakan permission. Pembatasan UI bukan pengganti keamanan database. Kebijakan Supabase RLS, RPC, dan Edge Function tetap menjadi lapisan otorisasi backend.

> **Catatan keamanan:** README tidak memuat kredensial, PIN, password, token, atau data produksi. Variabel dengan prefix `VITE_` masuk ke bundle browser dan tidak boleh berisi secret server-side.

## Teknologi

| Lapisan | Teknologi |
| --- | --- |
| UI | React 19, TypeScript 6 |
| Build | Vite 8 |
| Styling | Tailwind CSS 4 dan CSS modular |
| Routing | React Router 7 |
| UI primitives | Base UI, Lucide React |
| Backend | Supabase Auth, Edge Functions, PostgreSQL |
| Ekspor | ExcelJS |
| Quality checks | ESLint, Node.js test runner, TypeScript |
| Hosting | GitHub Pages melalui GitHub Actions |

## Panduan menjalankan

### Prasyarat

- Node.js **24** (versi yang digunakan workflow CI).
- npm.
- Akses ke proyek Supabase SIM-SPPG yang sesuai.

### 1. Clone repository

```bash
git clone https://github.com/Rversse/sim-sppg.git
cd sim-sppg
npm ci
```

### 2. Konfigurasi environment

Buat file `.env.local` di root:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
```

Ganti placeholder dengan konfigurasi proyek. Jangan commit file environment, PIN, token, atau secret.

Variabel `VITE_*` dapat dibaca browser. Gunakan publishable/anon key yang memang dirancang untuk client dan lindungi data melalui RLS. **Jangan pernah memasukkan `service_role` key atau secret backend ke variabel `VITE_*`.**

### 3. Jalankan aplikasi

```bash
npm run dev
```

Buka alamat lokal yang ditampilkan Vite. Base path produksi dikonfigurasi ke `/sim-sppg/` untuk GitHub Pages.

## Perintah pengembangan

| Perintah | Kegunaan |
| --- | --- |
| `npm run dev` | Development server. |
| `npm run lint` | Pemeriksaan ESLint. |
| `npm test` | Menjalankan unit test Node.js. |
| `npm run build` | TypeScript check dan production build. |
| `npm run preview` | Preview hasil build. |
| `npm run check` | Lint, test, dan production build secara berurutan. |

Jalankan pemeriksaan sebelum mengirim perubahan:

```bash
npm ci
npm run check
```

## Struktur repository

```text
.
├── .github/workflows/       # CI dan deployment GitHub Pages
├── docs/                    # Catatan audit dan dokumentasi teknis
├── public/                  # Aset publik
├── src/
│   ├── app/                 # App shell, router, lazy loading
│   ├── components/ui/       # Komponen UI bersama
│   ├── features/            # Auth, bank, dashboard, Maker, dan domain fitur
│   ├── lib/                 # Supabase client dan helper lintas fitur
│   ├── pages/               # Halaman aplikasi
│   └── styles/              # CSS global, halaman, dan responsive layer
├── supabase/
│   ├── functions/           # Supabase Edge Functions
│   ├── migrations/          # Riwayat perubahan database
│   └── baseline/            # Snapshot schema untuk referensi
├── tests/                   # Unit tests
├── index.html
├── package.json
└── vite.config.ts
```

## Tampilan responsif

Layout memiliki aturan untuk desktop, tablet, ponsel, dan layar foldable. Penyesuaian mencakup navigasi, dashboard, tabel, form, importer, modal, date picker, notifikasi, safe area, serta orientasi landscape.

Tabel lebar menggunakan area scroll horizontal agar tidak memaksa seluruh halaman melebar. CSS responsif membantu adaptasi layout, tetapi bukan klaim bahwa seluruh kombinasi perangkat fisik/browser telah diuji manual.

## CI dan deployment

GitHub Actions menjalankan workflow berikut:

1. **Check SIM-SPPG** — berjalan pada pull request dan push ke `main`; memasang dependency, menghasilkan laporan audit dependency, lalu menjalankan `npm run check`.
2. **Deploy SIM-SPPG to GitHub Pages** — berjalan pada push ke `main` atau secara manual; memeriksa aplikasi, menyiapkan SPA fallback, lalu memublikasikan hasil build ke GitHub Pages.

Repository Actions Variables yang dibutuhkan:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

**URL produksi:** [https://rversse.github.io/sim-sppg/](https://rversse.github.io/sim-sppg/)

## Batas integritas data

Ketika mengubah aplikasi, pertahankan hal-hal berikut:

- Ledger Transaksi Bank dan transaksi operasional merupakan domain pencatatan yang berbeda.
- Saldo rekening dihitung dari saldo awal dan mutasi yang relevan, bukan dari total laporan operasional.
- Kategori, flow, rekening, dan tujuan transaksi harus konsisten dengan sumber dan mapping.
- Catatan impor harus mempertahankan makna catatan sumber; jangan menambahkan fallback yang mengubah arti transaksi.
- Batch impor dan baris sumber harus menjaga metadata audit, termasuk identitas sumber, nomor baris, nominal, status, dan alasan pengecualian.
- Perubahan transaksi, mapping, saldo, laporan, role, permission, RPC, RLS, Edge Function, atau migration memerlukan pemeriksaan lintas frontend dan backend.
- Jangan mengubah schema atau data produksi sebagai efek samping perubahan UI.
- Migration historis adalah catatan perubahan; jangan menghapus atau menulis ulang migration hanya karena objek database saat ini berubah.

## Kontribusi dan pemeliharaan

1. Telusuri halaman, service, permission, test, dan migration yang berkaitan sebelum mengubah kode.
2. Pertahankan kontrak data dan aturan bisnis yang sudah berjalan.
3. Hapus kode hanya setelah semua referensi statis, pemanggilan dinamis, route, import, dan integrasi runtime diperiksa.
4. Hindari selector global bila aturan cukup ditempatkan pada komponen pemiliknya.
5. Tambahkan atau perbarui test untuk perubahan logika.
6. Jalankan `npm run check` dan periksa tampilan responsif sebelum integrasi.

---

<div align="center">
  <p><strong>SIM-SPPG</strong> · Operations · Finance · Reporting</p>
  <sub>Dibangun untuk alur kerja yang jelas, data yang dapat dipertanggungjawabkan, dan pemeliharaan jangka panjang.</sub>
</div>
