# Migration history reconciliation — 2026-12-31

Project: `odtrmvghellmcefdwzfx` (SIM-SPPG, PostgreSQL 17.6)  
Repository baseline: `1d40b510c1f08a90dd037fd09fedcf7e8a409cdb`

## Executive result

This is a read-only reconciliation report plus a repository-only repair of four duplicate local migration version IDs.

| Check | Result |
|---|---:|
| Production migration records | 183 |
| Local migration files before this PR | 136 |
| Exact migration-name matches | 119 |
| Exact version-ID matches | 69 |
| Local files whose names are not in production history | 17 |
| Production records whose names are absent from the local directory | 62 |
| Duplicate local version IDs before repair | 2 |
| Duplicate local version IDs after repair | 0 |

## Duplicate version-ID repair

Four local migration files had been assigned two duplicate version IDs. The SQL files' names match production migration records, so their local filenames are aligned to the already-recorded production version IDs. SQL contents are unchanged.

| Previous local filename | Reconciled filename / production version |
|---|---|
| `20261124100000_fix_custom_ops_harian_mapping_route.sql` | `20261124072559_fix_custom_ops_harian_mapping_route.sql` |
| `20261124100000_koperasi_real_history_creator.sql` | `20261123222423_koperasi_real_history_creator.sql` |
| `20261207130000_expose_balance_snapshot_input_amount.sql` | `20261207120755_expose_balance_snapshot_input_amount.sql` |
| `20261207130000_include_all_unlinked_maker_audits_in_balance.sql` | `20261207122631_include_all_unlinked_maker_audits_in_balance.sql` |

These are filename/version corrections only. They do not execute SQL or alter the live database.

## Local-only migration names

The following local files do not have an exact name match in production migration history:

- `20261005151000_add_sppg_rent_to_dashboard_summary.sql`
- `20261006143000_replace_checklist_with_operational_transactions.sql`
- `20261019183000_support_generic_neutral_lain_lain.sql`
- `20261019194000_restrict_lain_lain_allow_destinations.sql`
- `20261019195000_allow_arutala_income_mapping_for_lain_lain.sql`
- `20261019200000_restrict_lain_lain_ops_mapping_resolution.sql`
- `20261026181000_allow_ops_category_neutral_flow.sql`
- `20261117143000_support_warungbitung_rab_b3_output.sql`
- `20261123194500_restore_ops_real_and_arutala_balance.sql`
- `20261124170000_support_ops_harian_virtual_account_audit.sql`
- `20261130121355_ops_arutala_real_optional_notes.sql`
- `20261203093000_expose_maker_kpm_to_sim_sppg.sql`
- `20261208110000_include_gas_in_balance_ledger.sql`
- `20261215143000_distinguish_pic_school_posyandu_maker_duplicates.sql`
- `20261216130000_include_neutral_ops_in_dashboard_arutala_status.sql`
- `20261231120000_kitchen_login_lock_expiry.sql`
- `20261231130000_login_lock_recovery.sql`

Read-only production probes found corresponding current feature behavior for 14 of the 15 non-pending local-only feature areas. The exact School PIC / Posyandu PIC duplicate-guard expression was not found by the probe. Some migrations may have been applied under different names or superseded by later migrations. This is not sufficient evidence to assign production version IDs to them. The final two migrations are the Batch 1 login-lock migrations and are confirmed absent from production history.

## Production-only migration records

The following production history names have no exact filename/name match in the current repository:

- `20261005083536_add_sppg_rent_dashboard_summary`
- `20261006143618_replace_daily_disbursement_checklist_with_operational_transactions`
- `20261008035449_add_other_income_transactions`
- `20261008040403_add_standalone_other_income_transaction_flow`
- `20261009020112_consolidate_pic_incentive_category`
- `20261013112651_import_maker_transactions`
- `20261013113613_enforce_maker_source_amount`
- `20261013113955_harden_maker_batch_duplicates`
- `20261013114407_validate_real_ops_mapping`
- `20261013133050_canonicalize_ops_harian_dashboard_flow`
- `20261019094202_allow_lain_lain_ops_disbursement`
- `20261019111740_support_generic_neutral_lain_lain_20261019`
- `20261019112221_restore_neutral_arutala_aggregate_20261019`
- `20261019113224_restrict_lain_lain_allow_destinations_20261019`
- `20261019113618_allow_arutala_income_mapping_for_lain_lain_20261019`
- `20261019113947_restrict_lain_lain_ops_mapping_resolution_20261019`
- `20261102031024_support_accountant_and_nutritionist_salary_mappings`
- `20261102071532_route_ops_harian_arutala_to_neutral_ops`
- `20261102071602_verify_ops_harian_arutala_source_identity`
- `20261114102606_restrict_transactions_select_to_admin_operator`
- `20261114102752_restore_transactions_select_policy`
- `20261116084026_maker_custom_auth_foundation`
- `20261116084221_maker_private_auth_rate_limit`
- `20261116084932_maker_credentials_pbkdf2_default`
- `20261116085726_maker_one_time_admin_bootstrap`
- `20261116095503_maker_private_rpc_public_service_wrappers`
- `20261116100611_maker_bootstrap_admin_public_service_wrapper`
- `20261116125510_maker_one_account_per_kitchen`
- `20261116142616_maker_per_kitchen_login_lockout`
- `20261116145203_allow_admin_password_credential_type`
- `20261116154011_maker_history_daily_snapshot_foundation`
- `20261116154220_revert_misplaced_maker_history_foundation_from_sim_sppg`
- `20261116154324_maker_history_daily_snapshot_foundation`
- `20261116155331_maker_history_admin_soft_delete`
- `20261116161900_maker_history_atomic_writes`
- `20261116163430_maker_final_performance_cleanup`
- `20261120023909_maker_history_atomic_output_import`
- `20261123124334_20261123194500_restore_ops_real_and_arutala_balance`
- `20261124100033_20261124170000_support_ops_harian_virtual_account_audit`
- `20261124133507_add_maker_ops_real`
- `20261127040559_add_maker_ops_real_note`
- `20261130121355_20261130121500_ops_arutala_real_optional_notes`
- `20261202115114_add_accountant_name_to_maker_profiles`
- `20261202122637_accountant_name_source_and_audit_snapshots`
- `20261202123112_keep_ops_real_actor_names_in_maker_audit`
- `20261202133613_capture_maker_history_actor_names`
- `20261202235850_maker_ops_real_frequent_amounts`
- `20261203000548_add_maker_kpm_daily`
- `20261203002118_remove_standalone_maker_kpm_storage`
- `20261203002727_add_atomic_kpm_history_batch_edit`
- `20261203020115_create_independent_daily_kpm_records`
- `20261203020124_add_atomic_daily_kpm_batch_save`
- `20261203020241_show_unfilled_kpm_weekdays_and_latest_per_kitchen`
- `20261203020427_fix_daily_kpm_batch_json_validation`
- `20261203020444_fix_daily_kpm_batch_save_aliases`
- `20261203042746_unify_kpm_initial_and_latest_sources`
- `20261203042810_fix_kpm_batch_validation_and_classify_first_payout`
- `20261208001805_remove_passwordless_guest_access_and_account`
- `20261208103038_sim_sppg_kpm_realtime_version`
- `20261226005515_maker_admin_login_lockout`
- `20261226005533_correct_maker_admin_login_lockout_rpc_contract`
- `20261230133519_maker_kpm_clear_daily_records`

Some are likely historical migrations removed or consolidated from the current repository. Their SQL source was not established by this audit. Do not synthesize replacement SQL or mark them reconciled based only on current schema state.

## Production feature probes

Read-only inspection confirmed the current database has:
- dashboard SPPG rent summary and operational transaction schema;
- Maker neutral Lain-lain routing and destination restrictions;
- Warungbitung RAB B3 source classification;
- OPS Real / Arutala dashboard behavior;
- OPS HARIAN Virtual Account audit handling;
- Koperasi OPS Real optional-note behavior;
- Maker KPM exposed to SIM-SPPG;
- GAS events in the kitchen balance ledger;
- neutral OPS / Arutala dashboard status.

The PIC School / Posyandu duplicate-guard probe did not find its historical marker. The live import function has both PIC source kinds, but that alone does not prove the exact duplicate protection is equivalent. It remains an explicit review item.

## Deployment boundary and safe next action

- No production SQL was executed.
- No migration was applied or repaired in production.
- No Edge Function was deployed.
- No account, credential, transaction, or balance data was changed.
- The two Batch 1 migrations remain pending deployment.
- Do not run `supabase db push` while the 62 production-only migration names, 15 non-exact local names, and their historical SQL/version mappings remain unresolved.
- Before any production deployment, recover or formally account for missing historical migration sources, compare the PIC duplicate guard, and validate the two pending login-lock migrations against the live schema. Then deploy the two login-lock migrations and the corresponding Edge Function in a separately approved production change.
