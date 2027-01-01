# Audit branch PR tertutup dan source migration yang belum merge

Tanggal audit: 1 Januari 2027  
Repository: `Rversse/sim-sppg`  
Cakupan: seluruh 350 pull request yang dikembalikan GitHub API untuk repository ini, termasuk PR closed tanpa merge.

## Metode

- Mengambil seluruh halaman daftar PR (350 PR).
- Memisahkan PR yang ditutup tanpa merge.
- Memeriksa daftar file setiap PR yang tidak di-merge, khususnya `supabase/migrations/**`.
- Memeriksa blob/file SQL dari branch PR dan mencocokkan version/name dengan daftar production-only.
- Tidak menjalankan SQL, tidak melakukan `supabase db push`, tidak menjalankan migration repair, dan tidak mengubah database produksi.

## Enam PR yang ditutup tanpa merge

| PR | Judul | File migration | Hasil |
|---|---|---|---|
| #302 | Move Maker-Pencairan tabs into SIM-SPPG sidebar | Tidak ada | Tidak relevan dengan source SQL. |
| #245 | Improve SIM-SPPG update handling and data freshness | `20261208103038_sim_sppg_kpm_realtime_version.sql` | **Source recovered**; cocok persis dengan production version/name. |
| #55 | Add centralized Data Rekening mapping for Maker imports | `20261014110000_add_shared_disbursement_mappings.sql` | Draft awal; bukan tambahan source gap yang terverifikasi. PR #56 memiliki file final pada jalur/tujuan sama dengan blob berbeda dan filename yang diselaraskan. |
| #54 | Polish Import Maker navigation and shared dropdowns | Tidak ada | Tidak relevan dengan source SQL. |
| #42 | feat: audited and secure Maker-Pencairan import | Empat migration importer | Keempatnya sudah dicatat sebagai source recovered di bagian A2 register; tidak menambah recovery baru. |
| #37 | fix: samakan header keseluruhan dan warna plus minus print | Tidak ada | Tidak relevan dengan source SQL. |

## Recovery baru: PR #245

PR #245 ditutup tanpa merge pada 8 Desember 2026. Head commit PR adalah `0fcf626e6d9ac63617071488e71fda257b085996`, branch `sim-sppg-update-and-data-sync`.

File migration tercatat sebagai file added pada PR:

- Path: `supabase/migrations/20261208103038_sim_sppg_kpm_realtime_version.sql`
- Production version: `20261208103038`
- Production name: `sim_sppg_kpm_realtime_version`
- Blob SHA: `b329b1a6780ef5a04f1dd296f88e1095e0604a23`
- Jumlah baris: 147

Nama file dan version/name metadata produksi cocok langsung. Isi file pada branch berisi marker `sim_sppg_kpm_version`, fungsi touch/trigger untuk perubahan `maker_kpm_daily` dan `maker_drafts`, serta setup Realtime publication.

**Status branch:** `sim-sppg-update-and-data-sync` masih muncul pada daftar branch aktif ketika audit dilakukan. Jadi source ini ditemukan pada branch yang masih ada dan PR yang ditutup tanpa merge, bukan branch yang terbukti telah dihapus.

PR #245 body juga menyatakan migration diterapkan dan marker/trigger/publication diverifikasi. Namun Git blob hanya membuktikan source yang tersimpan pada branch; Supabase migration history tidak menyimpan SQL execution hash. Karena itu klasifikasinya adalah source recovered dengan provenance Git kuat, bukan byte-level execution-hash verification.

## PR #55 dan #56: jangan salah atribusi

PR #55 menambahkan draft `20261014110000_add_shared_disbursement_mappings.sql` dengan blob SHA `b12aa62fccb1a893082fc40bee62bc09eee94fa6`.

PR #56 kemudian menambahkan file dengan path yang sama, tetapi blob SHA berbeda: `6d37f6a191c8e55fd46e1456a7bbfdfbd3e0a199`. Versi final ini tercatat di repository dengan filename yang diselaraskan ke `20261014062059_add_shared_disbursement_mappings.sql`. Karena ada revisi isi, draft PR #55 tidak boleh dipakai sebagai pengganti file final atau dihitung sebagai source recovery terpisah.

## Dampak pada register

- Sebelum pemeriksaan PR closed/unmerged: 34 source gap.
- Satu source KPM `sim_sppg_kpm_realtime_version` recovered dari PR #245.
- Setelah pemeriksaan: **33 source gap tersisa**.
- Empat source importer dari PR #42 tetap dihitung sebagai empat source recovered yang sudah dicatat sebelumnya.
- PR #55 tidak menambah recovery baru.
- Tiga PR lain tidak memiliki file migration.

## Batas keselamatan

Audit ini bersifat dokumentasi dan pembuktian provenance. Tidak ada file migration aktif yang ditambahkan, dihapus, atau diubah. Tidak ada perubahan database produksi, schema, data, privilege, function, policy, atau migration history. Jangan menjalankan migration recovered ini ulang atau memasukkannya ke folder migration aktif tanpa audit clean-install dependency chain dan keputusan deployment terpisah.
