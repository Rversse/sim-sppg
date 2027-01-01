# Audit migration PIC category dan OPS Harian dashboard

Tanggal audit: 1 Januari 2027  
Project Supabase: `odtrmvghellmcefdwzfx`  
Repository: `Rversse/sim-sppg`  
Snapshot `main`: `f1618a261927f2ffdeb5787a08d765b3f8293070`

## 1. Consolidate PIC incentive category

### Production-only migration

Metadata produksi mencatat:

- Version: `20261009020112`
- Name: `consolidate_pic_incentive_category`

Source SQL exact tidak ditemukan di folder migration atau riwayat path GitHub.
Pencarian commit pada 9 Oktober menghasilkan enam commit aplikasi dengan pesan
`Consolidate operational PIC incentive category`; seluruh perubahan yang
diperiksa hanya memodifikasi source TypeScript, bukan file SQL:

| Commit | Waktu UTC | File aplikasi |
|---|---|---|
| `50a631aad8afb3e837b356fa899561e3581cbb2c` | 02:00:17 | `src/features/transactions/transaction-service.ts` |
| `7f1a4dc80b408b458ad422da70cf688c581a1c50` | 02:00:14 | `src/features/dashboard/dashboard-service.ts` |
| `35d8f25c0cd72d1487ad29f4ae9d0afe41a9a087` | 02:00:11 | `src/pages/DashboardPage.tsx` |
| `607686fd25586ab20017ad2be8f8899b9c52aa1d` | 02:00:08 | `src/features/report/report-export.ts` |
| `fb520626a620d32c4df117c46152cde0dcf5a66b` | 02:00:05 | `src/pages/ReportsPage.tsx` |
| `797647100dfee4ec9f5147d810bda709b835396e` | 02:00:02 | `src/features/report/reports-service.ts` |

Perubahan service transaksi menggabungkan dua nilai operational type lama
(`school_pic_incentive` dan `kader_incentive`) menjadi
`pic_incentive`. Commit aplikasi tersebut membantu menjelaskan tujuan
konsolidasi, tetapi tidak memuat SQL untuk migration produksi.

### Bukti bentuk schema dan data produksi sekarang

Catalog produksi saat audit menunjukkan:

- Check constraint kategori transaksi mencakup `OPERATIONAL`, bukan kategori
  terpisah untuk insentif PIC sekolah atau Posyandu.
- Check constraint `operational_type` menerima
  `relawan_salary`, `pic_incentive`, `vehicle_rent`, dan `sppg_rent`;
  nilai legacy `school_pic_incentive` dan `kader_incentive` tidak lagi
  termasuk constraint.
- Terdapat 316 transaksi dengan
  `flow_type = operational_disbursement`,
  `category = OPERATIONAL`, dan `operational_type = pic_incentive`.

Source lokal `20261013100300_enable_cihaur_salary_pic_incentive.sql`
merupakan migration produksi lain yang mengubah constraint
`operational_type` ke bentuk yang memakai `pic_incentive` dan menambah
trigger kebijakan tanggal khusus Cihaur. Ia memiliki version/name
`20261013100300_enable_cihaur_salary_pic_incentive` sendiri, tiga hari
setelah migration PIC 9 Oktober; tidak ada bukti untuk menggunakannya sebagai
alias atau source migration `consolidate_pic_incentive_category`.

Source `20261015052657_import_combined_pic_incentive_as_school.sql` dan
migration lokal `20270101000938_distinguish_pic_school_posyandu_maker_duplicates.sql`
juga menangani pemetaan/identitas Maker setelah konsolidasi. Keduanya
mempertahankan `operational_type = pic_incentive`; keduanya tidak membuktikan
SQL migration awal 9 Oktober.

**Kesimpulan PIC:** source SQL `consolidate_pic_incentive_category` belum
ditemukan. Bentuk constraint dan data saat ini cocok dengan konsolidasi satu
tipe PIC, tetapi efek akhir tidak cukup untuk merekonstruksi backfill atau
perubahan database yang dilakukan migration awal.

## 2. Canonicalize OPS Harian dashboard flow

### Production-only migration

Metadata produksi mencatat:

- Version: `20261013133050`
- Name: `canonicalize_ops_harian_dashboard_flow`

Source SQL exact tidak ditemukan di folder migration atau riwayat path
GitHub. Tidak ditemukan file dengan nama yang sama atau commit yang
menambahkan migration tersebut.

### File importer yang mirip tetapi merupakan migration terpisah

Repository utama memiliki:

- Version/name: `20261013132531_map_ops_harian_to_ops_disbursement`
- File:
  `supabase/migrations/20261013132531_map_ops_harian_to_ops_disbursement.sql`
- Blob SHA:
  `e13701af0c71b8fe6038a5faa905fd69ce8cb763`

Source ini mengubah `public.import_maker_transactions`: jenis sumber Maker
`ops_harian` diarahkan ke `flow_type = ops_disbursement` dan
`category = OPS`, dengan target rekening operational mapping. Ia bukan
migration dashboard: file tersebut mendefinisikan ulang importer Maker dan
tidak mendefinisikan ulang `get_dashboard_summary` maupun
`get_dashboard_daily_status`.

File tersebut awalnya ditambahkan sebagai
`20261013202200_map_ops_harian_to_ops_disbursement.sql`, kemudian
diselaraskan dengan production version 13:25:31 melalui rename yang
mempertahankan blob SHA. Ini adalah source provenance untuk migration
`map_ops_harian_to_ops_disbursement`, bukan untuk migration
`canonicalize_ops_harian_dashboard_flow`.

Commit aplikasi
`e29d92871b46d18dbf180f19aa2af82cbf59d552` (13 Oktober 2026
14:18:54 UTC) mengubah Maker importer UI/TypeScript agar default Ops Harian
menggunakan `ops_disbursement`. Commit tersebut juga tidak menyediakan
source SQL dashboard canonicalization.

### Kondisi dashboard production saat audit

Definisi function produksi menunjukkan:

- `get_dashboard_summary` menghitung `flow_type = ops_disbursement` ke
  agregat `operational` dan `operational_disbursement`.
- `get_dashboard_daily_status` mengisi flag `operational` dari transaksi
  `flow_type = ops_disbursement`.

Ini membuktikan kondisi dashboard yang berjalan saat audit. Tidak membuktikan
source SQL atau perubahan intermediate dari migration
`canonicalize_ops_harian_dashboard_flow`.

**Kesimpulan OPS Harian dashboard:** migration 13:30:50 tetap
production-only/source SQL belum ditemukan. Jangan memetakannya ke migration
importer 13:25:31 hanya karena keduanya berkaitan dengan OPS Harian.

## Keputusan rekonsiliasi

1. `consolidate_pic_incentive_category` dan
   `canonicalize_ops_harian_dashboard_flow` tetap
   **production-only/source SQL belum ditemukan**.
2. Pertahankan source lokal lain dengan version/name berbeda sebagai migration
   terpisah; jangan menggunakannya sebagai alias.
3. Jangan merekonstruksi source SQL dari schema, data, atau definisi function
   produksi.
4. Jangan menjalankan `migration repair` atau `supabase db push` untuk
   menyamakan history.

Kedua migration tetap termasuk dalam 52 production-only names yang belum
terpetakan setelah normalisasi.

Audit ini read-only. Tidak ada schema, data, function, policy, privilege,
atau migration history produksi yang diubah.
