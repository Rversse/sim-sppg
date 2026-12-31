# Audit role pensiun dan hasil pencabutan backend — 1 Januari 2027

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

## Baseline temuan sebelum penerapan Batch 2

Pada pemeriksaan baseline sebelum Batch 2, constraint produksi
`profiles_role_check` masih menerima Viewer dan Guest. Migration Batch 2
kemudian menggantinya sehingga constraint aktif hanya menerima empat role
aplikasi.

Pada pemeriksaan baseline sebelum Batch 2, Viewer masih tercantum pada lima policy SELECT aktif. Kelima policy kemudian diperbarui melalui migration Batch 2:

| Tabel | Policy |
|---|---|
| `public.accounts` | `accounts select` |
| `public.bank_transactions` | `bank_transactions select` |
| `public.income_suppliers` | `income_suppliers select` |
| `public.sim_sppg_kpm_version` | `sim_sppg_kpm_version_read` |
| `public.transactions` | `transactions select` |

Pada baseline, fungsi `private.sim_sppg_kpm_daily` masih menerima Viewer.
Guard sekarang hanya menerima Admin dan Operator, selaras dengan permission
Riwayat KPM di aplikasi.

Tidak ditemukan policy aktif atau fungsi aktif lain yang memakai Guest, dan
tidak ditemukan tabel, view, atau kolom bernama berdasarkan Viewer/Guest.
Fungsi overview Guest lama tidak lagi terdaftar sebagai fungsi aktif database.

### Aturan akses yang dipertahankan pada migration Batch 2

- `accounts`, `bank_transactions`, `income_suppliers`, dan
  `sim_sppg_kpm_version`: pertahankan aturan Admin/Operator yang berlaku;
  hapus hanya Viewer dari predicate yang memuatnya.
- `transactions select`: pertahankan akses Admin/Operator dan kondisi
  Koperasi yang hanya mengizinkan transaksi dari batch milik pengguna sendiri
  dengan sumber `koperasi` atau `koperasi_ops_real`.
- Pertahankan policy terpisah yang memberi akses khusus Koperasi dan Akuntan.
- Constraint akhir hanya boleh menerima empat role aplikasi aktif.
- Guard RPC Riwayat KPM hanya boleh menerima Admin dan Operator.

## Penerapan Batch 2

Migration `supabase/migrations/20261231234648_retire_legacy_profile_roles.sql`
berhasil diterapkan di produksi dengan version
`20261231234648_retire_legacy_profile_roles`.

- Constraint aktif hanya menerima `admin`, `operator`, `koperasi`, dan
  `accountant`.
- Lima policy SELECT tidak lagi mengizinkan Viewer.
- Predicate Koperasi pada `transactions select` tetap mensyaratkan
  `created_by = auth.uid()`, batch milik pengguna yang sama, dan
  `source_type` `koperasi` atau `koperasi_ops_real`.
- Policy khusus Akuntan pada `accounts` dan `income_suppliers` tetap ada.
- RPC `private.sim_sppg_kpm_daily` hanya mengizinkan Admin/Operator dan
  mempertahankan signature, filter tanggal/hari kerja, filter dapur, kondisi
  `is_cleared = false`, serta ACL `authenticated` tanpa akses `PUBLIC`/anon.

Post-deployment query memastikan jumlah baris Viewer/Guest pada
`profiles`, `maker_profiles`, `maker_import_audit_revisions`,
`ops_real_audit`, dan marker role transaksi adalah nol. Tidak ada baris data
yang dihapus atau diubah oleh migration ini.

File SQL historis yang dahulu membuat atau mengubah akses Viewer/Guest tetap
dipertahankan sebagai rekam jejak. Migration Batch 2 adalah perubahan baru,
bukan penghapusan atau penulisan ulang migration lama.

## Kesimpulan

Frontend dan database sekarang sama-sama hanya mendukung empat role aplikasi:
Admin, Operator, Koperasi, dan Akuntan. Sisa izin Viewer/Guest telah dicabut
dari constraint, lima policy RLS, dan guard RPC. Tidak ada data pengguna atau
transaksi yang dihapus. File migration historis tetap dipertahankan.

Regression test statis pada
`tests/retired-role-backend-migration.test.mjs` tetap memeriksa constraint,
policy, predicate Koperasi, guard RPC, filter data KPM, dan ACL.
