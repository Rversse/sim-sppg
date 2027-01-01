# Audit Maker HISTORY revert, actor-name capture, dan Admin lockout RPC

Tanggal audit: 1 Januari 2027  
Project Supabase: `odtrmvghellmcefdwzfx`  
Repository utama: `Rversse/sim-sppg`  
Repository historis: `Rversse/maker-pencairan`  
Snapshot `main`: `35b20a1ca5ac3454eaf032617e882a3d2af3f83d`

## 1. Revert migration Maker HISTORY

Production history mencatat:

- Version: `20261116154220`
- Name: `revert_misplaced_maker_history_foundation_from_sim_sppg`

Tidak ditemukan file SQL source dengan nama tersebut atau commit yang
menambahkan file pada kedua repository.

Ada bukti Git provenance yang berkaitan dengan intent revert:

- Commit `86e0d112643612e25a5b3d8770d40356118ab9af`
  (16 November 2026 15:40:26 UTC) menambahkan file sementara
  `supabase/migrations/20261116170000_maker_history_daily_snapshot_foundation.sql`,
  blob SHA `85f833a120b195a33e3708f2dc9dc17e7a3ec95e`.
- Commit `eafc85c9b0ba8a0ef610906f0ac6d048c8eea69d`
  (15:42:06 UTC) menghapus file itu dari SIM-SPPG dengan pesan
  `Revert misplaced Maker HISTORY migration from SIM-SPPG`.

Commit penghapusan terjadi 14 detik sebelum version produksi
`20261116154220`, sehingga ia merupakan bukti konteks/revert yang relevan.
Namun diff Git hanya menunjukkan penghapusan file di repository, bukan isi
SQL migration revert yang tercatat di Supabase.

Catalog produksi saat audit tidak menemukan index unik sementara
`maker_drafts_kitchen_transaction_date_uidx` dari blob SIM-SPPG tersebut.
Schema produksi memakai index non-unique dari implementasi HISTORY Maker
berikutnya. Hal ini konsisten dengan perubahan source, tetapi tidak
membuktikan statement SQL dari migration revert.

Kesimpulan: migration revert tetap production-only/source SQL belum
ditemukan. Jangan membangun DROP/rollback SQL dari commit penghapusan file
atau dari kondisi schema sekarang.

## 2. Capture actor name pada Maker HISTORY

Production history mencatat:

- Version: `20261202133613`
- Name: `capture_maker_history_actor_names`

Source SQL exact tidak ditemukan pada current tree atau riwayat path
GitHub di SIM-SPPG maupun Maker-Pencairan.

### Source actor-name checkpoint yang tersedia

Migration `accountant_name_source_and_audit_snapshots` pada production
version `20261202122637` mempunyai source candidate yang sudah dicatat
di audit Maker-Pencairan:

- File: `20261202193000_accountant_name_source_and_audit_snapshots.sql`
- Blob SHA: `8f4770577bd0dfd179c4ddd2368903cf7d4c8bbc`
- Commit: `37fd8bd844d8a05d9882dc983e2e0af1eb560963`

Source ini menambahkan `maker_history.actor_name`, resolver
`private.resolve_maker_actor_name(uuid)`, serta trigger
`maker_history_snapshot_actor_name` yang memanggil
`private.snapshot_maker_history_actor_name()`.

### Kondisi trigger/function produksi

Catalog pada 1 Januari 2027 menemukan dua trigger BEFORE INSERT aktif
pada `public.maker_history`:

| Trigger | Function |
|---|---|
| `maker_history_snapshot_actor_name` | `private.snapshot_maker_history_actor_name()` |
| `maker_history_capture_actor_name` | `private.capture_maker_history_actor_name()` |

Kedua trigger function:

- Berstatus SECURITY DEFINER.
- Memakai `search_path = pg_catalog`.
- Mengisi `NEW.actor_name` melalui
  `private.resolve_maker_actor_name(NEW.actor_user_id)` bila nilai
  `actor_name` kosong.

Definisi dua function yang aktif saat audit sama secara substantif, tetapi
nama function dan trigger berbeda. Ini menunjukkan keduanya hidup bersamaan
di production catalog; ini bukan bukti apakah migration kedua dibuat sebagai
tambahan, pengganti, atau pemulihan.

Pemeriksaan data menunjukkan 392 dari 392 row `maker_history` memiliki
`actor_name` non-empty. Pada `ops_real_audit`, 141 dari 193 row memiliki
`actor_name` non-empty; 52 row lainnya masih kosong. Statistik ini
menjelaskan kondisi data saat audit, bukan bukti SQL migration tambahan.

Kesimpulan: `capture_maker_history_actor_names` tetap
production-only/source SQL belum ditemukan. Jangan menyamakan trigger
`capture` dengan trigger `snapshot` atau menghapus salah satunya tanpa
source dan urutan historis yang dapat diverifikasi.

## 3. Correct Admin login lockout RPC contract

Production history mencatat:

- Version: `20261226005533`
- Name: `correct_maker_admin_login_lockout_rpc_contract`

Source SQL exact tidak ditemukan pada kedua repository.

Migration sebelumnya `maker_admin_login_lockout` (production version
`20261226005515`) memiliki source candidate di repository Maker-Pencairan:

- File: `20261226120000_maker_admin_login_lockout.sql`
- Blob SHA: `1a97db37f053ed10dcc681f83cbc798bc2bd0106`
- Commit: `bdc07c1df2ca3e0d05065c489355aeb99192bc2c`

Source candidate tersebut sudah mendefinisikan:

- `public.maker_register_admin_login_failure()` — tanpa argumen,
  return `TABLE(is_locked boolean, attempts integer)`.
- `public.maker_clear_admin_login_failures()` — tanpa argumen,
  return `void`.
- Keduanya SECURITY DEFINER dengan
  `search_path = pg_catalog, public`.
- EXECUTE dicabut dari PUBLIC/anon/authenticated dan diberikan ke
  `service_role`.

Definisi live produksi saat audit memiliki signature, return type, security
mode, search_path, dan privilege yang sama. Edge Function `maker-auth`
di SIM-SPPG dan Maker-Pencairan juga memanggil kedua RPC tanpa argumen.

Kondisi akhir cocok dengan source candidate migration
`maker_admin_login_lockout`. Namun hal itu tidak membuktikan perubahan
persis yang dijalankan oleh migration correction version
`20261226005533` atau mengapa perubahan itu dibutuhkan.

Kesimpulan: `correct_maker_admin_login_lockout_rpc_contract` tetap
production-only/source SQL belum ditemukan. Jangan membuat migration
pengganti dari kontrak RPC yang aktif.

## Keputusan rekonsiliasi

1. Ketiga migration production-only tetap tercatat sebagai source SQL belum
   ditemukan.
2. Commit revert, trigger actor-name aktif, dan kontrak RPC akhir dicatat
   sebagai bukti konteks/provenance, bukan pengganti source SQL.
3. Jangan menambahkan file SQL berdasarkan definisi catalog saat ini.
4. Jangan menjalankan `migration repair` atau `supabase db push` untuk
   menutup gap.

Audit ini read-only. Tidak ada schema, data, function, trigger, privilege,
atau migration history produksi yang diubah.
