-- Treat School PIC and Posyandu PIC incentives as distinct Maker transaction identities.
-- They share operational_type = 'pic_incentive', but their maker_kind is different.
DO $migration$
DECLARE
  v_definition text;
  v_old_duplicate text := $old_duplicate$
          or (v_flow = 'operational_disbursement' and t.operational_type is not distinct from v_operational_type)
$old_duplicate$;
  v_new_duplicate text := $new_duplicate$
          or (
            v_flow = 'operational_disbursement'
            and t.operational_type is not distinct from v_operational_type
            and (
              v_operational_type <> 'pic_incentive'
              or not exists (
                select 1
                from public.maker_import_batch_rows previous_pic
                where previous_pic.transaction_id = t.id
                  and previous_pic.maker_kind in ('pic_school', 'pic_posyandu')
                  and previous_pic.maker_kind <> v_kind
              )
            )
          )
$new_duplicate$;
BEGIN
  SELECT pg_get_functiondef(
    'public.import_maker_transactions(text, uuid, date, text, jsonb)'::regprocedure
  ) INTO v_definition;

  IF v_definition IS NULL THEN
    RAISE EXCEPTION 'Function public.import_maker_transactions tidak ditemukan.';
  END IF;

  IF position(v_old_duplicate IN v_definition) = 0 THEN
    RAISE EXCEPTION 'Blok duplikat pencairan operasional Maker tidak ditemukan; migrasi dibatalkan.';
  END IF;

  v_definition := replace(v_definition, v_old_duplicate, v_new_duplicate);
  EXECUTE v_definition;
END
$migration$;
