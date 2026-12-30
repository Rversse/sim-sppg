# Maker-Pencairan native SIM-SPPG module

## Frontend architecture

Maker-Pencairan is a native feature module under `src/features/maker-pencairan/`.
It is rendered by `src/pages/MakerPencairanPage.tsx` inside the existing SIM-SPPG
`AppLayout`, router, `AuthProvider`, and Supabase client.

The standalone Maker frontend entrypoint and its `AuthApp` shell are removed.
The module does not create a separate Maker browser session or a second Supabase
client. Admin and Akuntan use their existing SIM-SPPG access token for all module
requests.

The Modul Pencairan sidebar contains the native views:

- Pencairan
- Operasional Real
- Riwayat
- Admin Panel (Admin only)

The active view is selected by a nested route path, so changing views does
not mount another application shell or repeat module initialization:

- Pencairan: `/maker-pencairan`
- Operasional Real: `/maker-pencairan/ops-real`
- Riwayat: `/maker-pencairan/riwayat`
- Admin Panel: `/maker-pencairan/admin`

Legacy `?view=` links are redirected to the matching clean path. Admin Preview
uses a dedicated `/maker-pencairan/preview` path and temporary preview identifiers
to preserve the read-only kitchen context while navigating.

## Preserved Maker capabilities

The native module retains the Maker workspace, transaction entry and validation,
operational-real workflow, RAB rules, import parser, Admin Panel, history/KPM
history components, and their existing service calls. The business components
were moved without rewriting their transaction calculations or data formats.

The module continues to use the existing Supabase project, Maker master-data
tables, transaction/history tables, and audit/history Edge Functions. This keeps
existing snapshots and saved history available without copying records into a
second database.

## Authentication and backend compatibility

- SIM-SPPG owns login, routing, shell, and the current user session.
- Admin and Akuntan access is checked against the linked Maker profile on the
  server-side Maker endpoints.
- Akuntan first-login migration continues to use the selected kitchen and the
  existing Maker credential verification/lockout behavior.
- Legacy Maker authentication tables/functions remain temporarily for account
  migration and compatibility. They are not used to create a second browser
  session for the native module.
- The native page checks the existing Maker credential-reset flag and provides
  the password-change flow within SIM-SPPG.

Do not drop Maker history tables, assignments, credential records, or Edge
Functions until all legacy account migration and compatibility paths have been
explicitly retired and verified.
