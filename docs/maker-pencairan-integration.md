# Maker-Pencairan integration

## Phase 1: embedded build, isolated runtime

- The Maker-Pencairan frontend is copied under `maker-pencairan/` and built as a second HTML entry point by the SIM-SPPG Vite build.
- SIM-SPPG Admin navigation now opens the embedded Maker-Pencairan page at `/sim-sppg/maker-pencairan/`.
- The existing Maker-Pencairan authentication flow, role checks, workspace, history, OPS Real, KPM, and account management are intentionally preserved for this phase.
- The Maker client continues to use the same Supabase project and its existing `maker-*` Edge Functions.
- The deployment workflow maps SIM-SPPG's existing publishable key to the legacy Maker client variable `VITE_SUPABASE_ANON_KEY`; no new secret is introduced.

## Database and Edge Functions

The Maker-Pencairan Supabase project reference matches the SIM-SPPG project. Its migrations and Maker Edge Functions are already present in that project. This integration therefore tracks the existing Edge Function source in the SIM-SPPG repository but does not re-apply the historical Maker migrations or deploy Edge Functions as part of the frontend merge.

## Deferred phase

Unifying the Admin login with SIM-SPPG authentication and migrating Akuntan identities to SIM-SPPG-managed users are deliberately deferred. Do not remove the legacy Maker authentication tables, functions, or sessions until the unified-auth migration is designed, tested, and deployed.
