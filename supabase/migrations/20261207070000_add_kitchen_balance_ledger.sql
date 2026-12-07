-- Kitchen balance ledger: opening balance, automatic outflows, manual movements,
-- reconciliation adjustments, and immutable edit history.

create table if not exists public.kitchen_balance_entries (
  id uuid primary key default gen_random_uuid(),
  kitchen_id uuid not null references public.kitchens(id) on delete restrict,
  entry_type text not null
    check (entry_type in ('opening_balance', 'top_up', 'withdrawal', 'reconciliation')),
  entry_date date not null,
  amount bigint not null,
  description text not null check (length(btrim(description)) between 2 and 180),
  note text,
  status text not null default 'posted'
    check (status in ('posted', 'cancelled')),
  reconciliation_expected_balance bigint,
  reconciliation_actual_balance bigint,
  reconciliation_source text
    check (reconciliation_source is null or reconciliation_source in ('admin_checked', 'kitchen_reported')),
  last_change_reason text,
  created_by uuid not null default auth.uid() references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint kitchen_balance_entries_amount_by_type check (
    (entry_type in ('opening_balance', 'top_up') and amount > 0)
    or (entry_type = 'withdrawal' and amount < 0)
    or entry_type = 'reconciliation'
  ),
  constraint kitchen_balance_entries_reconciliation_fields check (
    (entry_type = 'reconciliation'
      and reconciliation_expected_balance is not null
      and reconciliation_actual_balance is not null
      and reconciliation_source is not null)
    or
    (entry_type <> 'reconciliation'
      and reconciliation_expected_balance is null
      and reconciliation_actual_balance is null
      and reconciliation_source is null)
  )
);

create unique index if not exists kitchen_balance_one_active_opening_per_kitchen
  on public.kitchen_balance_entries(kitchen_id)
  where entry_type = 'opening_balance' and status = 'posted';

create index if not exists kitchen_balance_entries_kitchen_date_idx
  on public.kitchen_balance_entries(kitchen_id, entry_date, created_at);

create table if not exists public.kitchen_balance_entry_revisions (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.kitchen_balance_entries(id) on delete restrict,
  kitchen_id uuid not null references public.kitchens(id) on delete restrict,
  action text not null check (action in ('created', 'updated', 'cancelled')),
  before_data jsonb,
  after_data jsonb not null,
  change_reason text not null,
  actor_id uuid references auth.users(id),
  actor_name text not null default 'Admin',
  occurred_at timestamptz not null default now()
);

create index if not exists kitchen_balance_entry_revisions_entry_idx
  on public.kitchen_balance_entry_revisions(entry_id, occurred_at desc);

alter table public.kitchen_balance_entries enable row level security;
alter table public.kitchen_balance_entry_revisions enable row level security;

drop policy if exists "kitchen balance entries admin select"
  on public.kitchen_balance_entries;
create policy "kitchen balance entries admin select"
  on public.kitchen_balance_entries
  for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );

drop policy if exists "kitchen balance entries admin insert"
  on public.kitchen_balance_entries;
create policy "kitchen balance entries admin insert"
  on public.kitchen_balance_entries
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );

drop policy if exists "kitchen balance entries admin update"
  on public.kitchen_balance_entries;
create policy "kitchen balance entries admin update"
  on public.kitchen_balance_entries
  for update to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );

drop policy if exists "kitchen balance entry revisions admin select"
  on public.kitchen_balance_entry_revisions;
create policy "kitchen balance entry revisions admin select"
  on public.kitchen_balance_entry_revisions
  for select to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );

grant select, insert, update on public.kitchen_balance_entries to authenticated;
grant select on public.kitchen_balance_entry_revisions to authenticated;

create or replace function public.validate_kitchen_balance_entry()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $function$
declare
  v_opening_date date;
begin
  if tg_op = 'UPDATE' then
    if old.entry_type = 'opening_balance' and new.entry_type <> 'opening_balance' then
      raise exception 'Jenis saldo awal tidak dapat diubah.';
    end if;
    if old.entry_type = 'opening_balance' and new.status = 'cancelled' then
      raise exception 'Saldo awal tidak dapat dibatalkan. Koreksi nominalnya melalui Edit.';
    end if;
    if length(btrim(coalesce(new.last_change_reason, ''))) < 3 then
      raise exception 'Alasan perubahan wajib diisi minimal 3 karakter.';
    end if;
    new.updated_at := now();
    new.updated_by := auth.uid();
  end if;

  if new.entry_type = 'reconciliation' then
    if new.reconciliation_actual_balance < 0 or new.reconciliation_expected_balance < 0 then
      raise exception 'Saldo rekonsiliasi tidak boleh negatif.';
    end if;
    if new.amount <> new.reconciliation_actual_balance - new.reconciliation_expected_balance then
      raise exception 'Nilai penyesuaian harus sama dengan selisih saldo aktual dan saldo sistem.';
    end if;
  end if;

  if new.entry_type <> 'opening_balance' then
    select e.entry_date
      into v_opening_date
    from public.kitchen_balance_entries e
    where e.kitchen_id = new.kitchen_id
      and e.entry_type = 'opening_balance'
      and e.status = 'posted'
      and (tg_op <> 'UPDATE' or e.id <> new.id)
    order by e.entry_date
    limit 1;

    if v_opening_date is null then
      raise exception 'Saldo awal dapur harus dicatat terlebih dahulu.';
    end if;
    if new.entry_date < v_opening_date then
      raise exception 'Tanggal mutasi tidak boleh sebelum tanggal saldo awal.';
    end if;
  end if;

  return new;
end;
$function$;

create or replace function public.set_kitchen_balance_entry_revision()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_action text;
  v_reason text;
  v_actor_id uuid;
  v_actor_name text;
begin
  if tg_op = 'INSERT' then
    v_action := 'created';
    v_reason := 'Pencatatan awal';
    v_actor_id := coalesce(auth.uid(), new.created_by);
    select p.username into v_actor_name from public.profiles p where p.id = v_actor_id;
    insert into public.kitchen_balance_entry_revisions (
      entry_id, kitchen_id, action, before_data, after_data, change_reason, actor_id, actor_name
    ) values (
      new.id, new.kitchen_id, v_action, null, to_jsonb(new), v_reason,
      v_actor_id, coalesce(nullif(btrim(v_actor_name), ''), 'Admin')
    );
    return new;
  end if;

  v_action := case
    when old.status <> 'cancelled' and new.status = 'cancelled' then 'cancelled'
    else 'updated'
  end;
  v_reason := btrim(coalesce(new.last_change_reason, 'Perubahan saldo'));
  v_actor_id := coalesce(auth.uid(), new.updated_by, new.created_by);
  select p.username into v_actor_name from public.profiles p where p.id = v_actor_id;

  insert into public.kitchen_balance_entry_revisions (
    entry_id, kitchen_id, action, before_data, after_data, change_reason, actor_id, actor_name
  ) values (
    new.id, new.kitchen_id, v_action, to_jsonb(old), to_jsonb(new), v_reason,
    v_actor_id, coalesce(nullif(btrim(v_actor_name), ''), 'Admin')
  );
  return new;
end;
$function$;

drop trigger if exists kitchen_balance_entry_validate
  on public.kitchen_balance_entries;
create trigger kitchen_balance_entry_validate
  before insert or update on public.kitchen_balance_entries
  for each row execute function public.validate_kitchen_balance_entry();

drop trigger if exists kitchen_balance_entry_revision
  on public.kitchen_balance_entries;
create trigger kitchen_balance_entry_revision
  after insert or update on public.kitchen_balance_entries
  for each row execute function public.set_kitchen_balance_entry_revision();

revoke all on function public.validate_kitchen_balance_entry() from public, anon, authenticated;
revoke all on function public.set_kitchen_balance_entry_revision() from public, anon, authenticated;

create or replace view public.kitchen_balance_ledger
with (security_invoker = true)
as
with opening_dates as (
  select kitchen_id, min(entry_date) as opening_date
  from public.kitchen_balance_entries
  where entry_type = 'opening_balance' and status = 'posted'
  group by kitchen_id
),
manual_events as (
  select
    'manual:' || e.id::text as event_id,
    e.id as entry_id,
    e.kitchen_id,
    e.entry_date as event_date,
    case
      when e.entry_type = 'opening_balance'
        then (e.entry_date::timestamp at time zone 'Asia/Jakarta')
      else e.created_at
    end as event_at,
    e.entry_type as event_type,
    e.description,
    e.note,
    abs(e.amount) as amount,
    e.amount as signed_amount,
    e.status,
    'manual'::text as source_type,
    case
      when e.entry_type = 'opening_balance' then 'Saldo Awal'
      when e.entry_type = 'top_up' then 'Top-up Manual'
      when e.entry_type = 'withdrawal' then 'Penarikan Manual'
      else 'Rekonsiliasi Saldo'
    end as source_label,
    true as editable,
    coalesce(e.updated_by, e.created_by) as actor_id,
    null::text as source_flow_type,
    null::text as source_category,
    e.reconciliation_expected_balance as expected_balance,
    e.reconciliation_actual_balance as actual_balance,
    e.reconciliation_source,
    case when e.entry_type = 'opening_balance' then 0 else 1 end as event_order
  from public.kitchen_balance_entries e
),
transaction_events as (
  select
    'transaction:' || t.id::text as event_id,
    null::uuid as entry_id,
    t.kitchen_id,
    t.transaction_date as event_date,
    t.created_at as event_at,
    case
      when t.flow_type = 'expense' then 'dashboard_expense'
      when t.flow_type = 'neutral' then 'dashboard_transfer'
      when t.flow_type = 'ops_disbursement' then 'maker_disbursement'
      else 'operational_disbursement'
    end as event_type,
    coalesce(
      nullif(btrim(t.note), ''),
      nullif(btrim(t.destination_label), ''),
      case
        when t.flow_type = 'expense' then 'Pengeluaran Dashboard'
        when t.flow_type = 'neutral' then 'Transfer Dashboard'
        when t.flow_type = 'ops_disbursement' then 'Pencairan Import'
        else 'Pencairan Insentif'
      end
    ) as description,
    t.note,
    t.amount,
    -t.amount as signed_amount,
    'posted'::text as status,
    case
      when t.maker_import_batch_id is not null or t.source_system = 'maker'
        then 'maker_import'
      else 'dashboard'
    end as source_type,
    case
      when t.maker_import_batch_id is not null or t.source_system = 'maker'
        then 'Import Pencairan'
      else 'Dashboard Manual'
    end as source_label,
    false as editable,
    coalesce(t.edited_by, t.created_by) as actor_id,
    t.flow_type as source_flow_type,
    t.category as source_category,
    null::bigint as expected_balance,
    null::bigint as actual_balance,
    null::text as reconciliation_source,
    coalesce(t.maker_import_line_number, 0) as event_order
  from public.transactions t
  where t.kitchen_id is not null
    and t.flow_type in ('expense', 'neutral', 'ops_disbursement', 'operational_disbursement')
),
audit_events as (
  select
    'audit:' || r.id::text as event_id,
    null::uuid as entry_id,
    b.kitchen_id,
    b.transaction_date as event_date,
    r.created_at as event_at,
    'maker_audit'::text as event_type,
    concat_ws(
      ' · ',
      nullif(btrim(r.source_category), ''),
      nullif(btrim(r.recipient_name), ''),
      nullif(btrim(r.details), '')
    ) as description,
    r.exclusion_reason as note,
    coalesce(r.revised_amount, r.amount) as amount,
    -coalesce(r.revised_amount, r.amount) as signed_amount,
    'posted'::text as status,
    'maker_audit'::text as source_type,
    'Audit Import Pencairan'::text as source_label,
    false as editable,
    r.revised_by as actor_id,
    r.flow_type as source_flow_type,
    r.category as source_category,
    null::bigint as expected_balance,
    null::bigint as actual_balance,
    null::text as reconciliation_source,
    100000 + r.line_number as event_order
  from public.maker_import_batch_rows r
  join public.maker_import_batches b on b.id = r.batch_id
  where r.disposition = 'excluded'
    and r.transaction_id is null
    and coalesce(r.revised_amount, r.amount) > 0
    and (r.flow_type is null or r.flow_type not in ('income', 'ops_disbursement_real'))
    and coalesce(r.maker_kind, '') <> 'rab'
),
all_events as (
  select * from manual_events
  union all
  select * from transaction_events
  union all
  select * from audit_events
),
eligible_events as (
  select e.*
  from all_events e
  join opening_dates o on o.kitchen_id = e.kitchen_id
  where e.event_date >= o.opening_date
)
select
  e.event_id,
  e.entry_id,
  e.kitchen_id,
  e.event_date,
  e.event_at,
  e.event_type,
  e.description,
  e.note,
  e.amount,
  e.signed_amount,
  e.status,
  e.source_type,
  e.source_label,
  e.editable,
  e.actor_id,
  e.source_flow_type,
  e.source_category,
  e.expected_balance,
  e.actual_balance,
  e.reconciliation_source,
  e.event_order,
  sum(case when e.status = 'posted' then e.signed_amount else 0 end)
    over (
      partition by e.kitchen_id
      order by e.event_date, e.event_at, e.event_order, e.event_id
      rows between unbounded preceding and current row
    ) as running_balance
from eligible_events e;

grant select on public.kitchen_balance_ledger to authenticated;

do $publication$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'kitchen_balance_entries'
    ) then
    alter publication supabase_realtime add table public.kitchen_balance_entries;
  end if;
end;
$publication$;

notify pgrst, 'reload schema';
