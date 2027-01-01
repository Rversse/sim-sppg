# Audit migration pensiun Guest/passwordless

Tanggal audit: 1 Januari 2027  
Project Supabase: `odtrmvghellmcefdwzfx`  
Repository: `Rversse/sim-sppg`  
Snapshot `main`: `ecd9b63f0770f9d8c274e8d40af8d60249bd1493`

## Migration produksi-only

Metadata Supabase mencatat:

| Version produksi | Name produksi | Source lokal |
|---|---|---|
| `20261208001805` | `remove_passwordless_guest_access_and_account` | Tidak ditemukan di tree `main`, riwayat path GitHub, maupun repository Maker-Pencairan. |

Tidak ada commit dalam riwayat path exact
`supabase/migrations/20261208001805_remove_passwordless_guest_access_and_account.sql`.
Pencarian nama migration di commit history juga tidak menemukan source SQL.
Repository `Rversse/maker-pencairan` tidak memiliki file migration Guest.

Karena SQL sumber tidak tersedia, audit ini tidak menyimpulkan statement
persis apa yang dijalankan untuk menghapus akses passwordless, user, function,
atau privilege. Hanya efek kondisi terkini yang dapat diverifikasi.

## Migration Guest lama yang masih ada di repository lokal

Dua file berikut masih ada pada `main` dan mempunyai pasangan version/name
produksi:

1. `20261117160444_guest_bank_limited_overview.sql`
   - Menambahkan role `guest` ke `profiles_role_check`.
   - Mengubah profile username `guest` menjadi role `guest`.
   - Membuat `public.get_guest_bank_overview(date,date,date)` sebagai
     `SECURITY DEFINER`.
   - Function memeriksa sesi dan mensyaratkan `profiles.role = 'guest'`.
   - EXECUTE wrapper diberikan ke `authenticated`.

2. `20261117160610_secure_guest_bank_overview_function.sql`
   - Membuat helper `private.get_guest_bank_overview_internal(date,date,date)`
     sebagai `SECURITY DEFINER` dengan pemeriksaan role Guest yang sama.
   - Menjadikan `public.get_guest_bank_overview` wrapper
     `SECURITY INVOKER` ke private helper.
   - Mencabut privilege default dan memberikan EXECUTE sesuai desain helper
     dan wrapper kepada `authenticated`.

Migration lokal
`20261231234648_retire_legacy_profile_roles.sql` kemudian membatasi
`profiles_role_check` menjadi empat role: Admin, Operator, Koperasi, dan
Accountant. File tersebut tidak mengandung DROP untuk
`public.get_guest_bank_overview` maupun
`private.get_guest_bank_overview_internal`.

## Bukti kondisi produksi saat audit

Pemeriksaan katalog read-only pada 1 Januari 2027 menemukan:

- Constraint `profiles_role_check` hanya mengizinkan
  `admin`, `operator`, `koperasi`, dan `accountant`.
- Tidak ada profile dengan role Guest; seluruh 13 profile produksi terbagi
  menjadi 10 Accountant, 1 Admin, 1 Koperasi, dan 1 Operator.
- Tidak ada profile dengan username literal `guest`.
- Tidak ditemukan email Auth yang sama persis dengan `guest`.
- Tidak ada relation, function, atau policy bernama/mengandung Guest pada
  schema `public` atau `private`.
- Function login Edge `login-with-username` pada `main` tidak memiliki
  referensi literal `guest`.

Commit aplikasi pada 8 Desember 2026 juga menghapus passwordless Guest login
dan sisa branch Guest dari login/role handling. Contoh commit:
`49cc0185bd9ce95e6ab878425128c62068ac6ef2` (remove passwordless Guest
account access) dan `e50d0a22ce627359c194c997136ccd2fd7d1661b`
(remove remaining Guest role branches). Perubahan aplikasi ini mendukung
penghapusan jalur login Guest, tetapi **bukan** source SQL migration produksi.

## Dampak terhadap clean-install lokal

Karena dua migration Guest lama masih menjadi bagian dari folder lokal,
migrasi clean-install akan menjalankan kedua definisi Guest tersebut sebelum
migration role cleanup. Role cleanup membatasi role menjadi empat role aktif
tetapi tidak menghapus helper Guest di file tersebut.

Dengan demikian, fungsi Guest yang terbentuk oleh file lokal akan gagal pada
guard role bagi seluruh empat role yang sah, tetapi keberadaan function dan
grant EXECUTE-nya tetap berbeda dari katalog produksi saat ini yang tidak
memiliki kedua function itu.

Efek dan mekanisme persis migration produksi
`remove_passwordless_guest_access_and_account` tidak dapat direkonstruksi
tanpa source SQL. Jangan membuat DROP statement perkiraan, menghapus file
historis Guest, atau memodifikasi migration history hanya berdasarkan
perbedaan katalog akhir.

## Keputusan rekonsiliasi

1. `remove_passwordless_guest_access_and_account` tetap
   **production-only/source SQL belum terverifikasi**.
2. Dua migration Guest lama tetap dipertahankan sebagai sejarah.
3. Tandai perbedaan clean-install tersebut sebagai gap reproducibility hingga
   source SQL migration pensiun Guest ditemukan dari artifact historis.
4. Jangan menjalankan `migration repair` atau `supabase db push` untuk
   menyamakan kondisi ini.

Audit bersifat read-only. Tidak ada profile, auth user, function, privilege,
schema, data, atau migration history produksi yang diubah.
