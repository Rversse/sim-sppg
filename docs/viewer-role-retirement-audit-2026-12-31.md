# Audit Pensiun Role Viewer — 31 Desember 2026

## Hasil audit aplikasi

Role `viewer` sudah tidak didukung oleh aplikasi SIM-SPPG. Referensi aktif yang dibersihkan pada PR ini:

- `src/features/auth/auth-types.ts`: menghapus Viewer dari `UserRole`.
- `src/features/auth/auth-provider.tsx`: menolak profile dengan role Viewer; role di luar Admin, Operator, Koperasi, dan Akuntan tetap tidak valid.
- `src/features/auth/role-policy.ts`: Bank dan Riwayat KPM hanya mengizinkan Admin dan Operator.
- `src/app/AppLayout.tsx`: menghapus label Viewer.
- `src/pages/DefaultRoute.tsx`, `LoginPage.tsx`, dan `UnauthorizedPage.tsx`: menghapus redirect dan rute pulang khusus Viewer.
- `tests/role-policy.test.mjs`: menambahkan regresi bahwa Viewer tidak memiliki permission aplikasi.
- `README.md`: menghapus Viewer dari daftar role aplikasi.

Seluruh 79 file TypeScript/TSX di `src/`, enam Edge Function, 136 migration SQL, dokumentasi/test pendamping, dan snapshot schema diperiksa untuk referensi `viewer`.

## Temuan database yang sengaja tidak diubah

Snapshot produksi `supabase/baseline/public-schema-snapshot.sql` masih menunjukkan:

- Constraint `profiles_role_check` mengizinkan nilai `viewer`.
- Kebijakan SELECT untuk `accounts`, `bank_transactions`, `income_suppliers`, `transactions`, dan `sim_sppg_kpm_version` masih mencantumkan `viewer`.

Referensi serupa juga terdapat pada migration historis berikut:

- `20261117112150_koperasi_real_entry.sql`
- `20261117161500_guest_bank_limited_overview.sql`
- `20261123195000_koperasi_ops_real_entry.sql`
- `20261203093000_expose_maker_kpm_to_sim_sppg.sql`
- `20261226131000_optimize_rls_auth_initplan.sql`
- `20261230090000_unify_maker_auth_identity.sql`
- `20261230100000_exclude_cleared_kpm_from_sim_history.sql`

Satu migration lama, `20260922110000_finalize_transaction_flow_rules.sql`, sudah menghapus policy Viewer yang lebih lama. File migration historis dan snapshot tidak diedit karena keduanya harus tetap mencerminkan sejarah dan kondisi produksi saat dicatat.

## Dampak dan batasan

Setelah perubahan aplikasi ini, role Viewer ditolak oleh validasi AuthProvider dan tidak mendapat navigasi, redirect, maupun permission frontend. Namun, ini **tidak mencabut hak Viewer pada PostgreSQL/RLS atau guard RPC yang masih ada**. JWT lama atau pemanggilan Supabase langsung masih dapat dievaluasi oleh kebijakan database yang tercantum di snapshot.

Pencabutan penuh di backend membutuhkan migration baru yang mengubah constraint, policy RLS, dan guard RPC. Pekerjaan tersebut tidak dilakukan pada PR ini karena lingkup Batch 5 saat ini tidak mengizinkan perubahan database. Sebelum migration backend disiapkan, keberadaan profile Viewer aktif harus diverifikasi secara read-only; tidak ada profile, akun, token, atau data transaksi yang diubah pada audit ini.

Role Guest adalah jalur overview terbatas yang berbeda dari role Viewer dan tidak diubah oleh PR ini.
