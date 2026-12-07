-- Rebuild the kitchen balance ledger around actual VA movements.
-- Daily automatic movements are aggregated by category so individual suppliers,
-- recipients, and audit rows are not exposed as separate balance entries.
-- Linked Maker audit rows are represented by their transaction row and are not repeated.

alter table public.kitchen_balance_entries
  add column if not exists balance_basis text not null default 'opening_balance'
  check (balance_basis in ('opening_balance', 'remaining_balance'));

create or replace view public.kitchen_balance_ledger
with (security_invoker = true)
as
with transaction_source_rows as (
  select
    t.kitchen_id,
    t.transaction_date as event_date,
    case
      when t.flow_type = 'income' and t.category = 'RAB'
        then 'rab_payout'
      when t.flow_type = 'neutral' and t.category = 'OPS'
        and lower(regexp_replace(btrim(coalesce(a.name, '')), '\s+', ' ', 'g')) = 'koperasi arutala'
        then 'ops_arutala'
      when t.flow_type = 'ops_disbursement' and t.category = 'OPS'
        then 'ops_pencairan'
      when t.flow_type = 'operational_disbursement' and t.operational_type = 'sppg_rent'
        then 'sppg_incentive'
      when t.flow_type = 'operational_disbursement' and t.operational_type = 'pic_incentive'
        then 'pic_incentive'
      when t.flow_type = 'operational_disbursement' and t.operational_type = 'relawan_salary'
        then 'relawan_salary'
    end as group_key,
    t.amount::bigint as amount,
    t.flow_type as source_flow_type
  from public.transactions t
  left join public.accounts a on a.id = t.account_id
  where t.kitchen_id is not null
    and (
      (t.flow_type = 'income' and t.category = 'RAB')
      or (
        t.flow_type = 'neutral'
        and t.category = 'OPS'
        and lower(regexp_replace(btrim(coalesce(a.name, '')), '\s+', ' ', 'g')) = 'koperasi arutala'
      )
      or (t.flow_type = 'ops_disbursement' and t.category = 'OPS')
      or (
        t.flow_type = 'operational_disbursement'
        and t.operational_type in ('sppg_rent', 'pic_incentive', 'relawan_salary')
      )
    )
),
audit_source_rows as (
  select
    b.kitchen_id,
    b.transaction_date as event_date,
    case
      when (r.flow_type = 'income' and r.category = 'RAB')
        or r.maker_kind = 'rab'
        then 'rab_payout'
      when r.flow_type = 'neutral'
        and r.category = 'OPS'
        and lower(regexp_replace(btrim(coalesce(a.name, '')), '\\s+', ' ', 'g')) = 'koperasi arutala'
        then 'ops_arutala'
      when (r.flow_type = 'ops_disbursement' and r.category = 'OPS')
        or r.maker_kind = 'ops_harian'
        then 'ops_pencairan'
      when (r.flow_type = 'operational_disbursement' and r.operational_type = 'sppg_rent')
        or r.maker_kind = 'sppg_rent'
        then 'sppg_incentive'
      when (r.flow_type = 'operational_disbursement' and r.operational_type = 'pic_incentive')
        or r.maker_kind in ('pic_school', 'pic_posyandu', 'combined_pic_incentive')
        then 'pic_incentive'
      when (r.flow_type = 'operational_disbursement' and r.operational_type = 'relawan_salary')
        or r.maker_kind in ('relawan_salary', 'security_salary')
        then 'relawan_salary'
    end as group_key,
    coalesce(r.revised_amount, r.amount)::bigint as amount,
    r.flow_type as source_flow_type
  from public.maker_import_batch_rows r
  join public.maker_import_batches b on b.id = r.batch_id
  left join public.accounts a on a.id = r.account_id
  where r.transaction_id is null
    and coalesce(r.revised_amount, r.amount) > 0
),
all_automatic_rows as (
  select * from transaction_source_rows where group_key is not null
  union all
  select * from audit_source_rows where group_key is not null
),
 daily_automatic_events as (
  select
    'auto:' || r.kitchen_id::text || ':' || r.event_date::text || ':' || r.group_key as event_id,
    null::uuid as entry_id,
    r.kitchen_id,
    r.event_date,
    (r.event_date::timestamp at time zone 'Asia/Jakarta') as event_at,
    case
      when r.group_key = 'rab_payout' then 'auto_rab_payout'
      when r.group_key = 'ops_arutala' then 'auto_ops_arutala'
      when r.group_key = 'ops_pencairan' then 'auto_ops_pencairan'
      when r.group_key = 'sppg_incentive' then 'auto_sppg_incentive'
      when r.group_key = 'pic_incentive' then 'auto_pic_incentive'
      when r.group_key = 'relawan_salary' then 'auto_relawan_salary'
      else 'auto_relawan_salary'
    end as event_type,
    'Akumulasi transaksi harian'::text as description,
    null::text as note,
    sum(r.amount)::bigint as amount,
    -sum(r.amount)::bigint as signed_amount,
    'posted'::text as status,
    'dashboard'::text as source_type,
    'Otomatis · Dashboard / Import / Audit'::text as source_label,
    false as editable,
    null::uuid as actor_id,
    case
      when r.group_key = 'ops_arutala' then 'neutral'
      when r.group_key = 'ops_pencairan' then 'ops_disbursement'
      else 'operational_disbursement'
    end as source_flow_type,
    case
      when r.group_key = 'rab_payout' then 'RAB'
      when r.group_key in ('ops_arutala', 'ops_pencairan') then 'OPS'
      else 'OPERATIONAL'
    end as source_category,
    null::bigint as expected_balance,
    null::bigint as actual_balance,
    null::text as reconciliation_source,
    null::text as balance_basis,
    null::date as balance_as_of_date,
    case
      when r.group_key = 'rab_payout' then 10
      when r.group_key = 'ops_arutala' then 20
      when r.group_key = 'ops_pencairan' then 30
      when r.group_key = 'sppg_incentive' then 50
      when r.group_key = 'pic_incentive' then 60
      else 60
    end as event_order
  from all_automatic_rows r
  group by r.kitchen_id, r.event_date, r.group_key
),
opening_dates as (
  select
    e.kitchen_id,
    e.entry_date as balance_as_of_date,
    e.balance_basis,
    case
      when e.balance_basis = 'remaining_balance' then coalesce((
        select min(d.event_date)
        from daily_automatic_events d
        where d.kitchen_id = e.kitchen_id
          and d.event_date <= e.entry_date
      ), e.entry_date)
      else e.entry_date
    end as opening_date
  from public.kitchen_balance_entries e
  where e.entry_type = 'opening_balance' and e.status = 'posted'
),
manual_events as (
  select
    'manual:' || e.id::text as event_id,
    e.id as entry_id,
    e.kitchen_id,
    case
      when e.entry_type = 'opening_balance' then o.opening_date
      else e.entry_date
    end as event_date,
    case
      when e.entry_type = 'opening_balance'
        then (o.opening_date::timestamp at time zone 'Asia/Jakarta')
      else e.created_at
    end as event_at,
    e.entry_type as event_type,
    e.description,
    e.note,
    case
      when e.entry_type = 'opening_balance' and e.balance_basis = 'remaining_balance'
        then e.amount + coalesce((
          select sum(-d.signed_amount)
          from daily_automatic_events d
          where d.kitchen_id = e.kitchen_id
            and d.event_date <= e.entry_date
            and d.signed_amount < 0
        ), 0)
      else abs(e.amount)
    end::bigint as amount,
    case
      when e.entry_type = 'opening_balance' and e.balance_basis = 'remaining_balance'
        then e.amount + coalesce((
          select sum(-d.signed_amount)
          from daily_automatic_events d
          where d.kitchen_id = e.kitchen_id
            and d.event_date <= e.entry_date
            and d.signed_amount < 0
        ), 0)
      else e.amount
    end::bigint as signed_amount,
    e.status,
    'manual'::text as source_type,
    case
      when e.entry_type = 'opening_balance' and e.balance_basis = 'remaining_balance' then 'Saldo Sisa (dihitung)'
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
    e.balance_basis,
    case when e.entry_type = 'opening_balance' then e.entry_date else null::date end as balance_as_of_date,
    case when e.entry_type = 'opening_balance' then 0 else 1 end as event_order
  from public.kitchen_balance_entries e
  left join opening_dates o on o.kitchen_id = e.kitchen_id
),
all_events as (
  select * from manual_events
  union all
  select * from daily_automatic_events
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
  e.event_order,
  e.balance_basis,
  e.balance_as_of_date
from eligible_events e;

grant select on public.kitchen_balance_ledger to authenticated;
notify pgrst, 'reload schema';
