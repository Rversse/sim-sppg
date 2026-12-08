create table if not exists public.sim_sppg_kpm_version (
  id smallint primary key check (id = 1),
  updated_at timestamptz not null default clock_timestamp()
);

insert into public.sim_sppg_kpm_version (id, updated_at)
values (1, clock_timestamp())
on conflict (id) do nothing;

alter table public.sim_sppg_kpm_version enable row level security;

revoke all on table public.sim_sppg_kpm_version from public, anon, authenticated;
grant select on table public.sim_sppg_kpm_version to authenticated;

drop policy if exists sim_sppg_kpm_version_read on public.sim_sppg_kpm_version;
create policy sim_sppg_kpm_version_read
on public.sim_sppg_kpm_version
for select
to authenticated
using (
  exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('admin', 'operator', 'viewer')
  )
);

create or replace function public.touch_sim_sppg_kpm_version()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
  update public.sim_sppg_kpm_version
  set updated_at = clock_timestamp()
  where id = 1;
end;
$function$;

revoke all on function public.touch_sim_sppg_kpm_version() from public, anon, authenticated;

create or replace function public.track_sim_sppg_kpm_daily_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
  perform public.touch_sim_sppg_kpm_version();
  return null;
end;
$function$;

revoke all on function public.track_sim_sppg_kpm_daily_change() from public, anon, authenticated;

drop trigger if exists track_sim_sppg_kpm_daily_change on public.maker_kpm_daily;
create trigger track_sim_sppg_kpm_daily_change
after insert or update or delete on public.maker_kpm_daily
for each statement
execute function public.track_sim_sppg_kpm_daily_change();

create or replace function public.track_sim_sppg_kpm_draft_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  old_visible boolean := false;
  new_visible boolean := false;
begin
  if tg_op = 'INSERT' then
    new_visible := new.deleted_at is null
      and new.status = 'ready'
      and new.transaction_date is not null;

    if new_visible then
      perform public.touch_sim_sppg_kpm_version();
    end if;

    return new;
  elsif tg_op = 'DELETE' then
    old_visible := old.deleted_at is null
      and old.status = 'ready'
      and old.transaction_date is not null;

    if old_visible then
      perform public.touch_sim_sppg_kpm_version();
    end if;

    return old;
  end if;

  old_visible := old.deleted_at is null
    and old.status = 'ready'
    and old.transaction_date is not null;
  new_visible := new.deleted_at is null
    and new.status = 'ready'
    and new.transaction_date is not null;

  if (old_visible or new_visible)
    and (
      old.kitchen_id is distinct from new.kitchen_id
      or old.transaction_date is distinct from new.transaction_date
      or old.status is distinct from new.status
      or old.deleted_at is distinct from new.deleted_at
      or old.payload #>> '{transaction,kpm}' is distinct from new.payload #>> '{transaction,kpm}'
    )
  then
    perform public.touch_sim_sppg_kpm_version();
  end if;

  return new;
end;
$function$;

revoke all on function public.track_sim_sppg_kpm_draft_change() from public, anon, authenticated;

drop trigger if exists track_sim_sppg_kpm_draft_change on public.maker_drafts;
create trigger track_sim_sppg_kpm_draft_change
after insert or update or delete on public.maker_drafts
for each row
execute function public.track_sim_sppg_kpm_draft_change();

do $migration$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'sim_sppg_kpm_version'
  ) then
    alter publication supabase_realtime
      add table public.sim_sppg_kpm_version;
  end if;

  if to_regclass('public.kitchen_supplier_rules') is not null then
    execute 'drop trigger if exists bump_maker_master_data_version on public.kitchen_supplier_rules';
    execute 'create trigger bump_maker_master_data_version after insert or update or delete on public.kitchen_supplier_rules for each statement execute function public.bump_maker_master_data_version()';
  end if;
end;
$migration$;
