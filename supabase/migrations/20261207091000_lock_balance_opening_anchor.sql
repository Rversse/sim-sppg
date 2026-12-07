-- Keep ledger chronology stable: the kitchen and opening-balance date are immutable.
create or replace function public.validate_kitchen_balance_entry()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $function$
declare
  v_opening_date date;
begin
  if tg_op = 'UPDATE' then
    if old.kitchen_id <> new.kitchen_id then
      raise exception 'Dapur pada mutasi saldo tidak dapat diubah.';
    end if;
    if old.entry_type = 'opening_balance' and new.entry_date <> old.entry_date then
      raise exception 'Tanggal saldo awal tidak dapat diubah.';
    end if;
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
