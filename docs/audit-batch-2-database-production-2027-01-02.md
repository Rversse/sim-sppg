# Audit Batch 2 — Database, RPC, RLS, dan Production Integrity

Tanggal audit: 2 Januari 2027  
Repository: `Rversse/sim-sppg`  
Supabase project: `odtrmvghellmcefdwzfx`  
Branch dasar: `main`  
Commit dasar: `70de44fafc0ccffd4927b7666b4cd89211dea298`

## Ringkasan

Project Supabase berstatus `ACTIVE_HEALTHY`, menggunakan PostgreSQL 17.6.1.121. Audit read-only terhadap katalog produksi dan Supabase advisors mengonfirmasi bahwa perubahan hardening terbaru sudah tercermin di database.

Tidak ada DDL, migration repair, data update, privilege change, atau perubahan business data yang dijalankan selama audit ini.

## 1. RPC dan SECURITY DEFINER

Pemeriksaan katalog PostgreSQL menunjukkan:

- Implementasi SECURITY DEFINER internal berada di schema `maker_private`.
- Schema `maker_private` tidak memberi USAGE kepada `anon`; USAGE diberikan kepada `authenticated` dan `service_role`.
- 20 fungsi SECURITY DEFINER yang masih berada di schema `public` tidak dapat dieksekusi oleh `anon` maupun `authenticated`; privilege EXECUTE yang terdeteksi hanya untuk `service_role`.
- Public RPC wrappers yang diperiksa menggunakan SECURITY INVOKER, bukan SECURITY DEFINER.
- Pemeriksaan tidak mengubah function body atau grants.

Temuan ini membedakan fungsi internal/trigger dan jalur service-role dari RPC browser-facing. Keberadaan SECURITY DEFINER di schema public saja tidak cukup untuk menyimpulkan endpoint dapat dipanggil publik; EXECUTE privilege juga harus diperiksa.

## 2. RLS dan table grants

Supabase security linter melaporkan 14 tabel dengan RLS aktif tanpa policy. Pemeriksaan privilege langsung terhadap tabel-tabel tersebut menemukan:

- Tidak ada SELECT atau INSERT untuk `anon`.
- Tidak ada SELECT atau INSERT untuk `authenticated`.
- 13 tabel memberikan SELECT/INSERT kepada `service_role`.
- `public.maker_bootstrap_state` tidak memberikan SELECT/INSERT kepada ketiga role yang diperiksa.

Dengan demikian, 14 temuan tersebut tidak menunjukkan akses browser langsung yang terbuka. `maker_bootstrap_state` juga tidak boleh diberi policy/grant baru tanpa bukti consumer dan kebutuhan akses.

Linter tidak lagi melaporkan temuan `multiple_permissive_policies` setelah konsolidasi delapan kelompok policy pada PR #356.

## 3. Index dan performance

Supabase performance linter masih mencatat 27 index sebagai belum digunakan pada statistik yang tersedia.

Tidak ada index yang dihapus. Statistik belum digunakan tidak membuktikan index aman dihapus: index mungkin mendukung query jarang, constraint, atau workload tertentu. Penghapusan memerlukan pemeriksaan definisi index, constraint, query workload representatif, dan dampak write/read terlebih dahulu.

Health linter pada pemeriksaan ini tidak mengembalikan temuan.

## 4. Migration integrity

- Migration produksi terbaru yang terlihat adalah `20270101150512_harden_rpc_visibility_and_consolidate_rls`.
- Audit provenance sebelumnya mencatat 33 nama migration production-only yang source SQL-nya belum ditemukan.
- Ada pula tiga kelompok nama migration duplikat pada metadata produksi.
- Temuan provenance tersebut bukan bukti bahwa schema produksi gagal atau migration perlu dijalankan ulang.

**Tidak dilakukan** `supabase db push`, migration repair, replay migration, penyalinan source kandidat ke folder aktif, atau penghapusan migration historis. Source yang belum ditemukan harus tetap dicatat sebagai gap sampai ada bukti historis yang cocok; jangan merekonstruksi SQL dari katalog akhir produksi.

## 5. PostgREST timeout log

Pada rentang 1 Januari 2027 00:00–24:00 UTC, pencarian log PostgREST menemukan satu pesan:

`Warp server error: Thread killed by timeout manager`

Pesan ini adalah event internal timeout-manager. Satu event tersebut tidak membuktikan request aplikasi gagal. Log yang tersedia pada event itu tidak membawa request path atau trace identifier untuk menghubungkannya dengan transaksi tertentu.

Tidak ada perubahan database timeout setting yang dilakukan berdasarkan satu event tanpa korelasi request. Upgrade service version Supabase tetap merupakan tindakan operasional terpisah melalui Project Settings → Service Versions; tindakan itu tidak dapat dilakukan lewat migration PR dan memerlukan jadwal upgrade yang sesuai.

## 6. Keputusan dan batas keselamatan

- Tidak menambahkan policy untuk tabel internal yang tidak memberi akses tabel ke browser roles.
- Tidak mengubah privilege fungsi atau schema.
- Tidak menghapus 27 index yang belum digunakan.
- Tidak menjalankan ulang migration untuk menutup 33 source gaps.
- Tidak mengubah transaksi, saldo, mapping, role, atau data produksi.
- Tidak mengubah service version Supabase.

## Kesimpulan

Pemeriksaan read-only mengonfirmasi hardening RPC/RLS yang telah diterapkan. Temuan yang tersisa bersifat provenance migration, linter metadata yang perlu ditinjau berdasarkan consumer/workload, serta satu event timeout-manager yang belum dapat dikorelasikan ke request aplikasi.

Batch ini mencatat hasil verifikasi produksi tanpa membuat perubahan database yang tidak diperlukan. Upgrade service version tetap menjadi satu tindakan operasional di dashboard Supabase.
