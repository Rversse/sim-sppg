ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_role_check;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (
    role = ANY (
      ARRAY['admin', 'operator', 'koperasi', 'accountant']::text[]
    )
  );

DROP POLICY IF EXISTS "accounts select" ON public.accounts;
CREATE POLICY "accounts select"
  ON public.accounts
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role IN ('admin', 'operator')
    )
  );

DROP POLICY IF EXISTS "bank_transactions select" ON public.bank_transactions;
CREATE POLICY "bank_transactions select"
  ON public.bank_transactions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role IN ('admin', 'operator')
    )
  );

DROP POLICY IF EXISTS "income_suppliers select" ON public.income_suppliers;
CREATE POLICY "income_suppliers select"
  ON public.income_suppliers
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role IN ('admin', 'operator')
    )
  );

DROP POLICY IF EXISTS "sim_sppg_kpm_version_read" ON public.sim_sppg_kpm_version;
CREATE POLICY "sim_sppg_kpm_version_read"
  ON public.sim_sppg_kpm_version
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role IN ('admin', 'operator')
    )
  );

DROP POLICY IF EXISTS "transactions select" ON public.transactions;
CREATE POLICY "transactions select"
  ON public.transactions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND (
          p.role IN ('admin', 'operator')
          OR (
            p.role = 'koperasi'
            AND transactions.created_by = (SELECT auth.uid())
            AND transactions.real_import_batch_id IS NOT NULL
            AND EXISTS (
              SELECT 1
              FROM public.real_import_batches b
              WHERE b.id = transactions.real_import_batch_id
                AND b.created_by = (SELECT auth.uid())
                AND b.source_type IN ('koperasi', 'koperasi_ops_real')
            )
          )
        )
    )
  );

CREATE OR REPLACE FUNCTION private.sim_sppg_kpm_daily(
  p_kitchen_id uuid DEFAULT NULL::uuid,
  p_date_from date DEFAULT NULL::date,
  p_date_to date DEFAULT NULL::date
)
RETURNS TABLE (
  kitchen_id uuid,
  kitchen_name text,
  transaction_date date,
  jumlah_kpm bigint,
  updated_at timestamp with time zone
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_role text;
  v_from date;
  v_to date;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING errcode = '42501';
  END IF;

  SELECT p.role
    INTO v_role
  FROM public.profiles p
  WHERE p.id = auth.uid();

  IF v_role IS NULL OR v_role NOT IN ('admin', 'operator') THEN
    RAISE EXCEPTION 'Insufficient role to read KPM data'
      USING errcode = '42501';
  END IF;

  IF p_date_from IS NOT NULL
    AND p_date_to IS NOT NULL
    AND p_date_from > p_date_to THEN
    RAISE EXCEPTION 'Invalid date range'
      USING errcode = '22023';
  END IF;

  v_from := COALESCE(
    p_date_from,
    (SELECT min(kpm_date) FROM public.maker_kpm_daily),
    current_date
  );
  v_to := COALESCE(p_date_to, current_date);

  RETURN QUERY
  WITH days AS (
    SELECT d::date AS work_date
    FROM generate_series(
      v_from::timestamp,
      v_to::timestamp,
      interval '1 day'
    ) d
    WHERE extract(isodow FROM d) BETWEEN 1 AND 5
  ),
  active_kitchens AS (
    SELECT k.id, k.name
    FROM public.kitchens k
    WHERE k.is_active = true
      AND (p_kitchen_id IS NULL OR k.id = p_kitchen_id)
  )
  SELECT
    k.id,
    k.name::text,
    days.work_date,
    r.jumlah_kpm::bigint,
    r.updated_at
  FROM active_kitchens k
  CROSS JOIN days
  LEFT JOIN public.maker_kpm_daily r
    ON r.kitchen_id = k.id
   AND r.kpm_date = days.work_date
   AND r.is_cleared = false
  ORDER BY days.work_date DESC, k.name ASC;
END;
$function$;

REVOKE ALL
  ON FUNCTION private.sim_sppg_kpm_daily(uuid, date, date)
  FROM PUBLIC, anon;

GRANT EXECUTE
  ON FUNCTION private.sim_sppg_kpm_daily(uuid, date, date)
  TO authenticated;
