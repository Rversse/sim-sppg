# Audit migration Lain-lain OPS dan agregasi netral Arutala

Tanggal audit: 1 Januari 2027  
Project Supabase: `odtrmvghellmcefdwzfx`  
Repository: `Rversse/sim-sppg`  
Snapshot `main`: `fc1fd52c8cabc9b6682d9e44cb1ccd1c449d577d`

## Dua migration produksi-only

Metadata produksi mencatat dua migration yang source SQL-nya belum ditemukan
pada current tree atau riwayat path GitHub kedua repository:

| Version produksi | Name produksi | Source exact |
|---|---|---|
| `20261019094202` | `allow_lain_lain_ops_disbursement` | Tidak ditemukan di SIM-SPPG maupun Maker-Pencairan. |
| `20261019112221` | `restore_neutral_arutala_aggregate_20261019` | Tidak ditemukan di SIM-SPPG maupun Maker-Pencairan. |

## Bukti kondisi importer produksi untuk Lain-lain/OPS

Definisi aktif `public.import_maker_transactions` menunjukkan:

- Jenis sumber `lain_lain` dapat dipetakan ke `flow_type = ops_disbursement`
  dengan `category = OPS`; rule yang dipakai adalah `ops_harian`.
- Mapping Lain-lain/OPS dibatasi ke target role `akuntan` atau `aslap`.
- Baris Lain-lain tetap memerlukan verifikasi manual Admin.
- Kegagalan mapping penerima, bank, nomor rekening, atau target role
  menghentikan impor; baris tidak diam-diam diteruskan.

Ini membuktikan perilaku function produksi saat ini, bukan isi SQL maupun
urutan persis migration `allow_lain_lain_ops_disbursement`.

## Source terkait yang tersedia tetapi bukan alias

Beberapa migration lokal berdekatan dan mempunyai fungsi yang berkaitan, tetapi
scope/version-nya tidak sama dengan dua migration produksi-only di atas:

1. `20261014140322_allow_lain_lain_ops_destination.sql`
   - Production counterpart bernama sama ada pada version `20261014140322`.
   - Source ini sudah ada sebelum migration 19 Oktober dan memperluas alur
     Admin Allow/Block Lain-lain melalui Data Rekening.
   - Karena version dan tujuan deployment-nya berbeda, file ini tidak
     dipasangkan ke `allow_lain_lain_ops_disbursement`.

2. `20261019111740_support_generic_neutral_lain_lain_20261019.sql`
   - Source blob SHA:
     `06f1f3982b37a2cc98d6b537948a4acbd3f416b5`.
   - Mengizinkan jenis sumber Lain-lain pada flow neutral/category
     `LAIN_LAIN`, memakai mapping neutral per dapur, dan memperbarui
     `validate_transaction_flow()`.
   - Source ini cocok dengan migration produksinya sendiri
     `20261019111740_support_generic_neutral_lain_lain_20261019`.
   - Ia tidak memodifikasi fungsi dashboard aggregate dan tidak menjadi
     source untuk `restore_neutral_arutala_aggregate_20261019`.

3. `20261216130000_include_neutral_ops_in_dashboard_arutala_status.sql`
   - File lokal-only yang mengubah `get_dashboard_daily_status` agar transaksi
     neutral GAS dan OPS pada mapping netral Koperasi Arutala menggunakan
     satu status dashboard.
   - Ini adalah perubahan status harian, bukan source dari migration produksi
     19 Oktober dan bukan bukti aggregate summary historis.

4. `20261123194500_restore_ops_real_and_arutala_balance.sql`
   - Migration lokal lain yang mempunyai production counterpart tersendiri.
   - File ini mengubah `get_dashboard_summary`,
     `get_dashboard_daily_status`, validator transaksi, dan pemulihan OPS Real.
   - Definisi di file tersebut menggunakan filter BNI dan nomor rekening
     Koperasi Arutala yang eksplisit; source ini tidak dipetakan ke migration
     19 Oktober.

## Bukti dashboard produksi saat audit

Katalog produksi menunjukkan:

- `get_dashboard_summary` mengakumulasikan transaksi
  `flow_type = neutral` pada rekening bernama Koperasi Arutala ke kolom
  agregat `gas`.
- `get_dashboard_daily_status` menandai status untuk transaksi neutral
  kategori GAS/OPS yang menggunakan rekening Koperasi Arutala dan mapping
  `kitchen_account_rules.flow_type = neutral` untuk dapur tersebut.

Definisi tersebut mengonfirmasi perilaku agregasi/status live saat audit.
Karena migration source 19 Oktober tidak tersedia, audit tidak menyimpulkan
mana perubahan historis yang memperkenalkan atau memulihkan tiap kondisi ini.
Fungsi dapat berubah lagi melalui migration yang lebih baru.

## Timeline source yang dapat dibuktikan

Di antara 11:00–11:40 UTC pada 19 Oktober 2026, commit source yang ditemukan
dan relevan adalah:

- `a23022cd70045c77fa74f26dd48531d3d67d52d4` pada 11:23:09 UTC:
  `Support mapped neutral Lain-lain transactions`.
  Commit ini membawa file `20261019111740_support_generic_neutral_lain_lain_20261019.sql`,
  bukan salah satu dari dua file 19 Oktober yang hilang.

Pencarian riwayat path untuk dua filename produksi-only tidak menemukan
commit yang menambahkan file SQL. Karena itu, tidak ada dasar provenance
untuk memetakan source generic-neutral tersebut ke salah satunya.

## Keputusan rekonsiliasi

1. `allow_lain_lain_ops_disbursement` dan
   `restore_neutral_arutala_aggregate_20261019` tetap
   **production-only/source SQL belum ditemukan**.
2. Pertahankan migration lokal yang berdekatan sebagai source terpisah.
3. Jangan mengganti filename, menggabungkan migration, atau membuat SQL
   pengganti dari function/view produksi yang aktif.
4. Jangan menjalankan `migration repair` atau `supabase db push` untuk
   mengatasi dua gap ini.

Kedua nama tetap termasuk dalam 52 production-only names yang belum
terpetakan setelah normalisasi.

Audit ini read-only. Tidak ada schema, data, function, privilege, atau
migration history produksi yang diubah.
