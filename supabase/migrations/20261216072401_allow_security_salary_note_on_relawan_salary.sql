-- Allow Maker Gaji Security period tags to be stored as notes on the
-- existing Gaji Relawan operational transaction type.
-- The original Maker source kind remains security_salary for audit history.

CREATE OR REPLACE FUNCTION public.validate_transaction_flow()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  kitchen_name text;
begin
  if new.flow_type = 'income' then
    if new.category <> 'RAB'
       or new.account_id is null
       or new.supplier_id is not null
       or nullif(trim(coalesce(new.destination_label, '')), '') is not null then
      raise exception 'Flow Pencairan / RAB tidak valid';
    end if;

  elsif new.flow_type = 'expense' then
    if new.category = 'Supplier' then
      if new.account_id is not null
         or new.supplier_id is null
         or nullif(trim(coalesce(new.destination_label, '')), '') is not null then
        raise exception 'Flow Real / RAB tidak valid';
      end if;
    elsif new.category = 'OPS' then
      if new.account_id is not null
         or new.supplier_id is not null
         or nullif(trim(coalesce(new.destination_label, '')), '') is not null then
        raise exception 'Flow OPS / Arutala Real tidak valid';
      end if;
    else
      raise exception 'Kategori flow expense tidak valid';
    end if;

  elsif new.flow_type = 'neutral' then
    if new.category not in ('GAS', 'LAIN_LAIN', 'OPS')
       or new.account_id is null
       or new.supplier_id is not null
       or nullif(trim(coalesce(new.destination_label, '')), '') is not null then
      raise exception 'Flow neutral tidak valid';
    end if;

    select name
    into kitchen_name
    from public.kitchens
    where id = new.kitchen_id;

    if kitchen_name is null then
      raise exception 'Dapur transaksi tidak ditemukan';
    end if;

    if new.category in ('GAS', 'OPS') and not exists (
      select 1
      from public.kitchen_account_rules kar
      where kar.kitchen_id = new.kitchen_id
        and kar.account_id = new.account_id
        and kar.flow_type = 'neutral'
    ) then
      raise exception 'Transaksi netral harus memakai rekening yang dimapping netral untuk dapur ini';
    end if;

    if new.category = 'LAIN_LAIN' and not exists (
      select 1
      from public.kitchen_account_rules kar
      join public.accounts a on a.id = kar.account_id
      where kar.kitchen_id = new.kitchen_id
        and kar.account_id = new.account_id
        and kar.flow_type in ('income', 'neutral')
        and upper(regexp_replace(btrim(a.bank), '\s+', ' ', 'g')) = 'BNI'
        and lower(regexp_replace(btrim(a.name), '\s+', ' ', 'g')) = 'koperasi arutala'
    ) then
      raise exception 'Lain-lain hanya boleh masuk ke rekening Koperasi Arutala BNI, Akuntan, atau Aslap';
    end if;

  elsif new.flow_type = 'ops_disbursement' then
    if new.category <> 'OPS'
       or new.account_id is not null
       or new.supplier_id is not null
       or nullif(trim(coalesce(new.destination_label, '')), '') is null then
      raise exception 'Flow OPS / Pencairan tidak valid';
    end if;

  elsif new.flow_type = 'ops_disbursement_real' then
    if new.category <> 'OPS'
       or new.account_id is not null
       or new.supplier_id is not null
       or nullif(trim(coalesce(new.destination_label, '')), '') is not null
       or new.operational_type is not null then
      raise exception 'Flow OPS / Pencairan Real tidak valid';
    end if;

  elsif new.flow_type = 'operational_disbursement' then
    if new.category <> 'OPERATIONAL'
       or new.operational_type is null
       or new.account_id is not null
       or new.supplier_id is not null
       or nullif(trim(coalesce(new.destination_label, '')), '') is not null
       or (
         new.note is not null
         and not (
           new.operational_type = 'relawan_salary'
           and new.note ~* '^GAJI SECURITY [0-9]+ HARI \([0-9]{1,2}(-[0-9]{1,2})? [A-Za-z]{3} [0-9]{4}(-[0-9]{1,2} [A-Za-z]{3} [0-9]{4})?\)$'
         )
         and new.operational_type is distinct from 'vehicle_rent'
       ) then
      raise exception 'Flow Pencairan Operasional tidak valid';
    end if;

  else
    raise exception 'Flow transaksi tidak dikenali';
  end if;

  return new;
end;
$function$;
