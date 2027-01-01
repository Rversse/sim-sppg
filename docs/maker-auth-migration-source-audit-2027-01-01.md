# Audit sumber migration autentikasi Maker

Tanggal audit: 1 Januari 2027  
Project Supabase: `odtrmvghellmcefdwzfx`  
Repository utama: `Rversse/sim-sppg`  
Repository historis: `Rversse/maker-pencairan`  
Snapshot repository utama: `9206ca699d52a0c2b94ad7be5481ef3c2c247554`  
Snapshot repository Maker: `bdc07c1df2ca3e0d05065c489355aeb99192bc2c`

## Tujuan dan hasil

Audit ini memeriksa kelompok migration autentikasi Maker yang tercatat di
metadata produksi tetapi belum mempunyai file SQL dengan nama sama di
`Rversse/sim-sppg/supabase/migrations`.

Sembilan migration berikut tercatat di produksi:

| Version produksi | Name produksi |
|---|---|
| `20261116084026` | `maker_custom_auth_foundation` |
| `20261116084221` | `maker_private_auth_rate_limit` |
| `20261116084932` | `maker_credentials_pbkdf2_default` |
| `20261116085726` | `maker_one_time_admin_bootstrap` |
| `20261116095503` | `maker_private_rpc_public_service_wrappers` |
| `20261116100611` | `maker_bootstrap_admin_public_service_wrapper` |
| `20261116125510` | `maker_one_account_per_kitchen` |
| `20261116142616` | `maker_per_kitchen_login_lockout` |
| `20261116145203` | `allow_admin_password_credential_type` |

Tidak ditemukan file SQL sumber yang dapat diverifikasi untuk sembilan nama
tersebut pada tree migration kedua repository yang diperiksa. Riwayat source
Edge Function tersedia, tetapi tidak memuat SQL migration tersebut. Karena
itu, nama migration dan objek schema aktif tidak dipakai untuk merekonstruksi
isi SQL historis.

## Bukti objek aktif di database produksi

Metadata catalog dan definisi objek produksi menunjukkan bahwa komponen
autentikasi Maker masih digunakan:

- Tabel `maker_credentials` menyimpan identifier login, jenis kredensial,
  hash, algoritma hash, versi kredensial, kewajiban mengganti password,
  jumlah kegagalan, dan waktu lock.
- Tabel `maker_sessions` menyimpan hash token sesi, expiry, last-seen, dan
  status revocation.
- Tabel `maker_login_attempts` menyimpan hash identifier/IP fingerprint,
  jumlah percobaan, jendela percobaan, dan locked-until.
- Tabel `maker_bootstrap_state` mencatat status bootstrap satu kali.
- Tabel `maker_kitchen_login_locks` menyimpan jumlah percobaan gagal,
  locked-at, dan informasi unlock oleh Admin.
- `maker_assignments` memiliki unique index untuk satu assignment per dapur.
- `maker_profiles` memuat identitas role Maker, status aktif, relasi
  `auth_user_id`, dan sumber nama Akuntan.

RPC produksi yang berkaitan dengan autentikasi/lockout mencakup:

- `maker_register_login_failure` dan `maker_clear_login_failures`
- `maker_bootstrap_admin`
- `maker_register_kitchen_login_failure` dan
  `maker_clear_kitchen_login_failures`
- `maker_register_admin_login_failure` dan
  `maker_clear_admin_login_failures`

## Pemeriksaan akses langsung

Untuk tabel `maker_credentials`, `maker_sessions`,
`maker_login_attempts`, `maker_bootstrap_state`,
`maker_kitchen_login_locks`, `maker_profiles`, dan
`maker_assignments`, pemeriksaan catalog menunjukkan:

- Row Level Security aktif.
- Tidak ada policy tabel yang terdaftar untuk relasi tersebut.
- `anon` dan `authenticated` tidak memiliki privilege SELECT/INSERT langsung
  pada tabel-tabel itu.
- `service_role` mempunyai akses langsung pada tabel yang digunakan Edge
  Function; `maker_bootstrap_state` tidak memberikan privilege langsung
  kepada `service_role` pada snapshot yang diperiksa.

RPC autentikasi/lockout yang diperiksa hanya memberikan EXECUTE ke
`service_role`, bukan `anon` atau `authenticated`. Function
`SECURITY DEFINER` yang diperiksa memakai konfigurasi
`search_path = pg_catalog, public`.

Ini adalah hasil inspeksi privilege dan catalog pada saat audit, bukan
pernyataan bahwa seluruh konfigurasi keamanan Edge Function atau semua jalur
aplikasi sudah diaudit penuh.

## Bukti source aplikasi

Repository SIM-SPPG saat ini memiliki:

- `supabase/functions/maker-auth/index.ts`
  - Blob: `daf662008546ba0284e421ed3f995aaa3af4e246`
  - Memakai `service_role`, melakukan SSO exchange dengan role SIM-SPPG
    Admin/Akuntan, memverifikasi profil Maker, dan menjalankan login,
    perubahan password, serta sesi.
- `supabase/functions/maker-admin-accounts/index.ts`
  - Blob: `4c9e6fb2677c2b8bcf295af6a7f25fcdafe31f9b`
  - Memvalidasi sesi dan role Admin sebelum operasi manajemen akun.
- `supabase/functions/maker-bootstrap-admin/index.ts`
  - Blob: `cffa3267876c04863ff812cbdc1a3f545890ea65`
  - Route publik ini sudah menjadi stub HTTP 410 karena bootstrap satu kali
    telah selesai.

Edge Function lama di repository Maker-Pencairan juga memperlihatkan desain
login berbasis PBKDF2 dan token sesi, tetapi source aplikasi tersebut bukan
pengganti source SQL migration yang hilang.

## Admin login lockout RPC contract correction

Production history juga mencatat
`20261226005533_correct_maker_admin_login_lockout_rpc_contract`, tetapi
source SQL dengan nama tersebut tidak ditemukan di SIM-SPPG atau
Maker-Pencairan.

Migration sebelumnya
`20261226005515_maker_admin_login_lockout` memiliki source candidate pada
repository Maker-Pencairan:
`20261226120000_maker_admin_login_lockout.sql`
(blob SHA `1a97db37f053ed10dcc681f83cbc798bc2bd0106`, commit
`bdc07c1df2ca3e0d05065c489355aeb99192bc2c`). Source itu sudah mendefinisikan
dua RPC tanpa argumen:
`maker_register_admin_login_failure()` dan
`maker_clear_admin_login_failures()`.

Pada production saat audit, kedua RPC tersebut juga tanpa argumen, SECURITY
DEFINER, menggunakan `search_path = pg_catalog, public`, dan EXECUTE hanya
diberikan kepada `service_role`. Edge Function `maker-auth` di kedua repo
memanggil RPC tanpa argumen. Ini membuktikan kontrak akhir cocok dengan
source candidate `maker_admin_login_lockout`, tetapi tidak membuktikan
statement atau alasan perubahan pada migration correction 13 detik setelahnya.

`correct_maker_admin_login_lockout_rpc_contract` tetap
**production-only/source SQL belum ditemukan**; jangan membuat SQL
pengganti dari function signature saat ini.

## Keputusan rekonsiliasi

1. Sembilan record migration tetap dianggap **production-only, source SQL
   belum terverifikasi**.
2. Jangan membuat file SQL pengganti dari definisi schema sekarang.
3. Jangan menjalankan migration dengan urutan perkiraan atau menyatukan
   sembilan record menjadi satu migration baru.
4. Jangan mengubah migration history dengan `migration repair`.
5. Jangan menjalankan `supabase db push` selama source chain belum terbukti.

Source SQL hanya dapat dipulihkan bila ditemukan dari artifact/backup historis
yang dapat ditautkan ke version produksi. Pemeriksaan ini tidak mengubah
schema, data, function, privilege, Edge Function, atau migration history.
