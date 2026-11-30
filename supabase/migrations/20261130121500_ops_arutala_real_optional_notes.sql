-- Keep OPS / Arutala Real source notes only where they distinguish
-- Cisepat and Kertajadi purchases from the two Arutala locations.
-- Preserve the original real_import_batches.source_text as the submitted snapshot.

DO $migration$
DECLARE
  v_signature regprocedure;
  v_definition text;
  v_updated text;
BEGIN
  v_signature := to_regprocedure(
    'public.save_koperasi_ops_real_transactions(text,date,text,jsonb)'
  );

  IF v_signature IS NULL THEN
    RAISE EXCEPTION 'save_koperasi_ops_real_transactions(text,date,text,jsonb) was not found.';
  END IF;

  v_definition := pg_get_functiondef(v_signature);
  v_updated := replace(
    v_definition,
    $old$else 'OPS / Real'$old$,
    $new$else ''$new$
  );

  IF v_updated = v_definition THEN
    RAISE EXCEPTION 'Could not change the generic OPS / Real note to an empty note.';
  END IF;

  EXECUTE v_updated;
END;
$migration$;

-- Existing Koperasi OPS / Real entries for ordinary kitchens no longer need
-- a descriptive note. Keep their source batch rows non-null (the column is
-- NOT NULL), while the transaction note itself is cleared.
UPDATE public.transactions t
SET note = NULL
FROM public.koperasi_ops_real_batch_rows r
JOIN public.real_import_batches b
  ON b.id = r.batch_id
WHERE t.id = r.transaction_id
  AND b.source_type = 'koperasi_ops_real'
  AND lower(btrim(r.kitchen_name)) NOT IN ('cisepat', 'kertajadi')
  AND btrim(coalesce(r.note, '')) = 'OPS / Real'
  AND btrim(coalesce(t.note, '')) = 'OPS / Real';

UPDATE public.koperasi_ops_real_batch_rows r
SET note = ''
FROM public.real_import_batches b
WHERE b.id = r.batch_id
  AND b.source_type = 'koperasi_ops_real'
  AND lower(btrim(r.kitchen_name)) NOT IN ('cisepat', 'kertajadi')
  AND btrim(coalesce(r.note, '')) = 'OPS / Real';

NOTIFY pgrst, 'reload schema';
