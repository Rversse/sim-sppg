# Audit seluruh pull-request refs untuk source migration

Tanggal pemeriksaan: 1 Januari 2027  
Repository: `Rversse/sim-sppg` dan `Rversse/maker-pencairan`

## Cakupan GitHub refs

### SIM-SPPG

- GitHub API mengembalikan 351 PR, bernomor #1 sampai #351.
- Endpoint Git refs menyimpan 351 `refs/pull/<number>/head`, termasuk PR yang ditutup tanpa merge.
- Daftar file setiap PR diperiksa untuk path `supabase/migrations/**`, bukan hanya perubahan pada branch `main`.
- PR #349, #350, dan #351 juga diperiksa; ketiganya hanya mengubah dokumentasi, tanpa file migration aktif.
- Hasil pemindaian seluruh PR tidak menemukan source SQL tambahan yang cocok persis dengan 33 production-only names yang masih terbuka.

### Maker-Pencairan

- GitHub API mengembalikan 216 PR.
- Tiga PR yang ditutup tanpa merge adalah #57, #117, dan #205. Daftar file ketiganya tidak memuat SQL migration.
- PR relevan yang diperiksa secara khusus: #54 (HISTORY foundation), #60 (atomic HISTORY writes), #63 (performance cleanup), #168 (accountant-name source dan OPS Real actor snapshots), #170 dan #171 (KPM), serta #216 (Admin login lockout).
- PR #170 dan #171 berisi perubahan aplikasi untuk KPM harian independen; keduanya tidak menyertakan SQL migration untuk membentuk tabel dan RPC produksi.
- PR #168 memuat dua migration source yang sudah dicatat sebagai kandidat kuat sebelumnya.
- PR #216 memuat `20261226120000_maker_admin_login_lockout.sql`, juga sudah dicatat dalam 14 kandidat kuat.
- Pemeriksaan 17 commit yang mengubah `supabase/migrations` tetap menjadi dasar audit merged history; tidak ada tambahan source yang cocok dengan gap tersisa.

## Temuan PR SIM-SPPG yang berpotensi tampak mirip, tetapi bukan pasangan gap

| PR | Migration source | Alasan tidak dihitung sebagai recovery gap |
|---|---|---|
| #106 | `route_arutala_legacy_lain_lain_to_neutral_ops` | Scope dan tanggal berbeda dari production gap `route_ops_harian_arutala_to_neutral_ops`. |
| #116 | `guest_bank_limited_overview`, `secure_guest_bank_overview_function` | Ini alur guest bank lama, bukan migration retirement `remove_passwordless_guest_access_and_account`. |
| #170–#171 Maker | Tidak ada file SQL migration | Perubahan aplikasi KPM; tidak menutup delapan gap KPM yang tersisa. |
| #184–#187 | OPS Harian Pengawas / salary audit migrations | SQL historis nyata, tetapi version/name berbeda dari tiga production gap salary dan Arutala yang tercatat. |
| #214 | `support_arutala_bri_for_cihaur_sukaraja` | Menambah pemilihan rekening BRI; bukan `restore_neutral_arutala_aggregate_20261019`. |
| #215 | `require_neutral_mapping_for_gas_and_ops` | Validator flow GAS/OPS yang lebih baru; bukan source `allow_lain_lain_ops_disbursement` atau aggregate Arutala. |
| #264 | `distinguish_pic_school_posyandu_maker_duplicates` | Aturan deduplikasi PIC; bukan `consolidate_pic_incentive_category`. |
| #268 | `allow_security_salary_note_on_relawan_salary` | Perubahan note salary; bukan source untuk PIC/OPS dashboard gaps. |
| #269 | `include_neutral_ops_in_dashboard_arutala_status` | Perubahan dashboard OPS Neutral yang lebih baru; tidak membuktikan source `restore_neutral_arutala_aggregate_20261019`. |
| #278 | Security-definer search-path hardening | Hardening umum, bukan source untuk migration gap Maker Auth foundation. |
| #283 | `unify_maker_auth_identity` | Identity unification yang lebih baru; bukan sembilan migration foundation/auth yang belum ditemukan. |
| #315–#316 | Kitchen login lock expiry dan login lock recovery | Login-lock recovery akhir Desember; bukan source untuk sembilan migration Maker Auth November. |

## Source recovery yang terverifikasi melalui PR refs

Satu source baru yang cocok persis tetap PR #245:

- Production version/name: `20261208103038 / sim_sppg_kpm_realtime_version`
- Source: `supabase/migrations/20261208103038_sim_sppg_kpm_realtime_version.sql`
- Blob SHA: `b329b1a6780ef5a04f1dd296f88e1095e0604a23`
- PR head: `0fcf626e6d9ac63617071488e71fda257b085996`
- Branch: `sim-sppg-update-and-data-sync`

PR #245 sudah dicatat sebagai source recovered di register. Source tersebut tidak dipindahkan ke folder migration aktif dan tidak dijalankan ulang.

## Kesimpulan

- Source gap sebelum sweep PR refs: 33.
- Source SQL tambahan yang cocok persis ditemukan dalam sweep ini: 0.
- Source gap tersisa: **33**.
- Temuan yang hanya mirip secara fungsi atau berada pada tanggal/versi berbeda tetap dipisahkan sebagai kandidat historis, bukan dipaksakan menjadi pasangan migration produksi.

Cakupan ini membuktikan hasil pemeriksaan PR refs yang tersedia pada GitHub saat snapshot audit. Ini tidak dapat mengungkap object Git yang benar-benar tidak lagi reachable oleh GitHub, backup Codespaces lokal, backup eksternal, atau arsip deployment yang tidak terhubung ke repository.

## Batas keselamatan

Audit dokumentasi saja. Tidak ada perubahan file migration aktif, SQL execution, `supabase db push`, migration repair, atau perubahan database produksi. Tidak ada perubahan schema, data, function, policy, privilege, maupun migration history.
