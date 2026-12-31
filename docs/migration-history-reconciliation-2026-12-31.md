# Rekonsiliasi migration lokal dan produksi — snapshot 1 Januari 2027

Project: `odtrmvghellmcefdwzfx` (SIM-SPPG)  
Repository: `Rversse/sim-sppg`  
Branch: `main`  
Commit repository: `ce711157102bcd0b7c074f97e7d097c95a843f3f`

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

## Batas deployment dan langkah berikutnya

- Pemeriksaan ini read-only; tidak ada SQL produksi yang dijalankan.
- Tidak ada migration yang diubah, dihapus, atau diterapkan pada project produksi.
- Jangan menjalankan `supabase db push` sampai 15 nama lokal-only, 61 nama
  production-only, 49 perbedaan version, dan satu version collision selesai
  ditelusuri menggunakan sumber SQL dan urutan historis yang dapat diverifikasi.
- Jangan menghapus migration historis, termasuk migration lama yang menyebut
  role atau endpoint yang sudah pensiun.
- Setelah sumber SQL berhasil direkonstruksi/dikonfirmasi, dokumentasikan
  pemetaan version dan lakukan review migration secara terpisah sebelum ada
  deployment produksi.

Laporan ini menggantikan angka dan status pending migration pada snapshot
31 Desember 2026 sebelumnya. Laporan baru tidak mengklaim bahwa rekonsiliasi
historis sudah selesai.
