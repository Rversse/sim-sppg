create or replace function public.validate_kitchen_account_rule_flow()
returns trigger
language plpgsql
set search_path to 'public'
as $function$
declare
  kitchen_name text;
  account_name_value text;
  account_bank_value text;
  account_number_value text;
begin
  if new.flow_type = 'neutral' then
    select name into kitchen_name
    from public.kitchens
    where id = new.kitchen_id;

    if kitchen_name is null then
      raise exception 'Dapur mapping tidak ditemukan';
    end if;

    if lower(trim(kitchen_name)) in ('sukaraja', 'cihaur') then
      select a.name, a.bank, regexp_replace(a.account_number, '\s', '', 'g')
      into account_name_value, account_bank_value, account_number_value
      from public.accounts a
      where a.id = new.account_id;

      if lower(trim(coalesce(account_name_value, ''))) <> 'koperasi arutala'
        or upper(trim(coalesce(account_bank_value, ''))) <> 'BRI'
        or coalesce(account_number_value, '') <> '010501010432568' then
        raise exception 'Mapping Neutral untuk dapur % harus menggunakan rekening Koperasi Arutala BRI', kitchen_name;
      end if;
    end if;
  end if;

  return new;
end;
$function$;

insert into public.kitchen_account_rules (kitchen_id, account_id, flow_type)
select k.id, a.id, 'neutral'
from public.kitchens k
cross join public.accounts a
where k.name in ('Cihaur', 'Sukaraja')
  and upper(a.name) = 'KOPERASI ARUTALA'
  and upper(a.bank) = 'BRI'
  and regexp_replace(a.account_number, '\s', '', 'g') = '010501010432568'
on conflict (kitchen_id, account_id, flow_type) do nothing;
