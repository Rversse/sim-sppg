# Audit source migration importer Maker

Tanggal audit: 1 Januari 2027  
Project Supabase: `odtrmvghellmcefdwzfx`  
Repository: `Rversse/sim-sppg`  
Commit snapshot repository: `6767175eb72960dd9b5feff7fb12dd94c40ef2fd`

## Empat migration produksi-only

Metadata produksi mencatat empat migration inti importer Maker yang tidak
memiliki file SQL sumber dengan nama tersebut pada riwayat file yang diperiksa:

| Version produksi | Name produksi | Status source |
|---|---|---|
| `20261013112651` | `import_maker_transactions` | File source SQL tidak ditemukan pada riwayat path exact. |
| `20261013113613` | `enforce_maker_source_amount` | File source SQL tidak ditemukan pada riwayat path exact. |
| `20261013113955` | `harden_maker_batch_duplicates` | File source SQL tidak ditemukan pada riwayat path exact. |
| `20261013114407` | `validate_real_ops_mapping` | File source SQL tidak ditemukan pada riwayat path exact. |

Keempatnya berurutan sebelum checkpoint source berikut yang tersedia di repo:

| Version produksi | Name produksi | Source file lokal |
|---|---|---|
| `20261013115811` | `harden_maker_import_source_integrity` | `supabase/migrations/20261013115811_harden_maker_import_source_integrity.sql` |
| `20261013115953` | `validate_maker_import_header_identity` | `supabase/migrations/20261013115953_validate_maker_import_header_identity.sql` |

Kedua file checkpoint ditambahkan dalam commit:

- Commit: `025b28824860f8d9bafdaeb65f2c508ebb563d05`
- Tanggal commit: 13 Oktober 2026, 12:01:44 UTC
- Blob `harden_maker_import_source_integrity`:
  `8fc0c4361c10f1171953259012802048027aae71`
- Blob `validate_maker_import_header_identity`:
  `d024bd40536eea3880880749db9131d5b5c9f72f`

Kedua source checkpoint cocok dengan version/name metadata produksi dan
menyimpan implementasi importer yang lebih lengkap. Ini membuktikan source
checkpoint tersebut, bukan isi SQL dari empat migration awal.

## Kondisi importer produksi saat audit

Fungsi aktif `public.import_maker_transactions(text, uuid, date, text, jsonb)`
memiliki panjang definisi sekitar 44 KB, berstatus SECURITY DEFINER, dan
menggunakan `search_path = pg_catalog, public, pg_temp`. EXECUTE tersedia
untuk `authenticated` dan `service_role`, tetapi body function mewajibkan
profil pemanggil ber-role Admin sebelum impor dijalankan.

Pemeriksaan definisi fungsi mengonfirmasi bahwa importer saat ini:

- Memvalidasi SHA-256 dari teks sumber terhadap content hash.
- Memeriksa header dapur/tanggal, jumlah baris, nomor baris, dan isi baris
  sumber yang dipasangkan dengan payload.
- Memvalidasi nominal sumber dan nominal payload, termasuk batas integer.
- Mengunci proses per dapur/tanggal dan mencegah batch content hash yang sama
  masuk dua kali.
- Mencocokkan penerima, bank, nomor rekening, dan mapping operasional sebelum
  membuat transaksi.
- Mendeteksi transaksi duplikat yang sudah ada.
- Mengkanonisasi Ops Harian ke flow OPS/Pencairan.
- Mewajibkan verifikasi manual untuk baris Lain-lain.

Tabel `maker_import_batches` dan `maker_import_batch_rows` aktif. Keduanya
mengaktifkan RLS, dengan policy SELECT hanya untuk Admin. `anon` tidak
memiliki akses SELECT/INSERT; `authenticated` hanya memiliki SELECT yang
dibatasi policy Admin, tanpa INSERT/UPDATE langsung. `service_role` memiliki
SELECT/INSERT/UPDATE untuk jalur backend.

`maker_import_batch_rows` menyimpan source line, klasifikasi, data rekening,
status imported/excluded, alasan pengecualian, relasi transaksi, serta
revisi nominal dan audit revisinya. `maker_import_batches` menyimpan content
hash, teks sumber, dapur/tanggal, pembuat, serta ringkasan hasil impor.

## Batas atribusi

Fitur importer saat ini sudah mempunyai source SQL lengkap pada checkpoint
`harden_maker_import_source_integrity`, kemudian diperketat melalui
`validate_maker_import_header_identity` dan migration berikutnya. Namun source
checkpoint tidak dapat dipakai untuk mengklaim bahwa SQL dari empat migration
awal identik, atau bahwa keempatnya dapat digabung menjadi satu migration.

Tidak ditemukan source SQL exact untuk empat nama awal pada riwayat path
GitHub yang diperiksa. Definisi function aktif merupakan kondisi akhir setelah
serangkaian perubahan, bukan arsip seluruh SQL deployment historis.

Keputusan:

1. Empat migration awal tetap berstatus production-only/source SQL belum
   terverifikasi.
2. Dua checkpoint lokal tetap dipertahankan dengan version yang sudah cocok;
   tidak perlu dibuat ulang atau digabung.
3. Jangan merekonstruksi source migration awal dari `pg_get_functiondef`.
4. Jangan menjalankan `migration repair` atau `supabase db push` untuk
   menyamakan history.

Audit dilakukan secara read-only. Tidak ada perubahan schema, data, function,
privilege, atau migration history produksi.
