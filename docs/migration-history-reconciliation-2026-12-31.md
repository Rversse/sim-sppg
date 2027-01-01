# Rekonsiliasi migration lokal dan produksi — status 1 Januari 2027

Project: `odtrmvghellmcefdwzfx` (SIM-SPPG)  
Repository: `Rversse/sim-sppg`  
Branch: `main`  
Snapshot source commit: `86598bdad01b76b07b21576a4f473a0cd412a12f`

## Status terkini setelah penerapan Batch 2

Pembaruan ini dibuat setelah migration `retire_legacy_profile_roles` berhasil
diterapkan pada project produksi.

| Pemeriksaan | Hasil saat ini |
|---|---:|
| File migration lokal pada `main` | 137 |
| Catatan migration produksi | 187 |
| Nama unik di produksi | 184 |
| Nama cocok persis | 129 |
| Nama cocok dengan version ID sama setelah penyelarasan 56 file | 129 |
| Nama cocok tetapi version ID berbeda | 0 |
| File/nama yang hanya ada di lokal (pencocokan nama persis) | 8 |
| Nama unik produksi yang tidak cocok persis | 55 |
| Nama lokal-only setelah normalisasi prefix timestamp | 5 |
| Nama produksi belum terpetakan setelah normalisasi prefix timestamp | 52 |

Tiga record produksi menyimpan prefix timestamp tambahan di kolom `name`.
Setelah dinormalisasi, ketiganya mempunyai file lokal dengan version ID yang
sama; perbedaan yang tersisa hanya format kolom `name`, bukan version.

File role cleanup disinkronkan ke version produksi yang sebenarnya:

- Produksi: `20261231234648_retire_legacy_profile_roles`
- Lokal: `supabase/migrations/20261231234648_retire_legacy_profile_roles.sql`

Tiga nama production migration tetap tercatat ganda dengan version berbeda:
`split_gas_and_ops_disbursement`,
`dashboard_summary_gas_compatibility`, dan
`maker_history_daily_snapshot_foundation`.

Migration Batch 2 sudah aktif di produksi. Sebanyak 56 file kini
selaras dengan version produksinya: 49 rename nama persis, enam alias migration
yang diverifikasi lewat commit/blob, dan satu migration PIC duplicate yang
baru diterapkan di produksi. Isi SQL pada rename tidak berubah. Masih ada
lima nama lokal-only dan 52 nama produksi yang belum terpetakan setelah
normalisasi prefix.

Migration PIC duplicate kini tercatat sebagai:
- Produksi: `20270101000938_distinguish_pic_school_posyandu_maker_duplicates`
- Lokal: `supabase/migrations/20270101000938_distinguish_pic_school_posyandu_maker_duplicates.sql`

Audit sumber historis Maker-Pencairan menemukan 14 kandidat sumber untuk
migration produksi-only. Kandidat dan bukti commit/blob dicatat di
`docs/maker-pencairan-migration-source-audit-2027-01-01.md`; file SQL belum
dipindahkan ke folder migration aktif karena beberapa dependency historis,
terutama rantai KPM, masih belum lengkap.

Pemeriksaan tambahan membandingkan kandidat Maker
`ops_real_one_per_kitchen_date` dengan rantai OPS Real SIM-SPPG yang
sudah mempunyai source lokal. Kandidat Maker membuat trigger satu transaksi
per dapur/tanggal dan tidak cocok dengan aturan identitas transaksi SIM-SPPG
yang saat ini berlaku. Perbandingan rinci ada di
`docs/maker-pencairan-migration-source-audit-2027-01-01.md`; file Maker
tersebut tidak dipetakan ke migration produksi manapun.

Sembilan migration autentikasi/keamanan Maker juga diperiksa. Source SQL-nya
belum ditemukan di repository, sementara objek database dan alur Edge Function
terkait masih aktif. Bukti schema, ACL, dan batas audit dicatat di
`docs/maker-auth-migration-source-audit-2027-01-01.md`.

Jangan menjalankan `supabase db push` sampai lima file lokal-only dan 52
record produksi yang belum terpetakan direkonsiliasi. Jangan membuat SQL
pengganti berdasarkan nama atau schema saat ini.

Audit lanjut menemukan dua migration produksi-only untuk Transfer Lainnya
(`add_other_income_transactions` dan
`add_standalone_other_income_transaction_flow`) yang kemungkinan sudah
disupersesi oleh `simplify_transfer_lainnya_into_income` pada version
`20261008043226`. Source SQL kedua migration awal belum ditemukan, sehingga
keduanya tetap termasuk dalam 52 nama produksi yang belum terpetakan. Lihat
`docs/transfer-lainnya-migration-audit-2027-01-01.md`.

Audit importer Maker juga menemukan empat migration produksi-only
(`import_maker_transactions`, `enforce_maker_source_amount`,
`harden_maker_batch_duplicates`, `validate_real_ops_mapping`) yang source SQL
awalnya belum ditemukan. Checkpoint berikutnya sudah memiliki source lokal
yang terverifikasi di commit `025b288`, tetapi tidak cukup untuk merekonstruksi
empat migration awal. Bukti fungsi, tabel batch, RLS, dan ACL dicatat di
`docs/maker-import-migration-source-audit-2027-01-01.md`. Keempat nama tetap
termasuk dalam 52 production-only names.

Audit Guest/passwordless menemukan satu migration produksi-only
`remove_passwordless_guest_access_and_account` (version
`20261208001805`) yang source SQL-nya tidak ditemukan. Database produksi
sekarang tidak mempunyai role Guest, profile username `guest`, guest-specific
function, table, atau policy. Dua migration lama yang membangun overview bank
Guest masih ada dalam folder lokal; keduanya membuat helper Guest-only.
Perbedaan clean-install dan bukti live dicatat di
`docs/guest-access-retirement-migration-audit-2027-01-01.md`. Source SQL
pensiun Guest tetap belum terverifikasi dan masih dihitung dalam 52
production-only names.

Audit lanjutan 2 November menemukan tiga migration produksi-only terkait
OPS Harian dan salary mapping: `support_accountant_and_nutritionist_salary_mappings`,
`route_ops_harian_arutala_to_neutral_ops`, dan
`verify_ops_harian_arutala_source_identity`. Source SQL ketiganya belum
ditemukan. Dua migration lanjutan salary mapping pada version
`20261102040004` dan `20261102040023` tersedia secara lokal dan cocok dengan
production history; bukti schema dan function aktif dicatat di
`docs/maker-ops-harian-mapping-migration-audit-2027-01-01.md`. Tiga gap ini
tetap termasuk dalam 52 production-only names.

Audit Lain-lain/Arutala tanggal 19 Oktober menemukan dua migration
produksi-only: `allow_lain_lain_ops_disbursement` (version
`20261019094202`) dan `restore_neutral_arutala_aggregate_20261019` (version
`20261019112221`). Source SQL keduanya belum ditemukan. Perilaku importer
Lain-lain/OPS dan agregasi netral Arutala tampak pada definisi produksi saat
ini, tetapi file lokal generic-neutral dan dashboard yang mirip memiliki
scope/version berbeda dan tidak dipakai sebagai alias. Rinciannya ada di
`docs/lain-lain-arutala-aggregate-migration-audit-2027-01-01.md`; kedua gap
tetap masuk dalam hitungan 52 production-only names.

Audit policy `transactions SELECT` juga menemukan dua migration
production-only tanggal 14 November: `restrict_transactions_select_to_admin_operator`
(version `20261114102606`) dan `restore_transactions_select_policy`
(version `20261114102752`). Source SQL keduanya tidak ditemukan. Policy
produksi saat ini sama dengan policy final yang dibentuk oleh
`retire_legacy_profile_roles` (version `20261231234648`): Admin/Operator
dapat membaca transaksi, Koperasi hanya transaksi batch miliknya yang
bersumber dari Koperasi. Ini mengonfirmasi kondisi final, bukan isi atau urutan
dua migration lama. Rincian: 
`docs/transactions-select-policy-migration-audit-2027-01-01.md`.

Audit lanjutan menemukan dua migration production-only lain:
`consolidate_pic_incentive_category` (version `20261009020112`) dan
`canonicalize_ops_harian_dashboard_flow` (version `20261013133050`).
Source SQL keduanya belum ditemukan. Source lokal
`map_ops_harian_to_ops_disbursement` (version `20261013132531`) memang
mengubah importer Maker, tetapi bukan migration dashboard canonicalization.
Kondisi operational_type PIC dan agregasi dashboard saat ini dicatat di
`docs/pic-incentive-and-ops-dashboard-migration-audit-2027-01-01.md`.
Kedua gap tetap termasuk dalam 52 production-only names.

Audit tambahan Maker HISTORY/actor dan Admin lockout menemukan tiga
migration production-only tanpa source SQL lokal:
`revert_misplaced_maker_history_foundation_from_sim_sppg` (version
`20261116154220`), `capture_maker_history_actor_names` (version
`20261202133613`), dan
`correct_maker_admin_login_lockout_rpc_contract` (version
`20261226005533`). Git commit revert HISTORY menghapus file sementara dari
SIM-SPPG, tetapi bukan source SQL migration revert. Dua trigger actor-name
dan kontrak RPC lockout aktif saat ini sudah dicatat tanpa menganggapnya
sebagai bukti isi migration yang hilang. Rincian:
`docs/maker-history-revert-actor-and-lockout-migration-audit-2027-01-01.md`.
Ketiga nama tetap termasuk dalam 52 production-only names.

Untuk KPM, sembilan migration produksi-only setelah integrasi awal telah
dicatat beserta struktur tabel, history, fungsi, dan privilege produksi.
Source SQL untuk rantai ini belum ditemukan secara lengkap; lihat bagian KPM
di `docs/maker-pencairan-migration-source-audit-2027-01-01.md`. Jangan
memulihkan sebagian rantai tersebut ke folder migration aktif.

---

## Audit lima file lokal-only — verifikasi produksi 1 Januari 2027

Lima file berikut masih tidak mempunyai pasangan nama/version yang tepat pada
metadata migration produksi setelah normalisasi prefix. Pemeriksaan read-only
terhadap definisi fungsi dan view aktif membuktikan sebagian efeknya masih ada
di produksi, tetapi keberadaan efek tidak otomatis membuktikan bahwa SQL file
tersebut pernah dijalankan sebagai migration bernama sama.

| File lokal-only | Hasil pemeriksaan produksi | Status rekonsiliasi |
|---|---|---|
| `20261026181000_allow_ops_category_neutral_flow.sql` | Validator aktif mewajibkan mapping Neutral untuk transaksi GAS dan OPS. Migration produksi `20261205000756_require_neutral_mapping_for_gas_and_ops` tercatat dan menerapkan aturan yang lebih luas. | **Tersupersesi** oleh migration produksi yang lebih baru. Jangan jalankan ulang versi lokal yang lebih sempit. |
| `20261117143000_support_warungbitung_rab_b3_output.sql` | `import_maker_transactions` aktif mengenali label RAB B3 dan header counter. Migration produksi `20261125074052_validate_maker_request_header_markers` tercatat, tetapi sumber lengkap perubahan RAB B3 belum dapat dipasangkan ke satu record produksi. | Efek utama **terlihat aktif**; provenance SQL lengkap masih belum terbukti. Pertahankan file dan jangan replay. |
| `20261203093000_expose_maker_kpm_to_sim_sppg.sql` | RPC KPM aktif kini membaca `maker_kpm_daily`, mengecualikan baris yang sudah cleared, dan membatasi akses ke Admin/Operator. Riwayat produksi mencatat `20261208103038_sim_sppg_kpm_realtime_version`, `20261230135928_exclude_cleared_kpm_from_sim_history`, serta role cleanup `20261231234648`. | Implementasi awal sudah **digantikan rantai migration berikutnya**. Jangan replay fungsi awal yang membaca `maker_drafts`. |
| `20261208110000_include_gas_in_balance_ledger.sql` | View aktif `kitchen_balance_ledger` memuat transaksi GAS, event `auto_gas`, dan audit yang belum terklasifikasi. Riwayat produksi mencatat beberapa rebuild view, tetapi tidak ada record dengan nama `include_gas_in_balance_ledger`. | Efek GAS **terlihat aktif**, tetapi migration sumber persisnya belum terpetakan. Jangan jalankan file lokal karena dapat menimpa versi view yang lebih baru. |
| `20261216130000_include_neutral_ops_in_dashboard_arutala_status.sql` | Fungsi aktif `get_dashboard_daily_status` menghitung transaksi Neutral GAS dan OPS pada rekening Koperasi Arutala yang termapping Neutral. Migration produksi `20261205000803_fix_dashboard_daily_gas_neutral_mapping` hanya memuat kondisi GAS; record untuk tambahan OPS belum ditemukan. | Efek GAS+OPS **terlihat aktif**, tetapi pencatatan migration sumber persisnya belum terpetakan. Jangan replay fungsi lokal. |

Pemeriksaan tersebut membaca definisi fungsi/view produksi dan metadata migration;
tidak mengubah schema, data, atau migration history. Kelima file memiliki efek yang terlihat pada definisi schema produksi saat ini;
namun dua di antaranya mempunyai pengganti yang lebih jelas pada rantai migration
produksi. Tidak satu pun boleh otomatis dihapus atau dianggap aman untuk dijalankan ulang. Dua kasus yang sudah mempunyai pengganti produksi yang lebih jelas
(`allow_ops_category_neutral_flow` dan implementasi awal RPC KPM) tetap
dipertahankan sebagai artefak historis sampai seluruh urutan source dibuktikan.

**Keputusan deployment:** jangan jalankan `supabase db push`. Lima file ini
belum boleh dipakai sebagai daftar pending migration; statusnya harus
direkonsiliasi terhadap urutan source SQL dan metadata produksi lebih lanjut.

---

## Penyelarasan 49 prefix version

Seluruh 49 pasangan di bawah mempunyai nama migration yang sama pada file
lokal dan metadata produksi. Untuk tiap file, blob SHA terkini di `main`
cocok dengan blob SHA pada commit GitHub terakhir yang menyentuh file itu.
Waktu commit berada di sekitar waktu version produksi. Penyelarasan ini hanya
mengganti prefix filename; isi SQL (blob) tidak berubah.

| Migration | Prefix lokal lama | Version produksi / prefix baru |
|---|---:|---:|
| `add_real_ops_transaction_type` | `20260921213000` | `20260921143642` |
| `add_dashboard_daily_status_rpc` | `20260923120000` | `20260923054354` |
| `add_sppg_rent_transaction_type` | `20261005150000` | `20261005083326` |
| `allow_sppg_rent_transaction_flow` | `20261005162000` | `20261005085034` |
| `map_ops_harian_to_ops_disbursement` | `20261013202200` | `20261013132531` |
| `match_maker_operational_accounts_by_recipient` | `20261013233000` | `20261013145259` |
| `align_cipetir_sppg_rent_recipient` | `20261013234000` | `20261013145608` |
| `campakamulya_sppg_rent_only_maker_import` | `20261013235000` | `20261013151850` |
| `scope_operational_maker_import` | `20261013235900` | `20261013153556` |
| `keep_vehicle_rent_duplicate_detection` | `20261013235930` | `20261013153927` |
| `import_combined_pic_incentive_as_school` | `20261015120000` | `20261015052657` |
| `import_ops_real_without_account` | `20261015133000` | `20261015063723` |
| `support_masked_maker_output` | `20261016080000` | `20261016004604` |
| `accept_facility_incentive_maker_label` | `20261016093000` | `20261016032749` |
| `dashboard_operational_mapping_types` | `20261016113000` | `20261016042627` |
| `allow_lain_lain_transaction_category` | `20261019201000` | `20261019114816` |
| `allow_blocked_lain_lain_audit_without_account_identity` | `20261020161000` | `20261020090515` |
| `validate_custom_ops_harian_as_ops_disbursement` | `20261028100000` | `20261028063820` |
| `unify_real_import_combined_sections` | `20261102130000` | `20261102135059` |
| `add_kitchen_salary_allocations` | `20261114170000` | `20261114110818` |
| `koperasi_amount_only_edit_delete` | `20261117151000` | `20261117150507` |
| `guest_bank_limited_overview` | `20261117161500` | `20261117160444` |
| `secure_guest_bank_overview_function` | `20261117162000` | `20261117160610` |
| `koperasi_ops_real_entry` | `20261123195000` | `20261123152828` |
| `consolidate_koperasi_batch_read_policies` | `20261123201000` | `20261123153038` |
| `koperasi_real_history_category` | `20261124101500` | `20261123222445` |
| `koperasi_ops_real_arutala_sources` | `20261124110000` | `20261123223808` |
| `add_ops_disbursement_real_flow` | `20261124130000` | `20261124122313` |
| `validate_maker_request_header_markers` | `20261125160000` | `20261125074052` |
| `realtime_data_consistency` | `20261125180000` | `20261125081820` |
| `ops_real_unique_kitchen_date_guard` | `20261127073000` | `20261127070017` |
| `ops_real_normalize_duplicate_notes` | `20261127100000` | `20261127081601` |
| `ops_harian_pengawas_placeholder_audit_identity_bypass` | `20261202100500` | `20261202100116` |
| `add_kitchen_balance_ledger` | `20261207070000` | `20261207074612` |
| `add_balance_ledger_event_order` | `20261207090000` | `20261207074751` |
| `lock_balance_opening_anchor` | `20261207091000` | `20261207075114` |
| `aggregate_kitchen_balance_ledger_movements` | `20261207114749` | `20261207114843` |
| `include_all_eligible_balance_audit_rows` | `20261207115000` | `20261207115041` |
| `correct_balance_reductions_and_snapshot_basis` | `20261207123000` | `20261207120141` |
| `anchor_remaining_balance_to_snapshot_date` | `20261207124500` | `20261207120525` |
| `fix_remaining_balance_snapshot_amount` | `20261207125000` | `20261207120555` |
| `harden_vehicle_rent_trigger_function` | `20261226121000` | `20261226005520` |
| `harden_security_definer_search_paths` | `20261226130000` | `20261226014404` |
| `optimize_rls_auth_initplan` | `20261226131000` | `20261226014408` |
| `add_missing_foreign_key_indexes` | `20261226132000` | `20261226014413` |
| `unify_maker_auth_identity` | `20261230090000` | `20261230033406` |
| `exclude_cleared_kpm_from_sim_history` | `20261230100000` | `20261230135928` |
| `kitchen_login_lock_expiry` | `20261231120000` | `20261231141011` |
| `login_lock_recovery` | `20261231130000` | `20261231141014` |

Pencocokan blob dan waktu commit merupakan bukti provenance dari repository;
riwayat Supabase menyimpan version/name, bukan salinan SQL yang dieksekusi.
Karena itu, catatan ini tidak mengklaim mempunyai hash SQL yang disimpan
langsung oleh Supabase. Tidak ada SQL yang dijalankan ulang atau diubah
sebagai bagian dari penyelarasan ini.

### Enam alias migration yang telah diselaraskan

Keenam file di bawah memiliki blob SHA lokal yang sama dengan blob pada commit
GitHub yang memperkenalkan file; commit tersebut berada di sekitar timestamp
version produksi. Nama file kini diselaraskan dengan metadata produksi tanpa
mengubah isi SQL.

| File lokal sebelumnya | File setelah diselaraskan |
|---|---|
| `20261005151000_add_sppg_rent_to_dashboard_summary.sql` | `20261005083536_add_sppg_rent_dashboard_summary.sql` |
| `20261006143000_replace_checklist_with_operational_transactions.sql` | `20261006143618_replace_daily_disbursement_checklist_with_operational_transactions.sql` |
| `20261019183000_support_generic_neutral_lain_lain.sql` | `20261019111740_support_generic_neutral_lain_lain_20261019.sql` |
| `20261019194000_restrict_lain_lain_allow_destinations.sql` | `20261019113224_restrict_lain_lain_allow_destinations_20261019.sql` |
| `20261019195000_allow_arutala_income_mapping_for_lain_lain.sql` | `20261019113618_allow_arutala_income_mapping_for_lain_lain_20261019.sql` |
| `20261019200000_restrict_lain_lain_ops_mapping_resolution.sql` | `20261019113947_restrict_lain_lain_ops_mapping_resolution_20261019.sql` |

Setelah seluruh penyelarasan di atas, 129 nama migration lokal cocok persis
dengan metadata produksi dan seluruh 129 version ID-nya sama. Masih ada delapan
file lokal-only menurut pencocokan nama persis; tiga di antaranya cocok setelah
prefix timestamp pada nama produksi dinormalisasi, sehingga tersisa lima nama
lokal-only. Ada 52 nama produksi yang belum mempunyai pasangan file lokal yang
dapat diverifikasi. Jangan menghapus atau menggabungkan migration historis
hanya karena tampak serupa.

---

## Snapshot baseline sebelum penerapan Batch 2

## Ringkasan hasil read-only

| Pemeriksaan | Hasil |
|---|---:|
| File migration lokal | 136 |
| Catatan migration produksi | 185 |
| Nama migration unik di produksi | 182 |
| Nama yang cocok antara lokal dan produksi | 121 |
| Nama cocok dengan version ID yang sama | 72 |
| Nama cocok tetapi version ID berbeda | 49 |
| Nama yang hanya ada di lokal | 15 |
| Nama unik yang hanya ada di produksi | 61 |
| Version ID sama tetapi nama berbeda | 1 |

Produksi memiliki tiga nama migration yang tercatat dua kali dengan version
berbeda. Karena itu jumlah record produksi (185) lebih besar dari jumlah nama
unik (182).

## Perbedaan version yang perlu diperhatikan

Sebanyak 49 migration memiliki nama sama tetapi version ID lokal berbeda dari
catatan produksi. Jangan mengganti prefix filename berdasarkan tebakan.
Version migration yang sudah tercatat di produksi harus direkonsiliasi terhadap
SQL sumber dan urutan perubahan aslinya.

Satu benturan tambahan terdeteksi:

- Lokal: `20261130121355_ops_arutala_real_optional_notes.sql`
- Produksi: version `20261130121355`, name
  `20261130121500_ops_arutala_real_optional_notes`

Nama lokal itu dihitung sebagai local-only dan nama produksi dihitung sebagai
production-only. Kecocokan angka version saja bukan bukti bahwa kedua migration
memiliki isi SQL yang sama.

## Nama yang hanya ada di lokal (15)

- `add_sppg_rent_to_dashboard_summary`
- `allow_arutala_income_mapping_for_lain_lain`
- `allow_ops_category_neutral_flow`
- `distinguish_pic_school_posyandu_maker_duplicates`
- `expose_maker_kpm_to_sim_sppg`
- `include_gas_in_balance_ledger`
- `include_neutral_ops_in_dashboard_arutala_status`
- `ops_arutala_real_optional_notes`
- `replace_checklist_with_operational_transactions`
- `restore_ops_real_and_arutala_balance`
- `restrict_lain_lain_allow_destinations`
- `restrict_lain_lain_ops_mapping_resolution`
- `support_generic_neutral_lain_lain`
- `support_ops_harian_virtual_account_audit`
- `support_warungbitung_rab_b3_output`

Sebagian kemungkinan diterapkan dengan nama lain atau digantikan migration
berikutnya. Kesetaraan perilaku schema saat ini tidak cukup untuk membuktikan
kesamaan isi SQL dan urutan historis.

## Nama unik yang hanya ada di produksi (61)

- `20261123194500_restore_ops_real_and_arutala_balance`
- `20261124170000_support_ops_harian_virtual_account_audit`
- `20261130121500_ops_arutala_real_optional_notes`
- `accountant_name_source_and_audit_snapshots`
- `add_accountant_name_to_maker_profiles`
- `add_atomic_daily_kpm_batch_save`
- `add_atomic_kpm_history_batch_edit`
- `add_maker_kpm_daily`
- `add_maker_ops_real`
- `add_maker_ops_real_note`
- `add_other_income_transactions`
- `add_sppg_rent_dashboard_summary`
- `add_standalone_other_income_transaction_flow`
- `allow_admin_password_credential_type`
- `allow_arutala_income_mapping_for_lain_lain_20261019`
- `allow_lain_lain_ops_disbursement`
- `canonicalize_ops_harian_dashboard_flow`
- `capture_maker_history_actor_names`
- `consolidate_pic_incentive_category`
- `correct_maker_admin_login_lockout_rpc_contract`
- `create_independent_daily_kpm_records`
- `enforce_maker_source_amount`
- `fix_daily_kpm_batch_json_validation`
- `fix_daily_kpm_batch_save_aliases`
- `fix_kpm_batch_validation_and_classify_first_payout`
- `harden_maker_batch_duplicates`
- `import_maker_transactions`
- `keep_ops_real_actor_names_in_maker_audit`
- `maker_admin_login_lockout`
- `maker_bootstrap_admin_public_service_wrapper`
- `maker_credentials_pbkdf2_default`
- `maker_custom_auth_foundation`
- `maker_final_performance_cleanup`
- `maker_history_admin_soft_delete`
- `maker_history_atomic_output_import`
- `maker_history_atomic_writes`
- `maker_history_daily_snapshot_foundation`
- `maker_kpm_clear_daily_records`
- `maker_one_account_per_kitchen`
- `maker_one_time_admin_bootstrap`
- `maker_ops_real_frequent_amounts`
- `maker_per_kitchen_login_lockout`
- `maker_private_auth_rate_limit`
- `maker_private_rpc_public_service_wrappers`
- `remove_passwordless_guest_access_and_account`
- `remove_standalone_maker_kpm_storage`
- `replace_daily_disbursement_checklist_with_operational_transactions`
- `restore_neutral_arutala_aggregate_20261019`
- `restore_transactions_select_policy`
- `restrict_lain_lain_allow_destinations_20261019`
- `restrict_lain_lain_ops_mapping_resolution_20261019`
- `restrict_transactions_select_to_admin_operator`
- `revert_misplaced_maker_history_foundation_from_sim_sppg`
- `route_ops_harian_arutala_to_neutral_ops`
- `show_unfilled_kpm_weekdays_and_latest_per_kitchen`
- `sim_sppg_kpm_realtime_version`
- `support_accountant_and_nutritionist_salary_mappings`
- `support_generic_neutral_lain_lain_20261019`
- `unify_kpm_initial_and_latest_sources`
- `validate_real_ops_mapping`
- `verify_ops_harian_arutala_source_identity`

Beberapa nama production-only tersebut mewakili migrasi yang kemungkinan
pernah dihapus, digabung, atau berganti nama pada repository. Source SQL
historisnya belum dipastikan. Jangan membuat file SQL pengganti dari nama
migration atau kondisi schema saat ini saja.

## Login-lock migrations

Dua migration login-lock sudah tercatat di produksi:

| Migration | Version produksi | Version file lokal |
|---|---|---|
| `kitchen_login_lock_expiry` | `20261231141011` | `20261231120000` |
| `login_lock_recovery` | `20261231141014` | `20261231130000` |

Keduanya **bukan lagi migration yang menunggu deployment**. Version lokal dan
produksi berbeda sehingga mapping file tetap harus diperiksa; jangan menjalankan
kembali SQL hanya untuk menyamakan nomor.

## Nama produksi yang terduplikasi

| Nama | Version produksi |
|---|---|
| `split_gas_and_ops_disbursement` | `20260922015245`, `20260922083800` |
| `dashboard_summary_gas_compatibility` | `20260922020138`, `20260922090000` |
| `maker_history_daily_snapshot_foundation` | `20261116154011`, `20261116154324` |

Untuk `maker_history_daily_snapshot_foundation`, audit provenance menemukan
dua blob sumber berbeda yang cocok secara kronologi dengan dua version
produksi: satu file sementara pada SIM-SPPG yang kemudian direvert, dan satu
implementasi HISTORY pada repository Maker-Pencairan. Struktur index aktif
lebih konsisten dengan source Maker. Ini tetap atribusi berdasarkan commit,
blob, dan catalog, bukan verifikasi hash SQL eksekusi. Rincian ada di
`docs/maker-pencairan-migration-source-audit-2027-01-01.md`.

Audit dua nama migration GAS/OPS dan dashboard summary yang tercatat
ganda menemukan source lokal hanya untuk version kedua:
20260922083800_split_gas_and_ops_disbursement dan
20260922090000_dashboard_summary_gas_compatibility. Untuk record pertama
(20260922015245 dan 20260922020138), commit yang menambahkan file lokal
berada dekat dengan timestamp version produksi, tetapi filename pada commit
menggunakan version kedua. Tanpa SQL hash dari Supabase, satu file tidak
boleh dianggap source terverifikasi untuk kedua record. Rincian ada di
docs/duplicate-gas-ops-dashboard-migration-provenance-2027-01-01.md.

## Batas deployment dan langkah berikutnya (status terkini)

- Migration `retire_legacy_profile_roles` telah berhasil diterapkan pada
  produksi dengan version `20261231234648`; file lokal memakai version yang sama.
- Tidak ada migration historis yang dihapus atau ditulis ulang.
- Tidak ada lagi perbedaan version di antara 129 migration dengan nama
  persis sama. Sebanyak 49 filename telah diselaraskan ke version produksi
  tanpa mengubah SQL; enam alias dan satu migration PIC duplicate juga telah
  dipetakan melalui bukti provenance.
- Snapshot terbaru menyisakan delapan file lokal-only berdasarkan nama persis
  (lima setelah normalisasi prefix timestamp) dan 52 nama produksi yang belum
  terpetakan. Jangan menjalankan `supabase db push` sampai seluruhnya
  direkonsiliasi dengan source SQL dan urutan historis yang dapat diverifikasi.
- Enam pasangan nama mirip di atas masih kandidat, bukan mapping terverifikasi.
  Pertahankan file historis; jangan membuat SQL pengganti dari nama atau schema.
- Tiga nama production migration tercatat dua kali dengan version berbeda.
- Pertahankan semua migration historis, termasuk yang menyebut role atau
  endpoint yang sudah pensiun.

Laporan ini memuat status produksi setelah Batch 2 dan snapshot baseline
sebelum Batch 2 untuk tujuan perbandingan. Rekonsiliasi seluruh sejarah
migration belum selesai.
