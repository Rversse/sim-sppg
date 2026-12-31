# Rekonsiliasi migration lokal dan produksi — status 1 Januari 2027

Project: `odtrmvghellmcefdwzfx` (SIM-SPPG)  
Repository: `Rversse/sim-sppg`  
Branch: `main`  
Commit repository: `ce711157102bcd0b7c074f97e7d097c95a843f3f`

## Status terkini setelah penerapan Batch 2

Pembaruan ini dibuat setelah migration `retire_legacy_profile_roles` berhasil
diterapkan pada project produksi.

| Pemeriksaan | Hasil saat ini |
|---|---:|
| File migration lokal pada `main` | 137 |
| Catatan migration produksi | 186 |
| Nama unik di produksi | 183 |
| Nama cocok persis | 122 |
| Nama cocok dengan version ID sama setelah sinkronisasi Batch 2 | 73 |
| Nama cocok tetapi version ID berbeda | 49 |
| File/nama yang hanya ada di lokal | 15 |
| Nama unik produksi yang tidak cocok persis | 61 |
| Nama produksi yang belum terpetakan setelah normalisasi prefix timestamp | 58 |

Tiga nama produksi menyimpan prefix timestamp tambahan di kolom `name`. Jika
prefix tersebut dinormalisasi, ketiganya punya kandidat file lokal. Satu
di antaranya tetap memiliki version ID yang berbeda; dua lainnya juga perlu
dicocokkan dengan riwayat penerapan sebelum dianggap identik.

File role cleanup disinkronkan ke version produksi yang sebenarnya:

- Produksi: `20261231234648_retire_legacy_profile_roles`
- Lokal: `supabase/migrations/20261231234648_retire_legacy_profile_roles.sql`

Tiga nama production migration tetap tercatat ganda dengan version berbeda:
`split_gas_and_ops_disbursement`,
`dashboard_summary_gas_compatibility`, dan
`maker_history_daily_snapshot_foundation`.

Migration Batch 2 sudah aktif di produksi. Ini tidak berarti seluruh migration
historis sudah direkonsiliasi. Jangan menjalankan `supabase db push` sampai
15 migration lokal-only dan seluruh 49 perbedaan version ditelusuri dan
diputuskan secara eksplisit. Sebanyak 58 nama produksi yang belum memiliki
source lokal terverifikasi tetap menjadi catatan historis; jangan membuat
pengganti SQL berdasarkan nama atau schema saat ini.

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

## Batas deployment dan langkah berikutnya (status terkini)

- Migration `retire_legacy_profile_roles` telah berhasil diterapkan pada
  produksi dengan version `20261231234648`; file lokal memakai version yang sama.
- Tidak ada migration historis yang dihapus atau ditulis ulang.
- Jangan menjalankan `supabase db push` sampai 15 nama local-only dan 49
  perbedaan version ditelusuri dengan sumber SQL dan urutan historis yang
  dapat diverifikasi.
- Sebanyak 58 nama produksi belum memiliki source lokal yang dapat dipetakan
  setelah normalisasi prefix. Pertahankan sebagai catatan historis; jangan
  membuat SQL pengganti dari nama atau schema saat ini.
- Tiga nama production migration tercatat dua kali dengan version berbeda.
- Pertahankan semua migration historis, termasuk yang menyebut role atau
  endpoint yang sudah pensiun.

Laporan ini memuat status produksi setelah Batch 2 dan snapshot baseline
sebelum Batch 2 untuk tujuan perbandingan. Rekonsiliasi seluruh sejarah
migration belum selesai.
