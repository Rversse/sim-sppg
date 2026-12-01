-- OPS HARIAN entries whose source detail is Gaji Pengawas Keuangan or
-- Gaji Pengawas Gizi must remain audit-only in every kitchen, regardless of
-- destination account, generic OPS mapping, or client-supplied disposition.

DO $migration$
DECLARE
  v_definition text;
  v_old text;
  v_new text;
BEGIN
  v_definition := pg_get_functiondef(
    'public.import_maker_transactions(text,uuid,date,text,jsonb)'::regprocedure
  );

  IF position('Gaji Pengawas Keuangan diblokir dari transaksi SIM-SPPG di semua dapur.' in v_definition) > 0 THEN
    RAISE EXCEPTION 'OPS HARIAN Pengawas audit-only rule is already installed.';
  END IF;

  v_old := $old$
    if v_requested_disposition = 'excluded' and v_disposition <> 'excluded' then
      raise exception 'Baris % tidak memenuhi aturan pengecualian yang diizinkan.', v_line_number;
    end if;
    if v_disposition = 'excluded' then
$old$;

  v_new := $new$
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

    if v_requested_disposition = 'excluded' and v_disposition <> 'excluded' then
      raise exception 'Baris % tidak memenuhi aturan pengecualian yang diizinkan.', v_line_number;
    end if;
    if v_disposition = 'excluded' then
$new$;

  IF position(v_old in v_definition) = 0 THEN
    RAISE EXCEPTION 'Maker audit disposition block was not found; migration aborted.';
  END IF;

  IF length(v_definition) - length(replace(v_definition, v_old, '')) <> length(v_old) THEN
    RAISE EXCEPTION 'Maker audit disposition block is ambiguous; migration aborted.';
  END IF;

  v_definition := replace(v_definition, v_old, v_new);
  EXECUTE v_definition;
END;
$migration$;

NOTIFY pgrst, 'reload schema';
