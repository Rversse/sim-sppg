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

Metadata produksi mencatat delapan migration KPM tambahan yang belum memiliki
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

Source SQL persis untuk `sim_sppg_kpm_realtime_version` kemudian ditemukan di
branch SIM-SPPG `sim-sppg-update-and-data-sync`, melalui closed PR #245. File
`20261208103038_sim_sppg_kpm_realtime_version.sql` memiliki blob SHA
`b329b1a6780ef5a04f1dd296f88e1095e0604a23` dan nama/version cocok dengan
metadata produksi. Temuan ini mengeluarkan satu item dari gap KPM; delapan
migration lain di tabel tetap belum memiliki source SQL pasangan.

Sebagian commit aplikasi Maker-Pencairan pada 3 Desember 2026 memperlihatkan
pemakaian `maker_kpm_daily` dan action batch, tetapi patch commit yang
diperiksa tidak memuat seluruh SQL migration untuk delapan record yang masih belum ditemukan.
Schema live hanya membuktikan kondisi akhir, bukan source SQL maupun urutan
perubahan persis. Karena itu, delapan migration yang tersisa tetap berstatus
production-only/source SQL belum terverifikasi. Jangan membuat migration baru
dari definisi fungsi dan tabel yang aktif.

### Bukti tambahan dari riwayat commit KPM Maker-Pencairan

Pemeriksaan ulang commit KPM menemukan beberapa source dan perubahan aplikasi
yang membantu membatasi kandidat, tetapi **tidak menutup delapan gap KPM yang tersisa**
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
  `c7353119ffa2bd10df63374e10538410c0adda6f`). RPC tersebut membaca KPM dari `maker_drafts` dan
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
  source untuk delapan migration pasca-penghapusan yang tersisa.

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


## Sweep lintas seluruh kelompok gap — 1 Januari 2027

Audit lanjutan dilakukan secara batch pada commit history kedua repository,
termasuk pencarian nama migration, nama function/trigger, istilah domain,
serta pemeriksaan patch commit yang relevan. Hasil di bawah adalah bukti
provenance tambahan; bukan izin untuk menjalankan atau merekonstruksi SQL.

### Maker Auth dan account setup

Pencarian commit dengan nama migration exact berikut pada Maker-Pencairan
tidak menghasilkan pasangan SQL/commit yang dapat dipastikan:

- `maker_custom_auth_foundation`
- `maker_private_auth_rate_limit`
- `maker_credentials_pbkdf2_default`
- `maker_one_time_admin_bootstrap`
- `maker_private_rpc_public_service_wrappers`
- `maker_bootstrap_admin_public_service_wrapper`
- `maker_one_account_per_kitchen`
- `maker_per_kitchen_login_lockout`
- `allow_admin_password_credential_type`

Pencarian istilah yang lebih luas menemukan commit
`f49200061d00a142ee17c94914144936877885af` (16 November 2026), yang
melacak source Edge Function `maker-bootstrap-admin`,
`maker-master-data`, dan `maker-master-data-secure`. Patch tersebut adalah
source aplikasi/Edge Function, bukan sembilan migration SQL di atas. File
bootstrap yang ada pada commit itu juga sudah berupa endpoint retired dengan
respons HTTP 410; tidak dapat dipakai sebagai source migration bootstrap
produksi.

Commit UI/admin pada 2 Desember dan perbaikan alur login/password pada
17 November menunjukkan evolusi aplikasi, tetapi tidak menyediakan file SQL
untuk sembilan migration tersebut. Karena itu kelompok Maker Auth tetap
belum terpulihkan sebagai pasangan migration produksi. Migration
`maker_admin_login_lockout` yang sudah masuk daftar 14 kandidat kuat tetap
dipisahkan; jangan menganggapnya sebagai pengganti seluruh kelompok Auth.

### HISTORY, snapshot, dan actor name

Dua kandidat berbeda untuk duplicate production migration
`maker_history_daily_snapshot_foundation` tetap sebagaimana analisis di atas:
blob SIM-SPPG yang direvert dan blob Maker-Pencairan yang berbeda. Keduanya
tidak boleh digabung atau dipilih hanya berdasarkan nama.

Pencarian tambahan untuk actor-name tetap hanya menemukan commit
`37fd8bd844d8a05d9882dc983e2e0af1eb560963`. File migration itu menangani
accountant-name source dan audit snapshots, tetapi belum membuktikan source
terpisah bagi `capture_maker_history_actor_names`.

### Transfer Lainnya

Riwayat SIM-SPPG mengonfirmasi ada migration file Transfer Lainnya yang
kemudian dihapus sebagai superseded pada commit
`ffd36c00e49a895c306a5395880ed00843f558db`. Patch penghapusan
memperlihatkan isi SQL historisnya: flow Transfer Lainnya diarahkan kembali
ke ledger `transactions`/RAB yang sudah ada, termasuk perubahan nullable
`kitchen_id`, constraint flow/category, penghapusan tabel lama
`other_income_transactions`, dan penggantian validator transaksi.

Commit `23469a4393a01df0ef5b1b393e03022b2fc781d9` menyatakan bahwa version
filename final diselaraskan dengan migration yang sudah diterapkan. Ini
menguatkan dugaan supersession/rename pada rantai Transfer Lainnya, tetapi
tidak dengan sendirinya membuktikan dua record production-only mana yang
merujuk ke blob tertentu. Keduanya tetap diklasifikasikan sebagai probable
supersession, bukan source recovery terverifikasi. File yang sudah dihapus
tidak dikembalikan ke folder migration aktif.

### OPS Harian salary mapping dan Pengawas

Commit `316ca8e2b817efab71294ae3be1294167ecbd2ba` memuat SQL migration
untuk mengubah resolusi kategori OPS HARIAN berdasarkan detail gaji Akuntan
dan Ahli Gizi. Migration tersebut memodifikasi definisi
`import_maker_transactions` secara terarah dan abort bila anchor tidak
ditemukan.

Commit `4da24bf300c33045b6e58b47c2f9d48859b9bf32` memuat file
`supabase/migrations/20261201035614_force_ops_harian_pengawas_salary_audit_only.sql`
serta test dan perubahan aplikasi untuk memastikan Gaji Pengawas Keuangan
dan Gaji Pengawas Gizi hanya disimpan untuk audit. SQL migration menambahkan
guard server-side berdasarkan raw source line dan detail, sehingga client
tidak dapat mengubah disposition menjadi transaksi.

Dua temuan ini merupakan source SQL historis yang nyata untuk evolusi
salary/OPS Harian. Namun commit search saja belum cukup untuk memasangkan
masing-masing blob ke seluruh tiga nama/version production-only yang ada
dalam register. Mapping exact harus tetap menunggu perbandingan version/name
dan blob dari history produksi. Jangan menyalin atau menjalankan ulang
migration tersebut.

### Routing Arutala dan OPS netral

Commit `9e17a5137d766fd8adc26874990452590a97ca2f` memperkenalkan migration
`20261116065048_route_arutala_legacy_lain_lain_to_neutral_ops_20261116.sql`.
Patch mengubah import legacy Arutala dari neutral/Lain-lain menjadi neutral/OPS
dan memperketat validasi di function import. Ini bukti source historis yang
lebih spesifik daripada sekadar kemiripan label.

Commit `a9a5e83bd6e95bb39e13af9ad2a2f6e81c3368d1` kemudian menambahkan
dukungan rekening Arutala BRI untuk Cihaur dan Sukaraja melalui migration
`20261204110000_support_arutala_bri_for_cihaur_sukaraja.sql`. Perubahan ini
memperluas pemilihan rekening berdasarkan mapping dapur dan tidak boleh
disamakan dengan migration routing neutral Arutala sebelumnya.

Kedua source tersebut adalah bukti evolusi aplikasi SIM-SPPG, tetapi
pencocokan ke dua record production-only netral Arutala tetap harus
menggunakan version/name produksi yang tepat; jangan menganggap semua
migration Arutala sebagai satu source.

### Transactions SELECT policies

Sweep ini tidak menemukan commit SQL tambahan yang dapat dipasangkan dengan
dua migration SELECT policy yang masih menjadi gap. Hasil sebelumnya pada
PR #341 tetap menjadi referensi utama untuk kelompok ini. Tidak ada perubahan
status recovery dari batch ini.

### OPS Real, KPM, dan batas kesimpulan

Commit OPS Real `8c5f484455d472b3fb9b98563230b318c42d2586` memperlihatkan
migration `20261124130000_add_ops_disbursement_real_flow.sql` dan perubahan
aplikasi terkait. Ini bukan bukti untuk source Maker
`ops_real_one_per_kitchen_date`; perbedaan identitas transaksi dan guard
sudah dijelaskan pada bagian perbandingan OPS Real.

Commit KPM `eec1568d0464a46c9c65659d17fa91b677de1ff2` menambahkan action
aplikasi `kpm_daily_batch_clear` dan memanggil RPC
`maker_kpm_daily_batch_clear`, tetapi patch tersebut tidak memuat SQL
migration pembentuk RPC. Temuan ini mendukung keberadaan alur clear di
aplikasi, bukan pemulihan source migration
`maker_kpm_clear_daily_records`.

### Rekap dampak pada register

Sweep ini menambahkan bukti source historis untuk OPS Harian salary,
Pengawas audit-only, routing Arutala, dan perubahan aplikasi KPM. Bukti
temuan historis tersebut sendiri tidak menambah source recovery baru. Source
KPM yang ditemukan pada PR #245 sudah mengubah register menjadi 33 source gap
yang belum terpulihkan. Probable supersession, duplicate provenance, dan
source candidate yang belum cocok tetap berada pada kategori terpisah.

Tidak ada migration SQL aktif yang ditambahkan, diubah, atau dihapus.
Tidak ada operasi database, migration repair, atau `supabase db push`
dijalankan.


## Pemeriksaan tambahan branch, tag, release, artefak, dan seluruh path history

Setelah sweep commit dan code search, pemeriksaan diperluas ke seluruh ref
yang terlihat melalui GitHub API dan indeks artefak repository pada
1 Januari 2027.

### Ref repository

- SIM-SPPG memiliki empat branch yang terlihat: `main`,
  `backup/main-before-light-theme-2026-12-05`,
  `feat/maker-tabs-in-sim-sidebar`, dan
  `sim-sppg-update-and-data-sync`.
- Maker-Pencairan memiliki dua branch yang terlihat: `main` dan
  `fix/ops-real-form-width`.
- Recursive Git tree pada setiap branch tersebut diperiksa untuk path
  `supabase/migrations`. Tidak ditemukan tambahan source migration yang
  menutup gap tambahan; branch `sim-sppg-update-and-data-sync` memuat satu source
  KPM yang cocok persis dengan production version/name dan kini dicatat sebagai
  recovered. Rincian PR archaeology ada di dokumen closed-PR audit.
- Namespace Git tags tidak tersedia/tidak mengembalikan ref pada kedua repo.
  Endpoint release kedua repo mengembalikan daftar kosong.

### GitHub Actions artifacts

- SIM-SPPG memiliki 32 artefak Actions pada daftar yang diperiksa; semuanya
  bernama `github-pages` dan terkait workflow deployment website.
- Maker-Pencairan tidak memiliki artefak Actions pada daftar yang diperiksa.
- Tidak ada artefak migration dump, SQL backup, atau bundle source database
  yang terdaftar. Artefak `github-pages` tidak diperlakukan sebagai bukti
  source SQL migration.

### Code search

Code search pada default branch kedua repository untuk exact identifiers
berikut tidak menghasilkan file atau excerpt:

- `maker_custom_auth_foundation`
- `capture_maker_history_actor_names`
- `restore_transactions_select_policy`
- `create_independent_daily_kpm_records`
- `maker_kpm_daily_batch_save`
- `consolidate_pic_incentive_category`
- `restore_neutral_arutala_aggregate`
- `remove_passwordless_guest_access_and_account`
- `correct_maker_admin_login_lockout_rpc_contract`
- `allow_lain_lain_ops_disbursement`

Hasil code search ini melengkapi pemeriksaan exact path dan commit search
sebelumnya. Code search hanya mencakup default branch, sehingga hasil kosong
tidak dipakai sendirian untuk menyimpulkan bahwa source tidak pernah ada;
pemeriksaan tree branch dan path history tetap menjadi dasar tambahan.

### Path history dan commit deletion yang relevan

Pagination seluruh commit yang mengubah `supabase/migrations` diperiksa:
180 commit pada SIM-SPPG (dua halaman) dan 17 commit pada Maker-Pencairan.
Commit deletion/revert yang berpotensi menyimpan source tambahan diperiksa
secara langsung, termasuk:

- `d307e66bddc7f13568627603f6e1437826001779`: menghapus draft migration
  oversized/malformed `20261016080000_support_masked_maker_output.sql`.
  File itu bukan source untuk salah satu dari 33 production-only names.
- `cdba024dd2a6e5fb3813f06c983ecca587bd7838`: menghapus draft lama
  `20261014065500_allow_audited_maker_draft_corrections.sql`; isi SQL
  merupakan versi draft importer, bukan salah satu dari 33 migration.
- `86e0d112643612e25a5b3d8770d40356118ab9af` dan
  `eafc85c9b0ba8a0ef610906f0ac6d048c8eea69d`: source sementara HISTORY
  ditambahkan lalu dihapus; sudah dibahas sebagai kandidat duplicate/revert,
  bukan SQL migration revert.
- `a1ca02f01ead7390baaede9a9c64e419779c4be8`: menghapus dua baris
  `ALTER FUNCTION` KPM yang tidak terlacak dari migration hardening,
  bukan source migration KPM independen.
- `c26e5acc3ea6125cba82de2c66b2bfe04a60f030`: menghapus filename
  superseded untuk dashboard GAS; blob dan versi final sudah dibahas di
  audit migration GAS/Arutala.

Setelah source PR #245 dikeluarkan dari daftar gap, tidak ditemukan source SQL
tambahan yang bisa dipasangkan secara kuat dengan 33 production-only names
tersisa melalui pemeriksaan PR closed/unmerged, tree, path history, code search,
dan artefak repository yang tersedia.

### Kesimpulan cakupan pencarian

Status source gap berubah: satu source KPM dipulihkan dari PR #245; 33 source gap masih belum terpulihkan. Ini bukan klaim
bahwa source tidak pernah ada di mana pun; artinya source belum ditemukan
pada repository, branch, tag, release, path history, code search, dan
artefak GitHub yang tersedia pada snapshot audit ini.

Sumber potensial berikutnya harus berupa backup eksternal, arsip lokal
developer/CI yang tidak tersimpan sebagai GitHub Actions artifact, atau
SQL deployment archive yang dapat dikaitkan dengan version produksi.
Jangan menganggap schema aktif atau hasil function catalog sebagai
pengganti source migration historis.
