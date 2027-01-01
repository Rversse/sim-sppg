# Audit migration Transfer Lainnya

Tanggal audit: 1 Januari 2027  
Project Supabase: `odtrmvghellmcefdwzfx`  
Repository: `Rversse/sim-sppg`  
Snapshot source commit: `bf33588c683b61711e22a07fbc66014fdea453d0`

## Migration yang belum mempunyai source lokal

Metadata produksi mencatat:

| Version produksi | Name produksi | Status |
|---|---|---|
| `20261008035449` | `add_other_income_transactions` | Source SQL belum ditemukan; efeknya kemungkinan tersupersesi. |
| `20261008040403` | `add_standalone_other_income_transaction_flow` | Source SQL belum ditemukan; efeknya kemungkinan tersupersesi. |
| `20261008043226` | `simplify_transfer_lainnya_into_income` | Source tersedia di repository utama dan cocok dengan metadata produksi. |

File lokal untuk migration konsolidasi:

- Path: `supabase/migrations/20261008043226_simplify_transfer_lainnya_into_income.sql`
- Commit yang menambahkan file: `23469a4393a01df0ef5b1b393e03022b2fc781d9`
- Blob SHA: `04075cc3860a1d896545a04861e2d82ef6492223`
- Production version/name: `20261008043226` /
  `simplify_transfer_lainnya_into_income`

Blob pada commit dan file lokal mempunyai SHA yang sama. SQL konsolidasi ini
mengubah `transactions.kitchen_id` menjadi nullable, mempertahankan transaksi
pemasukan melalui flow `income`/kategori `RAB`, menghapus tabel
`public.other_income_transactions`, dan mengganti validator flow agar tidak
membutuhkan flow/table khusus Transfer Lainnya.

## Pemeriksaan produksi read-only

Snapshot catalog produksi menunjukkan:

- Tabel `public.other_income_transactions` tidak ada.
- `transactions.kitchen_id` nullable.
- Check constraint `flow_type` tidak mempunyai flow khusus
  `other_income`; pemasukan memakai flow `income`.
- Check constraint kategori tetap memakai kategori transaksi yang ada, bukan
  kategori khusus Transfer Lainnya.
- `validate_transaction_flow()` memvalidasi pemasukan sebagai
  `flow_type = income`, `category = RAB`, account terisi, tanpa supplier
  maupun destination label.
- Produksi mempunyai transaksi pemasukan dengan `kitchen_id IS NULL`, yang
  sesuai dengan pola Transfer Lainnya tanpa dapur.

Commit aplikasi pada 8 Oktober 2026 juga menunjukkan alur Transfer Lainnya
akhirnya diarahkan menggunakan RAB/income yang sudah ada. Namun commit aplikasi
tersebut tidak menyediakan source SQL dua migration awal yang tercatat
`add_other_income_transactions` dan
`add_standalone_other_income_transaction_flow`.

## Kesimpulan dan batas rekonsiliasi

Bukti migration konsolidasi, catalog produksi, dan transaksi tanpa dapur
mendukung kesimpulan bahwa dua migration awal **kemungkinan telah
disupersesi** oleh `simplify_transfer_lainnya_into_income`. Ini adalah
kesimpulan tentang efek schema saat ini, bukan bukti source SQL kedua migration
awal atau rekonstruksi urutan lengkapnya.

Dua record awal tetap dihitung di antara nama production-only yang belum
terpetakan. Jangan menghapus record, membuat SQL pengganti, menjalankan ulang
migration awal, atau memakai `supabase db push` sebagai cara menyamakan
history. Source SQL dua migration awal harus ditemukan dari artifact historis
yang dapat ditautkan ke version produksi.

Tidak ada schema, data, function, privilege, atau migration history produksi
yang diubah dalam audit ini.
