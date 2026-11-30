-- Allow administrators to review and correct amounts on Maker audit-only rows.
-- The original Maker amount remains immutable in maker_import_batch_rows.amount.
alter table public.maker_import_batch_rows
  add column if not exists revised_amount bigint,
  add column if not exists revised_by uuid references auth.users(id),
  add column if not exists revised_at timestamptz,
  add column if not exists revision_note text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'maker_import_batch_rows_revised_amount_check'
      and conrelid = 'public.maker_import_batch_rows'::regclass
  ) then
    alter table public.maker_import_batch_rows
      add constraint maker_import_batch_rows_revised_amount_check
      check (revised_amount is null or revised_amount > 0);
  end if;
end
$$;

create table if not exists public.maker_import_audit_revisions (
  id uuid primary key default gen_random_uuid(),
  maker_import_batch_row_id uuid not null
    references public.maker_import_batch_rows(id) on delete cascade,
  original_amount bigint not null check (original_amount > 0),
  previous_amount bigint not null check (previous_amount > 0),
  revised_amount bigint not null check (revised_amount > 0),
  revision_note text not null check (length(btrim(revision_note)) between 3 and 500),
  actor_id uuid not null references auth.users(id),
  actor_username text not null,
  actor_role text not null check (actor_role = 'admin'),
  created_at timestamptz not null default now()
);

create index if not exists maker_import_audit_revisions_row_idx
  on public.maker_import_audit_revisions(maker_import_batch_row_id, created_at desc);

alter table public.maker_import_audit_revisions enable row level security;

drop policy if exists "maker import audit revisions admin select"
  on public.maker_import_audit_revisions;
create policy "maker import audit revisions admin select"
  on public.maker_import_audit_revisions
  for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );

revoke all on public.maker_import_audit_revisions from anon, authenticated;
grant select on public.maker_import_audit_revisions to authenticated;

create or replace function public.revise_maker_audit_amount(
  p_row_id uuid,
  p_revised_amount bigint,
  p_revision_note text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_role text;
  v_username text;
  v_original_amount bigint;
  v_current_revision bigint;
  v_disposition text;
  v_transaction_id uuid;
  v_previous_amount bigint;
  v_note text := btrim(coalesce(p_revision_note, ''));
  v_now timestamptz := now();
begin
  if v_user_id is null then
    raise exception 'Sesi login tidak valid.';
  end if;

  select p.role, p.username
    into v_role, v_username
  from public.profiles p
  where p.id = v_user_id;

  if v_role is distinct from 'admin' then
    raise exception 'Hanya Admin yang dapat merevisi nominal Audit Maker.';
  end if;

  if p_row_id is null then
    raise exception 'Baris Audit tidak valid.';
  end if;

  if p_revised_amount is null or p_revised_amount <= 0 then
    raise exception 'Nominal revisi harus lebih besar dari 0.';
  end if;

  if length(v_note) < 3 or length(v_note) > 500 then
    raise exception 'Catatan revisi wajib diisi (3–500 karakter).';
  end if;

  select r.amount, r.revised_amount, r.disposition, r.transaction_id
    into v_original_amount, v_current_revision, v_disposition, v_transaction_id
  from public.maker_import_batch_rows r
  where r.id = p_row_id
  for update;

  if not found then
    raise exception 'Data Audit Maker tidak ditemukan.';
  end if;

  if v_disposition <> 'excluded' or v_transaction_id is not null then
    raise exception 'Hanya baris berstatus Audit yang dapat direvisi melalui fitur ini.';
  end if;

  if v_original_amount is null or v_original_amount <= 0 then
    raise exception 'Nominal asli Maker tidak valid.';
  end if;

  v_previous_amount := coalesce(v_current_revision, v_original_amount);
  if p_revised_amount = v_previous_amount then
    raise exception 'Nominal revisi sama dengan nominal yang sedang berlaku.';
  end if;

  insert into public.maker_import_audit_revisions (
    maker_import_batch_row_id, original_amount, previous_amount,
    revised_amount, revision_note, actor_id, actor_username, actor_role,
    created_at
  ) values (
    p_row_id, v_original_amount, v_previous_amount,
    p_revised_amount, v_note, v_user_id,
    coalesce(nullif(btrim(v_username), ''), 'Admin'), 'admin', v_now
  );

  update public.maker_import_batch_rows
  set revised_amount = p_revised_amount,
      revised_by = v_user_id,
      revised_at = v_now,
      revision_note = v_note
  where id = p_row_id;

  return jsonb_build_object(
    'row_id', p_row_id,
    'original_amount', v_original_amount,
    'previous_amount', v_previous_amount,
    'revised_amount', p_revised_amount,
    'revised_at', v_now,
    'revised_by', coalesce(nullif(btrim(v_username), ''), 'Admin')
  );
end;
$function$;

revoke all on function public.revise_maker_audit_amount(uuid, bigint, text)
  from public, anon, authenticated;
grant execute on function public.revise_maker_audit_amount(uuid, bigint, text)
  to authenticated;
