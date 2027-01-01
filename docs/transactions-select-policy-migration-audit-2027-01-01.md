# Audit migration policy SELECT transaksi

Tanggal audit: 1 Januari 2027  
Project Supabase: `odtrmvghellmcefdwzfx`  
Repository: `Rversse/sim-sppg`  
Snapshot `main`: `56ebab8a7385cdd23d1e974e62811c6c8e544a59`

## Dua migration produksi-only

Metadata Supabase mencatat dua migration yang source SQL-nya tidak ditemukan
di folder migration atau riwayat path commit yang diperiksa:

| Version produksi | Name produksi | Status source |
|---|---|---|
| `20261114102606` | `restrict_transactions_select_to_admin_operator` | Source SQL tidak ditemukan. |
| `20261114102752` | `restore_transactions_select_policy` | Source SQL tidak ditemukan. |

Pencarian exact path berikut tidak mengembalikan commit sumber:

- `supabase/migrations/20261114102606_restrict_transactions_select_to_admin_operator.sql`
- `supabase/migrations/20261114102752_restore_transactions_select_policy.sql`

Pencarian nama file dan frasa migration pada repository utama juga tidak
menemukan file SQL. Tidak ada file dengan pola nama serupa pada tree
`supabase/migrations` yang dapat dipastikan sebagai alias.

## Policy final yang tersedia secara lokal dan diterapkan kemudian

File lokal
`supabase/migrations/20261231234648_retire_legacy_profile_roles.sql`
(blob SHA `fdf7e67062ad05742636a415f1901e80f20a612f`) menjatuhkan dan membuat
ulang policy `transactions select`.

Policy final tersebut mengizinkan:

- Admin dan Operator membaca transaksi.
- Koperasi membaca transaksi yang dibuat oleh user Koperasi yang sedang
  login, mempunyai `real_import_batch_id`, dan batch tersebut dibuat oleh
  user yang sama serta memiliki `source_type` `koperasi` atau
  `koperasi_ops_real`.
- Role lain tidak lolos predicate policy tersebut.

Migration ini juga mengganti constraint role profile menjadi empat role
aktif: `admin`, `operator`, `koperasi`, dan `accountant`.

## Kondisi catalog produksi pada 1 Januari 2027

Pemeriksaan read-only atas `public.transactions` menemukan:

- RLS aktif; `FORCE ROW LEVEL SECURITY` tidak aktif.
- `anon` tidak mempunyai SELECT/INSERT/UPDATE/DELETE.
- `authenticated` mempunyai privilege tingkat tabel untuk operasi CRUD,
  tetapi akses dibatasi oleh RLS policies.
- `service_role` mempunyai privilege CRUD.
- Policy SELECT bernama `transactions select` sama secara substantif dengan
  definisi pada migration `retire_legacy_profile_roles`.
- Policy lain membatasi INSERT/UPDATE/DELETE Admin, serta operasi tertentu
  Operator untuk `ops_disbursement_real` dengan kategori OPS dan kondisi
  record yang ketat.

## Interpretasi dan batas atribusi

Kondisi policy produksi saat ini sudah dibentuk ulang secara eksplisit oleh
migration `20261231234648_retire_legacy_profile_roles`. Karena migration itu
menghapus lalu membuat policy `transactions select` dengan predicate baru,
efek dua migration 14 November tidak dapat dibedakan lagi hanya dari
katalog policy saat ini.

Timeline commit repository sekitar 14 November yang diperiksa tidak memuat
penambahan source SQL untuk dua migration tersebut. Commit aplikasi yang
berada di sekitar rentang itu merupakan perubahan UI/settings salary, bukan
source SQL policy. Tidak ada dasar untuk mengklaim bahwa migration kedua
memiliki SQL tertentu atau bahwa ia mengembalikan tepat policy seperti yang
sekarang aktif.

Kesimpulan yang aman:

1. Kedua migration 14 November tetap **production-only/source SQL belum
   ditemukan**.
2. Policy final produksi telah direpresentasikan oleh migration role cleanup
   31 Desember yang source-nya tersedia dan version-nya cocok.
3. Kehadiran policy final tidak membuktikan detail intermediate state
   ataupun statement SQL dari kedua migration lama.
4. Jangan membuat migration pengganti, mengubah migration history, menjalankan
   `migration repair`, atau menggunakan `supabase db push` untuk menutup
   gap ini.

Dua nama tersebut tetap termasuk dalam 52 production-only names yang belum
terpetakan setelah normalisasi.

Audit ini hanya membaca metadata dan katalog produksi. Tidak ada schema,
policy, privilege, data, atau migration history yang diubah.
