-- Permit OPS HARIAN Pengawas salary audit rows with placeholder recipient/account fields.
-- Their source description is authoritative; they are always excluded before mapping resolution.

DO $migration$
DECLARE
  v_definition text;
  v_old text;
  v_new text;
BEGIN
  v_definition := pg_get_functiondef(
    'public.import_maker_transactions(text,uuid,date,text,jsonb)'::regprocedure
  );

  IF position('OPS HARIAN Pengawas salary placeholders do not require bank/account identity' in v_definition) > 0 THEN
    RAISE EXCEPTION 'OPS HARIAN Pengawas placeholder guard is already installed.';
  END IF;

  v_old := $old$
    elsif v_kind = 'real_ops' or (v_kind = 'lain_lain' and v_requested_disposition = 'excluded') then
      -- OPS Real and explicitly Blocked Lain-lain rows do not need a bank/account identity in the source line.
      v_source_recipient := '';
      v_source_bank := '';
      v_source_account_number := '';
$old$;

  v_new := $new$
    elsif v_kind = 'ops_harian' and (
      lower(regexp_replace(coalesce(v_raw_line, '') || ' ' || coalesce(v_details, ''), '\\s+', ' ', 'g'))
        like '%gaji pengawas keuangan%'
      or lower(regexp_replace(coalesce(v_raw_line, '') || ' ' || coalesce(v_details, ''), '\\s+', ' ', 'g'))
        like '%gaji pengawas gizi%'
    ) then
      -- OPS HARIAN Pengawas salaries are globally audit-only. Maker uses placeholder
      -- recipient/account fields, so preserve the source line and skip identity parsing.
      v_source_recipient := '';
      v_source_bank := '';
      v_source_account_number := '';
    elsif v_kind = 'real_ops' or (v_kind = 'lain_lain' and v_requested_disposition = 'excluded') then
      -- OPS Real and explicitly Blocked Lain-lain rows do not need a bank/account identity in the source line.
      v_source_recipient := '';
      v_source_bank := '';
      v_source_account_number := '';
$new$;

  IF position(v_old in v_definition) = 0 THEN
    RAISE EXCEPTION 'Source identity parsing branch not found; migration aborted.';
  END IF;

  IF length(v_definition) - length(replace(v_definition, v_old, '')) <> length(v_old) THEN
    RAISE EXCEPTION 'Source identity parsing branch is ambiguous; migration aborted.';
  END IF;

  v_definition := replace(v_definition, v_old, v_new);
  EXECUTE v_definition;
END;
$migration$;

NOTIFY pgrst, 'reload schema';
