# Audit duplicate migration GAS/OPS dan dashboard summary

Tanggal audit: 1 Januari 2027
Project Supabase: odtrmvghellmcefdwzfx
Repository: Rversse/sim-sppg
Snapshot main: 86598bdad01b76b07b21576a4f473a0cd412a12f

## Catatan production migration history

Dua nama migration berikut masing-masing mempunyai dua record produksi:

| Nama | Version produksi | File lokal saat ini |
|---|---|---|
| split_gas_and_ops_disbursement | 20260922015245, 20260922083800 | 20260922083800_split_gas_and_ops_disbursement.sql |
| dashboard_summary_gas_compatibility | 20260922020138, 20260922090000 | 20260922090000_dashboard_summary_gas_compatibility.sql |

Exact path history tidak menemukan file local source berprefix version lebih
awal:

- 20260922015245_split_gas_and_ops_disbursement.sql
- 20260922020138_dashboard_summary_gas_compatibility.sql

Tidak ditemukan commit yang menambahkan dua exact path tersebut.

## Source lokal yang tersedia

### split_gas_and_ops_disbursement

- File: supabase/migrations/20260922083800_split_gas_and_ops_disbursement.sql
- Blob SHA: fdd7b5b9704c99918862031c2831d6da4a0dadcb
- Commit yang menambahkan file: e5d522e54b8328522129a205b601552ea5536aa8
- Waktu commit: 22 September 2026 01:52:37 UTC
- File path/version cocok dengan record produksi kedua 20260922083800.
- Commit timestamp berada 8 detik sebelum timestamp record produksi pertama
  20260922015245, tetapi file pada commit sudah memakai prefix version
  20260922083800.

Source SQL ini:
- Memperbarui flow constraint untuk menambahkan gas dan ops_disbursement.
- Memperbarui category constraint dan menambah transactions.destination_label.
- Menyalin mapping lama neutral ke flow gas bila mapping gas belum ada.
- Membuat ulang get_dashboard_summary dengan agregat GAS, operational,
  dan real operational yang kompatibel terhadap baris legacy neutral.

### dashboard_summary_gas_compatibility

- File: supabase/migrations/20260922090000_dashboard_summary_gas_compatibility.sql
- Blob SHA: 592db3c16cac698bd51b7e69c6fd63a4efd7f198
- Commit yang menambahkan file: 3d8bcb864bbe8a9048a0d2568d2209a9022f357e
- Waktu commit: 22 September 2026 02:01:45 UTC
- File path/version cocok dengan record produksi kedua 20260922090000.
- Commit timestamp berada 7 detik setelah timestamp record produksi pertama
  20260922020138, tetapi file pada commit memakai prefix version
  20260922090000.

Source SQL ini mengganti get_dashboard_summary dan mempertahankan output
legacy operational (neutral + ops_disbursement) sambil menambahkan
operational_disbursement yang hanya menghitung ops_disbursement.

## Batas atribusi version pertama dan kedua

Bukti yang tersedia memperlihatkan pola berikut:

1. File lokal yang sekarang ada cocok dengan nama/version record kedua
   untuk masing-masing migration.
2. Commit yang menambahkan file tersebut terjadi sangat dekat dengan
   timestamp version record pertama.
3. Repository tidak mempunyai exact path source dengan prefix version pertama.
4. Supabase migration metadata menyimpan version/name, bukan hash byte SQL
   yang dijalankan.

Karena itu, ada kandidat provenance yang kuat bahwa file SQL tersebut
berkaitan dengan deployment awal yang waktunya dekat dengan commit. Namun
filename version kedua dan keberadaan dua record produksi mencegah penetapan
source satu file ke dua record secara pasti. Tidak dapat dipastikan apakah:
- source SQL yang sama dijalankan dua kali dengan version berbeda;
- record pertama berasal dari source/branch lain;
- atau migration kedua berbeda isi tetapi nama sama.

Kesimpulan: file lokal hanya dipertahankan sebagai source candidate yang
cocok dengan filename/version kedua. Record pertama tetap berstatus
duplicate production record/source bytes belum terverifikasi. Jangan
menyatakan satu file sebagai source verified untuk kedua version dan jangan
menghapus salah satu record.

## Perbandingan dengan kondisi produksi saat audit

Current constraint transactions_flow_type_check mengizinkan income,
expense, neutral, ops_disbursement, ops_disbursement_real, dan
operational_disbursement; flow gas tidak lagi menjadi flow aktif. Category
constraint mengizinkan GAS, OPS, REAL_OPS, OPERATIONAL, dan kategori lainnya.

Current get_dashboard_summary telah berkembang lebih jauh dari source
file tahun September:
- gas menjumlahkan transaksi neutral yang rekeningnya bernama Koperasi Arutala.
- ops_real menghitung expense/OPS.
- operational dan operational_disbursement sama-sama membaca
  ops_disbursement.
- sppg_rent masih dikembalikan untuk compatibility dengan flow lama.

Definisi live ini adalah hasil akhir setelah migration-migration berikutnya;
ia tidak membuktikan apakah dua versi source September identik.

## Keputusan rekonsiliasi

1. Pertahankan dua file lokal yang cocok dengan record produksi kedua.
2. Jangan menggandakan file tersebut sebagai migration version pertama.
3. Pertahankan duplicate production records sampai source/version pertama
   dapat dibuktikan dari artifact/backup historis.
4. Jangan melakukan migration repair, mengubah version/name produksi,
   atau menjalankan supabase db push untuk menghapus ambiguitas.

Audit ini read-only. Tidak ada migration SQL, schema, data, function,
constraint, atau migration history produksi yang diubah.
