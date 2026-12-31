# Audit role pensiun dan sisa izin backend — 1 Januari 2027

## Ruang lingkup

Audit read-only atas repository `Rversse/sim-sppg` pada commit
`ce711157102bcd0b7c074f97e7d097c95a843f3f` dan project Supabase
`odtrmvghellmcefdwzfx`. Pemeriksaan mencakup 98 file aplikasi, test,
Edge Function, README, dan dokumentasi, serta profil, policy, constraint,
fungsi, dan objek database produksi.

## Role aplikasi yang berlaku

Aplikasi hanya mendukung empat role:

- Admin (`admin`)
- Operator (`operator`)
- Koperasi (`koperasi`)
- Akuntan (`accountant`)

`src/features/auth/auth-types.ts` mendefinisikan union empat role tersebut.
`AuthProvider` menolak nilai role di luar daftar itu, dan `role-policy.ts`
menetapkan permission tiap role. Tidak ditemukan cabang login, navigasi,
route, atau service aplikasi aktif untuk role lama.

Test negatif yang memastikan input role lama ditolak tetap dipertahankan sebagai
regression/security test. Test tersebut bukan dukungan role aplikasi.

## Profil produksi

Query read-only pada `public.profiles` menghasilkan:

| Role | Jumlah profil |
|---|---:|
| Admin | 1 |
| Operator | 1 |
| Koperasi | 1 |
| Akuntan | 10 |
| **Total** | **13** |

Tidak ada profil Viewer atau Guest yang perlu dimigrasikan atau dihapus.
Tidak ada baris profil, akun Auth, token, transaksi, saldo, atau data Maker
yang diubah oleh audit ini.

## Sisa izin backend yang masih perlu dicabut

Walaupun tidak ada profil role lama, constraint produksi
`profiles_role_check` masih menerima nilai
`admin`, `operator`, `viewer`, `guest`, `koperasi`, dan `accountant`.
Nilai Viewer dan Guest perlu dikeluarkan melalui migration baru.

Viewer juga masih tercantum pada lima policy SELECT aktif:

| Tabel | Policy |
|---|---|
| `public.accounts` | `accounts select` |
| `public.bank_transactions` | `bank_transactions select` |
| `public.income_suppliers` | `income_suppliers select` |
| `public.sim_sppg_kpm_version` | `sim_sppg_kpm_version_read` |
| `public.transactions` | `transactions select` |

Fungsi `private.sim_sppg_kpm_daily` juga masih menerima
`admin`, `operator`, dan `viewer`. Guard tersebut harus dibatasi menjadi
Admin dan Operator, selaras dengan permission Riwayat KPM di aplikasi.

Tidak ditemukan policy aktif atau fungsi aktif lain yang memakai Guest, dan
tidak ditemukan tabel, view, atau kolom bernama berdasarkan Viewer/Guest.
Fungsi overview Guest lama tidak lagi terdaftar sebagai fungsi aktif database.

### Aturan yang wajib dipertahankan pada migrasi berikutnya

- `accounts`, `bank_transactions`, `income_suppliers`, dan
  `sim_sppg_kpm_version`: pertahankan aturan Admin/Operator yang berlaku;
  hapus hanya Viewer dari predicate yang memuatnya.
- `transactions select`: pertahankan akses Admin/Operator dan kondisi
  Koperasi yang hanya mengizinkan transaksi dari batch milik pengguna sendiri
  dengan sumber `koperasi` atau `koperasi_ops_real`.
- Pertahankan policy terpisah yang memberi akses khusus Koperasi dan Akuntan.
- Constraint akhir hanya boleh menerima empat role aplikasi aktif.
- Guard RPC Riwayat KPM hanya boleh menerima Admin dan Operator.

## Riwayat migrasi

File SQL lama yang dahulu membuat atau mengubah akses Viewer/Guest adalah
bagian dari sejarah perubahan database. Jangan menghapus atau menulis ulang
migration tersebut. Pencabutan harus dilakukan melalui migration baru setelah
riwayat versi lokal dan produksi direkonsiliasi.

Audit ini tidak menjalankan DDL, tidak menerapkan migration, dan tidak
mengubah konfigurasi produksi. Pencabutan policy, constraint, dan guard RPC
menjadi pekerjaan Batch 2 setelah rekonsiliasi migration selesai.

## Kesimpulan

Frontend sudah menggunakan empat role aktif dan tidak lagi memiliki fitur
Viewer/Guest. Pekerjaan yang masih terbuka bukan menghapus data pengguna,
melainkan mencabut izin residu pada constraint, lima policy RLS, dan satu
guard RPC tanpa mengubah hak Admin, Operator, Koperasi, maupun Akuntan.


## Implementasi Batch 2 — migration disiapkan, belum diterapkan

Migration:
`supabase/migrations/20261231233623_retire_legacy_profile_roles.sql`

Perubahan yang disiapkan:

- Constraint `profiles_role_check` hanya menerima empat role aktif.
- Empat policy baca bersama dibatasi ke Admin dan Operator.
- Policy `transactions select` mempertahankan akses Koperasi hanya untuk batch
  milik pengguna sendiri dengan sumber `koperasi` atau `koperasi_ops_real`.
- RPC `private.sim_sppg_kpm_daily` hanya mengizinkan Admin dan Operator.
- ACL RPC tetap ditujukan kepada `authenticated`; akses `PUBLIC` dan `anon`
  tetap dicabut.
- Policy terpisah untuk Akuntan dan Koperasi tidak dihapus atau diubah.

Regression test statis ditambahkan pada
`tests/retired-role-backend-migration.test.mjs` untuk memeriksa constraint,
policy, predicate Koperasi, guard RPC, filter data KPM, dan ACL.

**Status deployment:** migration belum dijalankan pada database produksi.
Rekonsiliasi histori migration masih harus dituntaskan sebelum
`supabase db push` digunakan. Tidak ada profil, credential, transaksi,
saldo, riwayat Maker, ataupun data audit yang dihapus.
