-- Keep the rendered timeline order identical to the window-function ledger order.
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
  sum(case when e.status = 'posted' then e.signed_amount else 0 end)
    over (
      partition by e.kitchen_id
      order by e.event_date, e.event_at, e.event_order, e.event_id
      rows between unbounded preceding and current row
    ) as running_balance,
  e.event_order
from eligible_events e;

grant select on public.kitchen_balance_ledger to authenticated;
notify pgrst, 'reload schema';
