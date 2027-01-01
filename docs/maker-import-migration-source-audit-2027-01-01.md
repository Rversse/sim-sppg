# Audit source migration importer Maker

Tanggal audit: 1 Januari 2027  
Project Supabase: `odtrmvghellmcefdwzfx`  
Repository: `Rversse/sim-sppg`  
Commit snapshot repository: `6767175eb72960dd9b5feff7fb12dd94c40ef2fd`

## Empat source migration ditemukan pada Git history historis

Keempat file tidak ada pada tree `main` saat snapshot audit, tetapi ditemukan
sebagai Git blobs pada commit historis SIM-SPPG yang menjadi head workflow
`pull_request` tanggal 13 Oktober 2026. Masing-masing commit hanya mengganti
nama/path file dari versi timestamp awal ke version yang tercatat di metadata
produksi. Blob SHA sebelum dan sesudah rename identik.

| Version produksi | Name produksi | Commit rename | Waktu commit UTC | Blob SHA |
|---|---|---|---|---|
| `20261013112651` | `import_maker_transactions` | `90acd832236e4c48b11592cae1e50f125a061e5c` | 11:28:09 | `8434483e52ddeeffb433ec679e77682560357638` |
| `20261013113613` | `enforce_maker_source_amount` | `a042b15d15b37901a8a1940d46570376395c9c8e` | 11:36:59 | `ea3b8413b183aca1090c2bc397e1bdd31ba4c7c1` |
| `20261013113955` | `harden_maker_batch_duplicates` | `ff4162278d3d03f87758bbb1c26b34c4be5f44fa` | 11:40:40 | `347b87d7bf21ca074393b3b5c741613a0a542ddf` |
| `20261013114407` | `validate_real_ops_mapping` | `581ad8aad9b17d09c21d329574c711c090fc231d` | 11:44:28 | `b00285fb79577b0703fdde711c2482dd3b1e0985` |

### Bukti rename-only

Setiap commit historis di atas melaporkan status file `renamed` dengan nol
penambahan/penghapusan baris. Pemeriksaan blob terhadap file sebelum dan
sesudah rename menghasilkan SHA yang sama untuk keempat pasangan:

| File awal pada commit sebelumnya | File final pada commit rename | Hasil |
|---|---|---|
| `20261013140000_import_maker_transactions.sql` | `20261013112651_import_maker_transactions.sql` | Blob identik |
| `20261013113000_enforce_maker_source_amount.sql` | `20261013113613_enforce_maker_source_amount.sql` | Blob identik |
| `20261013114000_harden_maker_batch_duplicates.sql` | `20261013113955_harden_maker_batch_duplicates.sql` | Blob identik |
| `20261013114500_validate_real_ops_mapping.sql` | `20261013114407_validate_real_ops_mapping.sql` | Blob identik |

Ukuran source final yang ditemukan: 27.716, 1.606, 19.017, dan 19.033 byte
secara berurutan. Commit rename juga cocok dengan version/name production
metadata yang dicatat pada register induk.

**Klasifikasi:** source SQL historis ditemukan dengan provenance Git yang kuat
berdasarkan nama/version, commit rename, dan identitas blob. Ini bukan
verifikasi hash SQL yang dieksekusi di produksi. Keempat commit tidak menjadi
head dari branch aktif yang ditemukan dan keempat file tidak ada pada tree
`main` saat audit. Workflow run yang merekam commit sebagai head PR adalah
`38390435101`, `38391465925`, `38391889095`, dan `38392325868`.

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

## Batas atribusi dan keputusan

Source empat migration awal kini ditemukan pada Git history historis dengan
blob yang konsisten pada rename timestamp. Namun, metadata Supabase tidak
menyimpan hash SQL eksekusi sehingga identitas byte source terhadap SQL yang
benar-benar dijalankan di produksi tidak dapat dibuktikan dari version/name
saja. Definisi function aktif tetap merupakan kondisi akhir setelah rangkaian
perubahan, bukan arsip tambahan dari deployment historis.

1. Keempat migration berubah status menjadi `source recovered / strong Git
   provenance`, tetapi belum `execution-hash verified`.
2. Dua checkpoint lokal tetap dipertahankan dengan version yang sudah cocok;
   tidak perlu dibuat ulang atau digabung.
3. Jangan menyalin empat file ke migration folder aktif hanya untuk
   menghilangkan gap metadata; clean-install order dan seluruh dependency
   chain harus dinilai bersama.
4. Jangan merekonstruksi source migration lain dari `pg_get_functiondef`.
5. Jangan menjalankan `migration repair` atau `supabase db push` untuk
   menyamakan history.

Audit dilakukan secara read-only. Tidak ada perubahan schema, data, function,
privilege, atau migration history produksi.
