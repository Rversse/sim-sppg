-- Move the existing global OPS HARIAN Pengawas audit-only guard before
-- operational-account mapping resolution. The previous guard was placed
-- after mapping validation, so a blocked salary could still fail as ops_harian
-- before reaching the audit insert branch.

DO $migration$
DECLARE
  v_definition text;
  v_guard text;
  v_resolver text;
  v_guard_position integer;
  v_resolver_position integer;
BEGIN
  v_definition := pg_get_functiondef(
    'public.import_maker_transactions(text,uuid,date,text,jsonb)'::regprocedure
  );

  v_guard := $guard$
    -- These two OPS HARIAN descriptions are globally audit-only. Match the
    -- immutable source line as well as parsed details so a client cannot clear
    -- the editable detail field or choose another destination to bypass the block.
    IF v_kind = 'ops_harian' AND (
      lower(regexp_replace(coalesce(v_raw_line, '') || ' ' || coalesce(v_details, ''), '\s+', ' ', 'g'))
        LIKE '%gaji pengawas keuangan%'
      OR lower(regexp_replace(coalesce(v_raw_line, '') || ' ' || coalesce(v_details, ''), '\s+', ' ', 'g'))
        LIKE '%gaji pengawas gizi%'
    ) THEN
      v_disposition := 'excluded';
      v_exclusion_reason := CASE
        WHEN lower(regexp_replace(coalesce(v_raw_line, '') || ' ' || coalesce(v_details, ''), '\s+', ' ', 'g'))
          LIKE '%gaji pengawas keuangan%'
          THEN 'Gaji Pengawas Keuangan diblokir dari transaksi SIM-SPPG di semua dapur. Baris hanya disimpan untuk audit.'
        ELSE 'Gaji Pengawas Gizi diblokir dari transaksi SIM-SPPG di semua dapur. Baris hanya disimpan untuk audit.'
      END;
    END IF;

$guard$;

  v_resolver := $resolver$
    -- Resolve every operational target from Data Rekening. This is the single source of truth
    -- for import eligibility; mismatches block save rather than being silently excluded.
    v_rule_type := case
$resolver$;

  v_guard_position := position(v_guard in v_definition);
  v_resolver_position := position(v_resolver in v_definition);

  IF v_guard_position = 0 THEN
    RAISE EXCEPTION 'Existing Pengawas audit-only guard was not found; migration aborted.';
  END IF;

  IF v_resolver_position = 0 THEN
    RAISE EXCEPTION 'Operational mapping resolver anchor was not found; migration aborted.';
  END IF;

  IF v_guard_position < v_resolver_position THEN
    RAISE EXCEPTION 'Pengawas audit-only guard is already before mapping resolution.';
  END IF;

  IF length(v_definition) - length(replace(v_definition, v_guard, '')) <> length(v_guard) THEN
    RAISE EXCEPTION 'Pengawas audit-only guard is ambiguous; migration aborted.';
  END IF;

  v_definition := replace(v_definition, v_guard, '');
  v_definition := replace(v_definition, v_resolver, v_guard || v_resolver);

  EXECUTE v_definition;
END;
$migration$;

NOTIFY pgrst, 'reload schema';
