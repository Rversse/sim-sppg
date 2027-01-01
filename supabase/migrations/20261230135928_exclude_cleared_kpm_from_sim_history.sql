-- Exclude cleared daily KPM records from the SIM-SPPG history report.
-- Keep the row for audit in maker_kpm_daily; a cleared record must read as not filled.

create or replace function private.sim_sppg_kpm_daily(
  p_kitchen_id uuid default null,
  p_date_from date default null,
  p_date_to date default null
)
returns table (
  kitchen_id uuid,
  kitchen_name text,
  transaction_date date,
  jumlah_kpm bigint,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $function$
declare
  v_role text;
  v_from date;
  v_to date;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode='42501';
  end if;

  select p.role into v_role
  from public.profiles p
  where p.id=auth.uid();

  if v_role is null or v_role not in ('admin','operator','viewer') then
    raise exception 'Insufficient role to read KPM data' using errcode='42501';
  end if;

  if p_date_from is not null and p_date_to is not null and p_date_from>p_date_to then
    raise exception 'Invalid date range' using errcode='22023';
  end if;

  v_from:=coalesce(p_date_from,(select min(kpm_date) from public.maker_kpm_daily),current_date);
  v_to:=coalesce(p_date_to,current_date);

  return query
  with days as (
    select d::date as work_date
    from generate_series(v_from::timestamp,v_to::timestamp,interval '1 day') d
    where extract(isodow from d) between 1 and 5
  ),
  active_kitchens as (
    select k.id,k.name
    from public.kitchens k
    where k.is_active=true and (p_kitchen_id is null or k.id=p_kitchen_id)
  )
  select
    k.id,
    k.name::text,
    days.work_date,
    r.jumlah_kpm::bigint,
    r.updated_at
  from active_kitchens k
  cross join days
  left join public.maker_kpm_daily r
    on r.kitchen_id=k.id
   and r.kpm_date=days.work_date
   and r.is_cleared=false
  order by days.work_date desc,k.name asc;
end;
$function$;

revoke all on function private.sim_sppg_kpm_daily(uuid,date,date) from public, anon;
grant execute on function private.sim_sppg_kpm_daily(uuid,date,date) to authenticated;
