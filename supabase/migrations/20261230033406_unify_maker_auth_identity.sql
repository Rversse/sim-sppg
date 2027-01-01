-- Link Maker identities to the single SIM-SPPG authentication system.
-- Existing Maker user_id values remain unchanged because histories, assignments,
-- credentials and sessions reference them.
alter table public.maker_profiles
  add column if not exists auth_user_id uuid references auth.users(id) on delete set null;

create unique index if not exists maker_profiles_auth_user_id_unique
  on public.maker_profiles(auth_user_id)
  where auth_user_id is not null;

-- The existing SIM-SPPG Admin is the sole Admin identity for both applications.
update public.maker_profiles as maker
set auth_user_id = profile.id,
    updated_at = now()
from public.profiles as profile
where maker.role = 'admin'
  and maker.is_active = true
  and profile.role = 'admin'
  and profile.username = 'admin'
  and maker.auth_user_id is null;

-- Permit Akuntan identities in SIM-SPPG while keeping all existing role values.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role = any (array['admin','operator','viewer','guest','koperasi','accountant']::text[]));
