# Audit sumber migration dari Maker-Pencairan

Tanggal audit: 1 Januari 2027  
Repository sumber: `Rversse/maker-pencairan`  
Branch sumber: `main`  
Commit tree sumber: `bdc07c1df2ca3e0d05065c489355aeb99192bc2c`  
Project Supabase: `odtrmvghellmcefdwzfx`

## Ringkasan

Dari 52 nama migration produksi yang belum mempunyai pasangan di folder
`supabase/migrations` pada `Rversse/sim-sppg`, ditemukan 14 nama yang memiliki
file SQL bernama sama di repository lama Maker-Pencairan. Untuk semua 14
kandidat, version dan name cocok dengan satu record produksi; commit yang
memperkenalkan file berada dekat dengan timestamp version produksi.

Ini merupakan **provenance kandidat yang kuat**, bukan bukti kriptografis bahwa
byte SQL yang tersimpan di repository sama persis dengan byte yang dieksekusi
di produksi. Tabel migration Supabase hanya menyimpan version/name, bukan hash
SQL hasil eksekusi.

## Pasangan kandidat

| Version produksi | Name produksi | File sumber Maker-Pencairan | Commit sumber (UTC) | Blob SHA sumber |
|---|---|---|---|---|
| `20261116155331` | `maker_history_admin_soft_delete` | `20261116180000_maker_history_admin_soft_delete.sql` | `ddd32f57019a3650485f46198f14daca582bfbfa` · 15:53:27 | `34050b4e3bccf95557b08a87face3e97ceeec5e9` |
| `20261116161900` | `maker_history_atomic_writes` | `20261116190000_maker_history_atomic_writes.sql` | `bbff80c6bb2faa28709b210eed72c7647fbcf5c8` · 16:18:48 | `4f03e07df7dffff62d63a8f184b87a43d6937d01` |
| `20261116163430` | `maker_final_performance_cleanup` | `20261116200000_maker_final_performance_cleanup.sql` | `1af0b1bc7e62c8814447fbff5de58dccb491b1c2` · 16:34:22 | `8373292b602b64e1b37b378fb0d85a95693533cc` |
| `20261120023909` | `maker_history_atomic_output_import` | `20261120023909_maker_history_atomic_output_import.sql` | `f468e3784b3d6e118bd657a75633c1d9ac552a7e` · 02:55:19 | `f1ff914a8936b61fe880cb8923b405afcdb3a58c` |
| `20261124133507` | `add_maker_ops_real` | `20261124140000_add_maker_ops_real.sql` | `4706a660ec48614e65daa266d0afdfbdbe2cdc1e` · 13:34:27 | `677eb60d03657cc1a120a20266ae00352823aeb5` |
| `20261127040559` | `add_maker_ops_real_note` | `20261127040559_add_maker_ops_real_note.sql` | `3a7be09566398cdabaeeecf5e5eec968024af27a` · 04:08:39 | `18e9f3c6d6686caca34eed91026c96c551ab0ee7` |
| `20261202115114` | `add_accountant_name_to_maker_profiles` | `20261202184500_add_accountant_name_to_maker_profiles.sql` | `7888a89f3c35e4516ddd8c29b743aff38bfbddd6` · 11:54:17 | `d1ff21805a7301f4979a70c602b481e28b0485d0` |
| `20261202122637` | `accountant_name_source_and_audit_snapshots` | `20261202193000_accountant_name_source_and_audit_snapshots.sql` | `37fd8bd844d8a05d9882dc983e2e0af1eb560963` · 12:34:52 | `8f4770577bd0dfd179c4ddd2368903cf7d4c8bbc` |
| `20261202123112` | `keep_ops_real_actor_names_in_maker_audit` | `20261202194500_keep_ops_real_actor_names_in_maker_audit.sql` | `37fd8bd844d8a05d9882dc983e2e0af1eb560963` · 12:34:52 | `10f155cd6dff6306552dc154ae9c773120d407d1` |
| `20261202235850` | `maker_ops_real_frequent_amounts` | `20261203090000_maker_ops_real_frequent_amounts.sql` | `5caf1afda12a91ddb60380439b73d34759e0483d` · 23:59:08 | `edb376d9210bd78f9066d92120ba18d931bc7cc8` |
| `20261203000548` | `add_maker_kpm_daily` | `20261203100000_add_maker_kpm_daily.sql` | `86eef73a1454a3bfeb69752d4bb82191cdd677ca` · 00:06:12 | `1f9622b233b66767f2c7b44cac56dfe7cd345a74` |
| `20261203002118` | `remove_standalone_maker_kpm_storage` | `20261203110000_remove_standalone_maker_kpm_storage.sql` | `b9573620582623555e5519b51dddaa5594db7c37` · 00:21:20 | `eee6252230759f1f09dab2dc550a8d2a6302bfc2` |
| `20261203002727` | `add_atomic_kpm_history_batch_edit` | `20261203120000_add_atomic_kpm_history_batch_edit.sql` | `2d905a3a3f6912265ab1f6bed55503b59d4782dc` · 00:28:28 | `8166a2bce40159bca9f950d29e68c9ee0f0ec927` |
| `20261226005515` | `maker_admin_login_lockout` | `20261226120000_maker_admin_login_lockout.sql` | `bdc07c1df2ca3e0d05065c489355aeb99192bc2c` · 00:46:08 | `1a97db37f053ed10dcc681f83cbc798bc2bd0106` |

## Atribusi kandidat untuk duplicate migration HISTORY

Nama produksi `maker_history_daily_snapshot_foundation` tercatat dua kali:

| Version produksi | Kandidat source | Commit sumber (UTC) | Blob SHA | Penilaian |
|---|---|---|---|---|
| `20261116154011` | File sementara SIM-SPPG `supabase/migrations/20261116170000_maker_history_daily_snapshot_foundation.sql` | `86e0d112643612e25a5b3d8770d40356118ab9af` · 15:40:26 | `85f833a120b195a33e3708f2dc9dc17e7a3ec95e` | Kandidat kuat: commit file berada 15 detik setelah version produksi. File kemudian dihapus oleh revert `eafc85c9b0ba8a0ef610906f0ac6d048c8eea69d` pada 15:42:06 dengan blob yang sama. |
| `20261116154324` | File Maker-Pencairan `supabase/migrations/20261116170000_maker_history_daily_snapshot_foundation.sql` | `3872bd2f1b9458cb8f00a7d460fb11cdb8fd0845` · 15:48:58 | `467d6bf54b4659f86751655248037aea24a00338` | Kandidat kuat: commit Maker terjadi sekitar 5 menit setelah version produksi dan source merupakan implementasi HISTORY pada repository Maker-Pencairan. |

Kedua blob **berbeda isi**. Kandidat SIM-SPPG menambahkan unique index
`maker_drafts_kitchen_transaction_date_uidx`; kandidat Maker-Pencairan
menambahkan non-unique index
`maker_drafts_kitchen_transaction_date_idx` pada
`(kitchen_id, transaction_date, created_at DESC)` dengan predicate
`transaction_date IS NOT NULL`.

Pemeriksaan catalog produksi saat audit menemukan index non-unique
`maker_drafts_kitchen_transaction_date_idx`, tidak menemukan
`maker_drafts_kitchen_transaction_date_uidx`, dan juga menemukan index
berikutnya `maker_drafts_active_history_idx` pada
`(kitchen_id, transaction_date, created_at DESC)` dengan predicate
`deleted_at IS NULL`. Temuan schema ini lebih konsisten dengan source Maker
yang kedua; ia tidak membuktikan urutan atau byte SQL yang dieksekusi karena
index dapat berubah melalui migration setelahnya.

**Kesimpulan:** pasangan version/source di atas adalah atribusi kandidat kuat
berdasarkan commit timing, blob, lokasi repository, revert, dan catalog
produksi. Supabase migration metadata hanya menyimpan version/name, bukan hash
SQL eksekusi. Karena itu, jangan melakukan `migration repair`, mengubah nomor
version, atau menyatakan mapping sebagai verifikasi hash eksekusi.

---
## Kandidat yang sengaja belum dipetakan

- `maker_history_daily_snapshot_foundation` mempunyai dua record produksi,
  version `20261116154011` dan `20261116154324`. Audit dua repository
  menemukan dua blob SQL berbeda yang menjadi kandidat kuat untuk masing-masing
  version; atribusi dan perbandingan schema aktif dicatat dalam dokumen audit.
  Mapping ini tetap bersifat provenance-based, bukan verifikasi hash SQL hasil
  eksekusi, karena Supabase tidak menyimpan hash isi migration.
- `add_sim_sppg_kpm_read_rpc` tersedia di repository Maker-Pencairan, tetapi
  record produksi memakai name `sim_sppg_kpm_realtime_version` dan implementasi
  aktif sekarang membaca `maker_kpm_daily`, bukan sumber awal `maker_drafts`.
- `ops_real_one_per_kitchen_date` tersedia di repository Maker-Pencairan,
  tetapi **bukan** source untuk rantai OPS Real SIM-SPPG. Source Maker membuat
  trigger advisory-lock satu transaksi per dapur/tanggal, sedangkan SIM-SPPG
  mempunyai rangkaian migration terpisah yang kemudian mengizinkan beberapa
  transaksi dengan nominal/catatan berbeda. Perbandingan detail dicatat di
  bagian "Perbandingan kandidat OPS Real satu per dapur/tanggal" di bawah.

## Rantai KPM produksi setelah integrasi awal

Metadata produksi mencatat sembilan migration KPM tambahan yang belum memiliki
file source SQL pasangan terverifikasi di dua repository yang diperiksa:

| Version produksi | Name produksi |
|---|---|
| `20261203020115` | `create_independent_daily_kpm_records` |
| `20261203020124` | `add_atomic_daily_kpm_batch_save` |
| `20261203020241` | `show_unfilled_kpm_weekdays_and_latest_per_kitchen` |
| `20261203020427` | `fix_daily_kpm_batch_json_validation` |
| `20261203020444` | `fix_daily_kpm_batch_save_aliases` |
| `20261203042746` | `unify_kpm_initial_and_latest_sources` |
| `20261203042810` | `fix_kpm_batch_validation_and_classify_first_payout` |
| `20261208103038` | `sim_sppg_kpm_realtime_version` |
| `20261230133519` | `maker_kpm_clear_daily_records` |

### Kondisi schema produksi pada 1 Januari 2027

Tabel `public.maker_kpm_daily` dan `public.maker_kpm_daily_history` aktif.
Catalog menunjukkan:

- `maker_kpm_daily` unik per `(kitchen_id, kpm_date)`; menyimpan
  `jumlah_kpm`, version, `initial_value`, `initial_source`,
  `latest_source`, dan `is_cleared`.
- Constraint nilai KPM berada pada rentang 0–999.999.999; tanggal KPM
  dibatasi Senin–Jumat.
- `maker_kpm_daily_history` mencatat actor, tanggal, tindakan
  `INPUT`, `REVISI`, `DATA_AWAL`, atau `CLEAR`, nilai sebelumnya/berikutnya,
  dan source type.
- Kedua tabel mengaktifkan RLS tanpa policy langsung. `anon` dan
  `authenticated` tidak memiliki SELECT langsung; `service_role` memiliki
  akses tabel untuk jalur Edge Function.

Fungsi produksi yang ditemukan:

- `maker_kpm_sync_daily` menyinkronkan data dari source `PENCAIRAN` atau
  `RIWAYAT`, dengan mode `INITIAL` atau `LATEST`, dan menulis event audit.
- `maker_kpm_daily_batch_save` menjalankan batch save melalui fungsi sync.
- `maker_kpm_daily_clear` dan `maker_kpm_daily_batch_clear` menandai record
  sebagai cleared dan menulis event `CLEAR`, bukan menghapus row.
- `sim_sppg_kpm_daily` membaca data KPM untuk SIM-SPPG, memakai guard role
  Admin/Operator dan mengecualikan row `is_cleared`; wrapper public memanggil
  fungsi private.
- `sim_sppg_kpm_latest` memerlukan sesi dan hanya mengizinkan role
  Admin/Operator.

RPC penulisan KPM yang diperiksa hanya memberikan EXECUTE ke `service_role`,
bukan `anon` atau `authenticated`. Read RPC SIM-SPPG memiliki guard role di
dalam function; privilege EXECUTE tidak menggantikan pemeriksaan role tersebut.

### Kenapa source tidak boleh dipulihkan sebagian

Urutan produksi menunjukkan versi awal `add_maker_kpm_daily` dari Maker
Pencairan, lalu `remove_standalone_maker_kpm_storage` yang berisi
`DROP TABLE public.maker_kpm_daily`. Setelah itu, production history mencatat
`create_independent_daily_kpm_records` dan beberapa migration batch, yang
membangun ulang KPM sebagai tabel harian dan tabel audit tersendiri.

Repository Maker-Pencairan juga mempunyai
`add_sim_sppg_kpm_read_rpc` yang membaca `maker_drafts` dan mengizinkan
role Viewer pada source lamanya. Source tersebut **bukan** bukti untuk
`sim_sppg_kpm_realtime_version` yang aktif saat ini: implementasi produksi
sekarang membaca `maker_kpm_daily` dan hanya mengizinkan Admin/Operator.
Jangan menyamakan kedua function atau mengganti nama file hanya berdasarkan
kemiripan tujuan.

Sebagian commit aplikasi Maker-Pencairan pada 3 Desember 2026 memperlihatkan
pemakaian `maker_kpm_daily` dan action batch, tetapi patch commit yang
diperiksa tidak memuat seluruh SQL migration untuk sembilan record di atas.
Schema live hanya membuktikan kondisi akhir, bukan source SQL maupun urutan
perubahan persis. Karena itu, kesembilan migration tetap berstatus
production-only/source SQL belum terverifikasi. Jangan membuat migration baru
dari definisi fungsi dan tabel yang aktif.

### Bukti tambahan dari riwayat commit KPM Maker-Pencairan

Pemeriksaan ulang commit KPM menemukan beberapa source dan perubahan aplikasi
yang membantu membatasi kandidat, tetapi **tidak menutup sembilan gap produksi**
di atas:

- Commit `57143cde315d735287770a692bd425da9556ca4c` memperkenalkan
  `supabase/migrations/20261203100000_add_maker_kpm_daily.sql`
  (blob `1f9622b233b66767f2c7b44cac56dfe7cd345a74`). Ini adalah migration
  storage KPM standalone lama. Ia cocok dengan fase awal `add_maker_kpm_daily`,
  bukan rantai independen yang dibuat setelah tabel standalone dihapus.
- Commit `b9573620582623555e5519b51dddaa5594db7c37` memperkenalkan
  `20261203110000_remove_standalone_maker_kpm_storage.sql`
  (blob `eee6252230759f1f09dab2dc550a8d2a6302bfc2`), yang secara eksplisit
  menghapus tabel `maker_kpm_daily` beserta RPC standalone lama.
- Commit `2d905a3a3f6912265ab1f6bed55503b59d4782dc` memperkenalkan
  `20261203120000_add_atomic_kpm_history_batch_edit.sql`
  (blob `8166a2bce40159bca9f950d29e68c9ee0f0ec927`). SQL ini membuat
  `maker_history_kpm_batch_change_atomic` untuk merevisi KPM di payload
  `maker_drafts`; ia bukan implementasi `maker_kpm_daily_batch_save` yang
  tercatat pada catalog produksi saat audit.
- Commit `ac67ed5d8aa9fbe95c0bcad782eb07c11992e83a` memperkenalkan
  `20261203130000_add_sim_sppg_kpm_read_rpc.sql` (blob
  `undefined`). RPC tersebut membaca KPM dari `maker_drafts` dan
  mengizinkan role Viewer pada source lama. Ini sejalan dengan file lokal-only
  `20261203093000_expose_maker_kpm_to_sim_sppg.sql`, tetapi tidak cocok
  dengan read RPC produksi aktif yang membaca `maker_kpm_daily` dan
  membatasi role Admin/Operator.
- Commit `16fd1d50c80ce0cc6553fb3250b3b67f450af3be` mengubah aplikasi
  Maker untuk memakai catatan KPM independen berbasis tanggal melalui
  `maker-history`; commit `77fb0699660a92789f959512225166de7e23220f`
  menambahkan action `kpm_batch_change`. Kedua commit aplikasi tersebut
  tidak menyertakan SQL migration untuk tabel dan RPC produksi baru.
- Commit `86eef73a1454a3bfeb69752d4bb82191cdd677ca` hanya memperbaiki
  regex validasi pada migration standalone `add_maker_kpm_daily`; bukan
  source untuk sembilan migration pasca-penghapusan.

Dengan demikian, ada bukti kuat tentang **urutan evolusi aplikasi Maker**:
storage standalone lama → penghapusan storage standalone → pemindahan KPM ke
payload HISTORY → implementasi KPM harian independen. Namun source SQL yang
membuat ulang tabel harian independen dan rangkaian RPC final belum ditemukan
dalam commit yang diperiksa. Jangan memasangkan migration batch HISTORY lama
ke migration produksi harian hanya karena keduanya memakai istilah KPM.

### Migration actor-name tambahan yang belum mempunyai source

Production history juga mencatat `capture_maker_history_actor_names`
(version `20261202133613`). Source path exact tidak ditemukan pada kedua
repository. Catalog produksi pada 1 Januari 2027 mempunyai dua trigger
BEFORE INSERT pada `maker_history`: `maker_history_snapshot_actor_name`
(dibuat oleh source migration `accountant_name_source_and_audit_snapshots`)
dan `maker_history_capture_actor_name` (pasangan source belum ditemukan).
Keduanya memanggil function SECURITY DEFINER dengan search_path
`pg_catalog` dan mengisi `actor_name` dari
`private.resolve_maker_actor_name` ketika nilai kosong. Definisi dua trigger
function yang aktif saat audit sama secara substantif; kondisi ini tidak
membuktikan SQL migration kedua atau apakah ia dimaksudkan untuk menggantikan
trigger sebelumnya.

Pencarian commit tambahan pada Maker-Pencairan untuk nama trigger
`maker_history_capture_actor_name`, istilah `capture actor name`, dan
`resolve_maker_actor_name` hanya menemukan commit
`37fd8bd844d8a05d9882dc983e2e0af1eb560963`, yang sudah memuat dua migration
accountant-name/audit-snapshot. Tidak ditemukan file SQL atau commit terpisah
yang dapat dipasangkan secara meyakinkan ke
`capture_maker_history_actor_names`. Karena itu klasifikasi source gap tetap
belum berubah.

Pemeriksaan row saat audit: 392/392 baris `maker_history` memiliki
`actor_name` non-empty. Migration ini tetap production-only/source SQL
belum ditemukan.

## Perbandingan kandidat OPS Real satu per dapur/tanggal

Repository Maker-Pencairan mempunyai file:

- Path: `supabase/migrations/20261210000100_ops_real_one_per_kitchen_date.sql`
- Blob SHA: `748c3ab00f5b63677136514484d03796f7d75f46`
- Commit sumber: `880fca3768d44b148b6ce11dee21f09515989e5d`
- Waktu commit: 10 Desember 2026 13:02:58 UTC

File Maker tersebut membuat function
`public.enforce_one_ops_real_per_kitchen_date()` dan trigger
`trg_one_ops_real_per_kitchen_date`. Function memakai advisory transaction
lock berdasarkan `kitchen_id` dan `transaction_date`, lalu menolak setiap
OPS Real kedua pada dapur/tanggal yang sama tanpa membedakan nominal atau
catatan.

Rantai SIM-SPPG berbeda dan memiliki counterpart version/name produksi
tersendiri:

| Version produksi | Name | Source lokal |
|---|---|---|
| `20261127070017` | `ops_real_unique_kitchen_date_guard` | `20261127070017_ops_real_unique_kitchen_date_guard.sql` |
| `20261127073959` | `ops_real_multi_transaction_identity` | `20261127073959_ops_real_multi_transaction_identity.sql` |
| `20261127081601` | `ops_real_normalize_duplicate_notes` | `20261127081601_ops_real_normalize_duplicate_notes.sql` |

Urutan source SIM-SPPG:

1. `ops_real_unique_kitchen_date_guard` membuat unique partial index pada
   `(kitchen_id, transaction_date)` untuk flow `ops_disbursement_real`
   dan kategori `OPS`.
2. `ops_real_multi_transaction_identity` menghapus index tersebut dan
   mengizinkan beberapa transaksi pada dapur/tanggal yang sama selama
   identitas nominal/catatannya berbeda. Unique key menjadi
   `(kitchen_id, transaction_date, amount, lower(btrim(coalesce(note,''))))`.
3. `ops_real_normalize_duplicate_notes` mengganti ekspresi catatan menjadi
   whitespace-normalized
   `lower(regexp_replace(btrim(coalesce(note,'')), '[[:space:]]+', ' ', 'g'))`.

Pemeriksaan catalog produksi saat audit menunjukkan index unik
`transactions_ops_real_identity_unique` dengan ekspresi whitespace-normalized
yang sama dengan migration ketiga. Trigger OPS Real yang aktif adalah
`transactions_ops_real_audit`; function/trigger Maker
`enforce_one_ops_real_per_kitchen_date` dan
`trg_one_ops_real_per_kitchen_date` tidak ada di catalog produksi.

**Kesimpulan:** source Maker `ops_real_one_per_kitchen_date` tidak sama
dengan tiga migration SIM-SPPG di atas dan tidak tercatat sebagai migration
produksi bernama sama. Ia tidak dipetakan ke
`ops_real_unique_kitchen_date_guard`; jangan menyalinnya ke folder migration
SIM-SPPG atau menggunakannya sebagai bukti untuk source produksi.

---
## Dependency yang menghalangi pemulihan parsial ke migration aktif

File `remove_standalone_maker_kpm_storage` berisi
`DROP TABLE public.maker_kpm_daily`. Production history kemudian mempunyai
migration `create_independent_daily_kpm_records` dan beberapa migration batch
KPM yang SQL sumbernya belum ditemukan pada path yang diperiksa di kedua repo.
Schema produksi saat ini kembali memiliki `maker_kpm_daily` dan RPC KPM aktif.

Karena itu, memasukkan hanya sebagian migration KPM ke folder
`supabase/migrations` dapat membuat urutan clean-install tidak lengkap. Empat
belas sumber ini **belum disalin** ke folder migration aktif pada tahap ini.
Pemulihan file harus dilakukan sebagai satu rantai yang dependency-nya sudah
ditemukan, bukan satu per satu secara terpisah.

## Batas perubahan

- Audit dilakukan melalui GitHub file tree, file blob, commit history, dan
  metadata read-only Supabase.
- Tidak ada file SQL yang dijalankan ulang.
- Tidak ada migration metadata, schema, atau data produksi yang diubah.
- `supabase db push` tetap ditahan sampai seluruh source chain yang relevan
  direkonsiliasi.
