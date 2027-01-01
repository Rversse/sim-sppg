# Register induk rekonsiliasi migration lokal dan produksi

Tanggal snapshot: 1 Januari 2027
Project Supabase: odtrmvghellmcefdwzfx
Repository utama: Rversse/sim-sppg
Repository sumber Maker: Rversse/maker-pencairan
Main snapshot: bd4efe538d82df445950df5c21a9f525bcd33761

## Ringkasan angka

| Pemeriksaan | Nilai |
|---|---:|
| File SQL migration lokal | 137 |
| Record migration produksi | 187 |
| Nama unik produksi | 184 |
| Nama production-only setelah normalisasi prefix timestamp | 52 |
| Nama local-only setelah normalisasi prefix timestamp | 5 |
| Kandidat source berprovenance kuat di repository Maker-Pencairan | 14 |
| Source SQL historis ditemukan pada commit PR SIM-SPPG (belum execution-hash verified) | 4 |
| Production-only yang source SQL-nya belum ditemukan pada SIM-SPPG/Maker | 33 |
| Nama migration yang memiliki duplicate production records | 3 |

Penghitungan menggunakan nama migration unik produksi setelah normalisasi
prefix timestamp. Duplicate records dengan nama sama dicatat tersendiri agar
tidak dihitung sebagai nama migration baru. Register ini adalah status
provenance, bukan keputusan untuk replay migration.

## A. Empat belas kandidat source di repository Maker-Pencairan

Kandidat berikut mempunyai file SQL bernama sama di repository Maker-Pencairan,
dengan version/name metadata produksi yang cocok dan commit/blob provenance
yang kuat. Mereka belum disalin ke folder migration aktif SIM-SPPG. Rincian
commit/blob tersedia di
docs/maker-pencairan-migration-source-audit-2027-01-01.md.

| Version produksi | Name produksi | File sumber Maker-Pencairan |
|---|---|---|
| 20261116155331 | maker_history_admin_soft_delete | 20261116180000_maker_history_admin_soft_delete.sql |
| 20261116161900 | maker_history_atomic_writes | 20261116190000_maker_history_atomic_writes.sql |
| 20261116163430 | maker_final_performance_cleanup | 20261116200000_maker_final_performance_cleanup.sql |
| 20261120023909 | maker_history_atomic_output_import | 20261120023909_maker_history_atomic_output_import.sql |
| 20261124133507 | add_maker_ops_real | 20261124140000_add_maker_ops_real.sql |
| 20261127040559 | add_maker_ops_real_note | 20261127040559_add_maker_ops_real_note.sql |
| 20261202115114 | add_accountant_name_to_maker_profiles | 20261202184500_add_accountant_name_to_maker_profiles.sql |
| 20261202122637 | accountant_name_source_and_audit_snapshots | 20261202193000_accountant_name_source_and_audit_snapshots.sql |
| 20261202123112 | keep_ops_real_actor_names_in_maker_audit | 20261202194500_keep_ops_real_actor_names_in_maker_audit.sql |
| 20261202235850 | maker_ops_real_frequent_amounts | 20261203090000_maker_ops_real_frequent_amounts.sql |
| 20261203000548 | add_maker_kpm_daily | 20261203100000_add_maker_kpm_daily.sql |
| 20261203002118 | remove_standalone_maker_kpm_storage | 20261203110000_remove_standalone_maker_kpm_storage.sql |
| 20261203002727 | add_atomic_kpm_history_batch_edit | 20261203120000_add_atomic_kpm_history_batch_edit.sql |
| 20261226005515 | maker_admin_login_lockout | 20261226120000_maker_admin_login_lockout.sql |

Status: strong source provenance candidate, not SQL execution-hash verification.
Supabase migration metadata does not store the byte hash of SQL executed in
production. In particular, do not copy a partial KPM chain: the historical
Maker file remove_standalone_maker_kpm_storage drops maker_kpm_daily, while
later production migrations create a different independent daily KPM model.

## A2. Empat source migration importer pada Git history historis SIM-SPPG

Keempat source berikut ditemukan pada commit historis yang menjadi head
workflow PR tanggal 13 Oktober 2026. Commit melakukan rename-only dari
filename timestamp awal; blob SHA sebelum dan sesudah rename identik. File
belum ada pada tree `main` dan commit tidak menjadi head branch aktif saat
audit. Rincian bukti ada di `docs/maker-import-migration-source-audit-2027-01-01.md`.

| Version produksi | Name produksi | Commit rename | Blob SHA |
|---|---|---|---|
| 20261013112651 | import_maker_transactions | 90acd832236e4c48b11592cae1e50f125a061e5c | 8434483e52ddeeffb433ec679e77682560357638 |
| 20261013113613 | enforce_maker_source_amount | a042b15d15b37901a8a1940d46570376395c9c8e | ea3b8413b183aca1090c2bc397e1bdd31ba4c7c1 |
| 20261013113955 | harden_maker_batch_duplicates | ff4162278d3d03f87758bbb1c26b34c4be5f44fa | 347b87d7bf21ca074393b3b5c741613a0a542ddf |
| 20261013114407 | validate_real_ops_mapping | 581ad8aad9b17d09c21d329574c711c090fc231d | b00285fb79577b0703fdde711c2482dd3b1e0985 |

Klasifikasi: source recovered dengan provenance Git kuat, bukan bukti hash
SQL hasil eksekusi produksi. Jangan menyalin ke migration aktif atau
menjalankan ulang sebelum clean-install dependency chain diverifikasi.


## A3. Source SQL KPM ditemukan pada closed PR branch SIM-SPPG

Migration produksi berikut sebelumnya dihitung sebagai source gap:

| Version produksi | Name produksi | Source SQL | Blob SHA |
|---|---|---|---|
| 20261208103038 | sim_sppg_kpm_realtime_version | `supabase/migrations/20261208103038_sim_sppg_kpm_realtime_version.sql` pada branch `sim-sppg-update-and-data-sync` | `b329b1a6780ef5a04f1dd296f88e1095e0604a23` |

Bukti: PR #245 (https://github.com/Rversse/sim-sppg/pull/245) ditutup tanpa merge pada 8 Desember 2026. File tercatat sebagai file added pada daftar perubahan PR dengan nama/version yang sama dengan metadata produksi. Branch `sim-sppg-update-and-data-sync` masih terlihat pada daftar branch saat audit lanjutan; jadi ini bukan bukti branch yang sudah dihapus. PR dan file branch memberi provenance source, bukan execution-hash verification.

Dengan temuan ini, jumlah source SQL yang belum ditemukan turun dari 34 menjadi 33. Rincian audit seluruh PR closed/unmerged ada di `docs/closed-pr-branch-migration-source-audit-2027-01-01.md`.

## B. Tiga puluh tiga production-only names tanpa source SQL yang ditemukan

These names are present in production metadata but no exact source SQL was
found in the inspected SIM-SPPG and Maker-Pencairan repository trees/path
histories, unless explicitly marked as probable supersession or duplicate
provenance below. The supporting subgroup audits are linked by filename.

### Transfer Lainnya — probable supersession, original source still missing

| Version | Production name | Classification |
|---|---|---|
| 20261008035449 | add_other_income_transactions | Original SQL not found; current behavior likely superseded. |
| 20261008040403 | add_standalone_other_income_transaction_flow | Original SQL not found; current behavior likely superseded. |

Production has no other_income_transactions table or dedicated other_income
flow. The later local/production migration simplify_transfer_lainnya_into_income
uses income/RAB for kitchen-less incoming records and drops the standalone
table. This establishes likely supersession, not the original SQL or complete
history. Audit: docs/transfer-lainnya-migration-audit-2027-01-01.md.

### PIC and OPS Harian dashboard classification

| Version | Production name | Classification |
|---|---|---|
| 20261009020112 | consolidate_pic_incentive_category | Source SQL not found. |
| 20261013133050 | canonicalize_ops_harian_dashboard_flow | Source SQL not found. |

Application commits on 9 October consolidate PIC operational types to
pic_incentive, but those commits contain TypeScript changes rather than SQL.
The local map_ops_harian_to_ops_disbursement migration changes the Maker
importer and is not the dashboard canonicalization source. Audit:
docs/pic-incentive-and-ops-dashboard-migration-audit-2027-01-01.md.

### Maker importer foundation

The four initial importer migrations are now classified as source-recovered
from historical SIM-SPPG PR commits (see section A2 and the detailed audit).
The subsequent checkpoint files `harden_maker_import_source_integrity`
(version 20261013115811) and `validate_maker_import_header_identity`
(version 20261013115953) remain available locally and source-matched. The
historical four source blobs are not present in the current `main` tree and
are not execution-hash verified against production. Audit:
docs/maker-import-migration-source-audit-2027-01-01.md.

### Lain-lain OPS and neutral Arutala aggregate

| Version | Production name | Classification |
|---|---|---|
| 20261019094202 | allow_lain_lain_ops_disbursement | Source SQL not found. |
| 20261019112221 | restore_neutral_arutala_aggregate_20261019 | Source SQL not found. |

Current importer and dashboard functions show related end-state behavior,
but the local generic-neutral Lain-lain and later dashboard status migrations
have different version/scope and are not aliases. Audit:
docs/lain-lain-arutala-aggregate-migration-audit-2027-01-01.md.

### OPS Harian salary mapping and Arutala routing

| Version | Production name | Classification |
|---|---|---|
| 20261102031024 | support_accountant_and_nutritionist_salary_mappings | Source SQL not found. |
| 20261102071532 | route_ops_harian_arutala_to_neutral_ops | Source SQL not found. |
| 20261102071602 | verify_ops_harian_arutala_source_identity | Source SQL not found. |

Two later salary mapping migrations at versions 20261102040004 and
20261102040023 have local files that match production metadata. Active
mapping rows and importer branches confirm current behavior but do not
reconstruct the three missing SQL sources. Audit:
docs/maker-ops-harian-mapping-migration-audit-2027-01-01.md.

### Transactions SELECT policies

| Version | Production name | Classification |
|---|---|---|
| 20261114102606 | restrict_transactions_select_to_admin_operator | Source SQL not found. |
| 20261114102752 | restore_transactions_select_policy | Source SQL not found. |

The final production transactions SELECT policy is represented by the
source-matched 20261231234648_retire_legacy_profile_roles migration. It does
not prove the intermediate statements or historical policy at 14 November.
Audit: docs/transactions-select-policy-migration-audit-2027-01-01.md.

### Maker custom authentication and account setup

| Version | Production name | Classification |
|---|---|---|
| 20261116084026 | maker_custom_auth_foundation | Source SQL not found. |
| 20261116084221 | maker_private_auth_rate_limit | Source SQL not found. |
| 20261116084932 | maker_credentials_pbkdf2_default | Source SQL not found. |
| 20261116085726 | maker_one_time_admin_bootstrap | Source SQL not found. |
| 20261116095503 | maker_private_rpc_public_service_wrappers | Source SQL not found. |
| 20261116100611 | maker_bootstrap_admin_public_service_wrapper | Source SQL not found. |
| 20261116125510 | maker_one_account_per_kitchen | Source SQL not found. |
| 20261116142616 | maker_per_kitchen_login_lockout | Source SQL not found. |
| 20261116145203 | allow_admin_password_credential_type | Source SQL not found. |

Production credential/session/lockout tables and RPCs remain active. Direct
access is restricted; source SQL is not reconstructed from live catalog.
Audit: docs/maker-auth-migration-source-audit-2027-01-01.md.

### Maker HISTORY duplicate, revert, and actor-name capture

| Version | Production name | Classification |
|---|---|---|
| 20261116154324 | maker_history_daily_snapshot_foundation | Duplicate production name; two different source candidates, not hash-verified. |
| 20261116154220 | revert_misplaced_maker_history_foundation_from_sim_sppg | Source SQL not found; Git revert removes temporary file but is not the SQL migration. |
| 20261202133613 | capture_maker_history_actor_names | Source SQL not found; separate trigger/function exists alongside snapshot trigger. |

The duplicate HISTORY name has records 20261116154011 and 20261116154324.
A temporary SIM-SPPG blob was removed by a Git revert; a different Maker
HISTORY blob aligns with the later version and current non-unique index. Keep
the version distinction explicit. Audit:
docs/maker-pencairan-migration-source-audit-2027-01-01.md and
docs/maker-history-revert-actor-and-lockout-migration-audit-2027-01-01.md.

### Independent daily KPM follow-up chain

| Version | Production name | Classification |
|---|---|---|
| 20261203020115 | create_independent_daily_kpm_records | Source SQL not found. |
| 20261203020124 | add_atomic_daily_kpm_batch_save | Source SQL not found. |
| 20261203020241 | show_unfilled_kpm_weekdays_and_latest_per_kitchen | Source SQL not found. |
| 20261203020427 | fix_daily_kpm_batch_json_validation | Source SQL not found. |
| 20261203020444 | fix_daily_kpm_batch_save_aliases | Source SQL not found. |
| 20261203042746 | unify_kpm_initial_and_latest_sources | Source SQL not found. |
| 20261203042810 | fix_kpm_batch_validation_and_classify_first_payout | Source SQL not found. |
| 20261230133519 | maker_kpm_clear_daily_records | Source SQL not found. |

The production KPM model uses maker_kpm_daily and maker_kpm_daily_history,
service-role writes, audited clear flags, and Admin/Operator-only SIM read
functions. This final state does not supply the missing SQL chain.
Audit: docs/maker-pencairan-migration-source-audit-2027-01-01.md.

### Guest/passwordless retirement

| Version | Production name | Classification |
|---|---|---|
| 20261208001805 | remove_passwordless_guest_access_and_account | Source SQL not found; local Guest RPC migrations remain in clean-install history. |

Production has four profile roles and no Guest profile/function/policy. The
local Guest RPC helpers remain unreachable after role cleanup but differ from
the production catalog. Audit:
docs/guest-access-retirement-migration-audit-2027-01-01.md.

### Admin login lockout RPC correction

| Version | Production name | Classification |
|---|---|---|
| 20261226005533 | correct_maker_admin_login_lockout_rpc_contract | Source SQL not found; final no-argument RPC contract matches preceding Maker source candidate. |

Do not infer the correction SQL from the final function signature. Audit:
docs/maker-history-revert-actor-and-lockout-migration-audit-2027-01-01.md.

## C. Duplicate production-name records (outside the 52 unique production-only names)

| Name | Production versions | Source status |
|---|---|---|
| split_gas_and_ops_disbursement | 20260922015245, 20260922083800 | Local file matches second version; earlier source bytes unverified. |
| dashboard_summary_gas_compatibility | 20260922020138, 20260922090000 | Local file matches second version; earlier source bytes unverified. |
| maker_history_daily_snapshot_foundation | 20261116154011, 20261116154324 | Two different source candidates; provenance is not SQL-hash verification. |

For split_gas_and_ops_disbursement, source file
20260922083800_split_gas_and_ops_disbursement.sql was added by commit
e5d522e54b8328522129a205b601552ea5536aa8 at 01:52:37 UTC, close to earlier
production version 01:52:45, but the committed filename uses the later
08:38:00 version.

For dashboard_summary_gas_compatibility, source file
20260922090000_dashboard_summary_gas_compatibility.sql was added by commit
3d8bcb864bbe8a9048a0d2568d2209a9022f357e at 02:01:45 UTC, close to earlier
production version 02:01:38, but the committed filename uses the later
09:00:00 version.

No source file with the two earlier version-prefixed paths exists in the
inspected Git history. The timestamp proximity is provenance context, not
proof that the same byte SQL was applied to both production records.
See docs/duplicate-gas-ops-dashboard-migration-provenance-2027-01-01.md
and docs/maker-pencairan-migration-source-audit-2027-01-01.md.

## D. Five local-only migrations after timestamp normalization

These files exist locally but have no normalized production name match in
the current 187-record metadata snapshot:

| Local file | Audit classification |
|---|---|
| 20261026181000_allow_ops_category_neutral_flow.sql | Behavior audit in docs/migration-history-reconciliation-2026-12-31.md |
| 20261117143000_support_warungbitung_rab_b3_output.sql | Behavior audit in docs/migration-history-reconciliation-2026-12-31.md |
| 20261203093000_expose_maker_kpm_to_sim_sppg.sql | Historical RPC behavior differs from current independent daily KPM source. |
| 20261208110000_include_gas_in_balance_ledger.sql | Production ledger currently includes GAS auto events; source/version provenance not exact. |
| 20261216130000_include_neutral_ops_in_dashboard_arutala_status.sql | Current daily status has the effect; source/version provenance not exact. |

Three further local files that initially appeared local-only by exact name have
normalized production-name counterparts and are not in the five-name
normalized count.

## E. Safety and deployment decision

- Do not delete historic migrations to make the counts look clean.
- Do not create SQL replacements from current schema/function definitions.
- Do not pair a source file to multiple production versions without byte
  provenance or an explicit verified migration history record.
- Do not run migration repair or supabase db push to close these gaps.
- Do not copy partial Maker KPM or Maker auth chains into the active SIM-SPPG
  migration folder until their dependencies and full replay order are proven.
- Further source recovery must use historical Git objects, backups, or
  deployment artifacts that can be associated with the exact production
  version.

This register is a documentation index and classification aid. It does not
change production schema, data, privileges, functions, policies, or migration
history.


## A4. Sweep seluruh pull-request refs SIM-SPPG dan Maker-Pencairan

Audit lanjutan memeriksa 351 PR dan 351 `refs/pull/*/head` pada SIM-SPPG.
Daftar file seluruh PR diperiksa untuk `supabase/migrations/**`, termasuk PR
closed/unmerged. Hanya source PR #245 yang cocok persis dengan satu production
gap tambahan; source itu sudah dicatat di A3. Migration lain yang mirip secara
fungsi tetapi berbeda version/name/scope tidak dipaksakan menjadi pasangan.

Repository Maker-Pencairan memiliki 216 PR. Tiga PR closed/unmerged (#57, #117,
#205) tidak memuat migration SQL. PR KPM #170 dan #171 berisi perubahan aplikasi
tanpa SQL pembentuk tabel/RPC independen. PR #168 dan #216 memuat source yang
sudah termasuk dalam 14 kandidat kuat sebelumnya. Pemeriksaan 17 commit yang
mengubah migration path tetap menjadi dasar untuk merged history Maker.

Rincian PR yang berpotensi mirip tetapi bukan pasangan gap dicatat dalam
`docs/pull-request-ref-migration-source-sweep-2027-01-01.md`.
Jumlah source gap yang belum terpulihkan tetap **33**. Tidak ada perubahan pada
migration aktif atau database produksi.
