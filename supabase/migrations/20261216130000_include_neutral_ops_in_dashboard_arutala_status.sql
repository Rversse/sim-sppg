-- Treat both GAS and OPS neutral transactions on the kitchen's mapped Koperasi Arutala account
-- as one OPS - Arutala dashboard status dot. Keep the transaction flow_type unchanged.
CREATE OR REPLACE FUNCTION public.get_dashboard_daily_status(p_selected_date date)
 RETURNS TABLE(
   kitchen_id uuid,
   kitchen_name text,
   income boolean,
   expense boolean,
   ops_real boolean,
   gas boolean,
   operational boolean
 )
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
with transaction_flags as (
  select
    t.kitchen_id,
    coalesce(bool_or(t.flow_type = 'income'), false) as income,
    coalesce(bool_or(t.flow_type = 'expense' and t.category = 'Supplier'), false) as expense,
    coalesce(bool_or(t.flow_type = 'expense' and t.category = 'OPS'), false) as ops_real,
    coalesce(bool_or(
      t.flow_type = 'neutral'
      and t.category in ('GAS', 'OPS')
      and lower(regexp_replace(btrim(coalesce(a.name, '')), '\\s+', ' ', 'g')) = 'koperasi arutala'
      and exists (
        select 1
        from public.kitchen_account_rules kar
        where kar.kitchen_id = t.kitchen_id
          and kar.account_id = t.account_id
          and kar.flow_type = 'neutral'
      )
    ), false) as gas,
    coalesce(bool_or(t.flow_type = 'ops_disbursement'), false) as operational
  from public.transactions t
  left join public.accounts a on a.id = t.account_id
  where t.transaction_date = p_selected_date
  group by t.kitchen_id
)
select
  k.id as kitchen_id,
  k.name as kitchen_name,
  coalesce(tf.income, false) as income,
  coalesce(tf.expense, false) as expense,
  coalesce(tf.ops_real, false) as ops_real,
  coalesce(tf.gas, false) as gas,
  coalesce(tf.operational, false) as operational
from public.kitchens k
left join transaction_flags tf
  on tf.kitchen_id = k.id
where k.is_active = true
order by k.name;
$function$;
