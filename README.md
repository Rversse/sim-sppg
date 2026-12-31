<!--
  SIM-SPPG
  Dokumentasi proyek resmi.
-->

<div align="center">
  <img src="fav.svg" width="92" height="92" alt="Logo SIM-SPPG" />

  <h1>SIM-SPPG</h1>
  <p><strong>Sistem Informasi Manajemen Satuan Pelayanan Pemenuhan Gizi</strong></p>
  <p>Kelola operasional dapur, transaksi, pencairan, impor, dan pelaporan dalam satu workspace.</p>
</div>

---

## Tentang proyek

**SIM-SPPG** adalah aplikasi operasional untuk membantu pengelolaan Satuan Pelayanan Pemenuhan Gizi (SPPG). Aplikasi menyatukan data dapur, rekening, transaksi bank, transaksi operasional, impor Maker, pencairan, supplier, kendaraan, perhitungan insentif, serta laporan.

Repository ini bersifat publik untuk transparansi dan pengelolaan kode. Aplikasi menggunakan layanan Supabase yang dikonfigurasi untuk autentikasi, database, fungsi backend, dan sinkronisasi. Repository tidak menyediakan akun, PIN, password, token, maupun kredensial akses.

## Kondisi aplikasi saat ini

**Dokumentasi diperbarui: 1 Januari 2027**  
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

**Role aplikasi aktif:** Admin, Operator, Koperasi, dan Akuntan. Otorisasi ditentukan oleh permission aplikasi serta kebijakan backend Supabase.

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
