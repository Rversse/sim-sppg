-- Keep the existing application RPC names while moving privileged implementations
-- out of the exposed public schema. The public functions become SECURITY INVOKER
-- wrappers; all authorization checks remain in the original SECURITY DEFINER bodies.
--
-- Also consolidate eight pairs of permissive RLS policies into one policy per
-- table/operation. Each combined predicate is the OR of the original predicates.

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Consolidate equivalent role-scoped SELECT policies.
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS "accounts accountant income read assigned kitchen" ON public.accounts;
DROP POLICY IF EXISTS "accounts select" ON public.accounts;
CREATE POLICY "accounts select"
  ON public.accounts FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role IN ('admin', 'operator')
    )
    OR (
      account_category = 'supplier'
      AND EXISTS (
        SELECT 1
        FROM public.kitchen_account_rules kar
        WHERE kar.account_id = accounts.id
          AND kar.flow_type = 'income'
          AND maker_private.can_read_income_account(kar.account_id, kar.kitchen_id)
      )
    )
  );

DROP POLICY IF EXISTS "income suppliers accountant read assigned kitchen" ON public.income_suppliers;
DROP POLICY IF EXISTS "income_suppliers select" ON public.income_suppliers;
CREATE POLICY "income_suppliers select"
  ON public.income_suppliers FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role IN ('admin', 'operator')
    )
    OR EXISTS (
      SELECT 1
      FROM public.accounts a
      JOIN public.kitchen_account_rules kar ON kar.account_id = a.id
      WHERE a.supplier_id = income_suppliers.id
        AND a.account_category = 'supplier'
        AND kar.flow_type = 'income'
        AND maker_private.can_read_income_account(kar.account_id, kar.kitchen_id)
    )
  );

DROP POLICY IF EXISTS "kitchen account rules accountant read assigned income" ON public.kitchen_account_rules;
DROP POLICY IF EXISTS "kitchen_account_rules select" ON public.kitchen_account_rules;
CREATE POLICY "kitchen_account_rules select"
  ON public.kitchen_account_rules FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role IN ('admin', 'operator')
    )
    OR (
      flow_type = 'income'
      AND maker_private.can_read_income_account(account_id, kitchen_id)
    )
  );

DROP POLICY IF EXISTS "kitchens koperasi select" ON public.kitchens;
DROP POLICY IF EXISTS "kitchens select" ON public.kitchens;
CREATE POLICY "kitchens select"
  ON public.kitchens FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role IN ('admin', 'operator')
    )
    OR (
      is_active
      AND EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'koperasi'
      )
    )
  );

DROP POLICY IF EXISTS "suppliers koperasi select" ON public.suppliers;
DROP POLICY IF EXISTS "suppliers select" ON public.suppliers;
CREATE POLICY "suppliers select"
  ON public.suppliers FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role IN ('admin', 'operator')
    )
    OR (
      lower(btrim(name)) = 'koperasi arutala'
      AND is_active
      AND EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'koperasi'
      )
    )
  );

-- ---------------------------------------------------------------------------
-- 2. Consolidate the three role-paired transactions write policies.
--    The Admin predicate remains unrestricted; Operator remains restricted
--    to the existing OPS disbursement-real transaction shape.
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS "transactions admin delete" ON public.transactions;
DROP POLICY IF EXISTS "transactions operator delete ops disbursement real" ON public.transactions;
CREATE POLICY "transactions admin operator delete"
  ON public.transactions FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role = 'admin'
    )
    OR (
      EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'operator'
      )
      AND flow_type = 'ops_disbursement_real'
      AND category = 'OPS'
      AND kitchen_id IS NOT NULL
      AND account_id IS NULL
      AND supplier_id IS NULL
      AND destination_label IS NULL
      AND operational_type IS NULL
    )
  );

DROP POLICY IF EXISTS "transactions admin insert" ON public.transactions;
DROP POLICY IF EXISTS "transactions operator insert ops disbursement real" ON public.transactions;
CREATE POLICY "transactions admin operator insert"
  ON public.transactions FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role = 'admin'
    )
    OR (
      EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'operator'
      )
      AND flow_type = 'ops_disbursement_real'
      AND category = 'OPS'
      AND kitchen_id IS NOT NULL
      AND account_id IS NULL
      AND supplier_id IS NULL
      AND destination_label IS NULL
      AND operational_type IS NULL
      AND created_by = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "transactions admin update" ON public.transactions;
DROP POLICY IF EXISTS "transactions operator update ops disbursement real" ON public.transactions;
CREATE POLICY "transactions admin operator update"
  ON public.transactions FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role = 'admin'
    )
    OR (
      EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'operator'
      )
      AND flow_type = 'ops_disbursement_real'
      AND category = 'OPS'
      AND kitchen_id IS NOT NULL
      AND account_id IS NULL
      AND supplier_id IS NULL
      AND destination_label IS NULL
      AND operational_type IS NULL
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND p.role = 'admin'
    )
    OR (
      EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
          AND p.role = 'operator'
      )
      AND flow_type = 'ops_disbursement_real'
      AND category = 'OPS'
      AND kitchen_id IS NOT NULL
      AND account_id IS NULL
      AND supplier_id IS NULL
      AND destination_label IS NULL
      AND operational_type IS NULL
    )
  );

-- ---------------------------------------------------------------------------
-- 3. Move the 13 authenticated RPC implementations into maker_private.
--    Replace each public endpoint with a SECURITY INVOKER SQL wrapper that
--    keeps the original name, argument names/types, result shape, and volatility.
-- ---------------------------------------------------------------------------

DO $migration$
DECLARE
  fn record;
  v_call_args text;
  v_wrapper_body text;
  v_volatility text;
  v_public_signature text;
  v_private_signature text;
BEGIN
  FOR fn IN
    SELECT
      p.oid,
      p.proname,
      pg_get_function_identity_arguments(p.oid) AS identity_args,
      pg_get_function_arguments(p.oid) AS full_args,
      pg_get_function_result(p.oid) AS result_type,
      p.provolatile,
      p.pronargs
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef
      AND p.proname = ANY (ARRAY[
        'delete_koperasi_ops_real_transaction',
        'delete_koperasi_real_transaction',
        'get_dashboard_operational_mapping_types',
        'get_koperasi_real_history',
        'get_operational_destination_roles',
        'import_maker_transactions',
        'import_real_transactions',
        'revise_maker_audit_amount',
        'save_koperasi_ops_real_transactions',
        'save_koperasi_real_transactions',
        'sim_sppg_kpm_latest',
        'update_koperasi_ops_real_transaction',
        'update_koperasi_real_transaction'
      ])
    ORDER BY p.proname, identity_args
  LOOP
    IF EXISTS (
      SELECT 1
      FROM pg_proc existing
      JOIN pg_namespace existing_schema ON existing_schema.oid = existing.pronamespace
      WHERE existing_schema.nspname = 'maker_private'
        AND existing.proname = fn.proname
        AND existing.proargtypes = (
          SELECT original.proargtypes FROM pg_proc original WHERE original.oid = fn.oid
        )
    ) THEN
      RAISE EXCEPTION 'Target private function already exists: %', fn.proname;
    END IF;

    SELECT string_agg('$' || arg_position::text, ', ' ORDER BY arg_position)
      INTO v_call_args
    FROM generate_series(1, fn.pronargs) AS seq(arg_position);

    v_call_args := COALESCE(v_call_args, '');

    IF fn.result_type LIKE 'TABLE(%' OR fn.result_type LIKE 'SETOF %' THEN
      v_wrapper_body := format(
        'SELECT * FROM maker_private.%I(%s)',
        fn.proname,
        v_call_args
      );
    ELSE
      v_wrapper_body := format(
        'SELECT maker_private.%I(%s)',
        fn.proname,
        v_call_args
      );
    END IF;

    v_volatility := CASE fn.provolatile
      WHEN 'i' THEN 'IMMUTABLE'
      WHEN 's' THEN 'STABLE'
      ELSE 'VOLATILE'
    END;

    -- Build fully-qualified signatures explicitly; regprocedure text can omit
    -- the schema when it happens to be present in the active search_path.
    v_public_signature := format('public.%I(%s)', fn.proname, fn.identity_args);
    v_private_signature := format('maker_private.%I(%s)', fn.proname, fn.identity_args);

    EXECUTE format('ALTER FUNCTION %s SET SCHEMA maker_private', v_public_signature);

    EXECUTE format(
      'CREATE FUNCTION public.%I(%s) RETURNS %s
       LANGUAGE sql %s SECURITY INVOKER
       SET search_path TO ''''
       AS %L',
      fn.proname,
      fn.full_args,
      fn.result_type,
      v_volatility,
      v_wrapper_body
    );

    EXECUTE format(
      'REVOKE ALL ON FUNCTION public.%I(%s) FROM PUBLIC, anon',
      fn.proname,
      fn.identity_args
    );
    EXECUTE format(
      'GRANT EXECUTE ON FUNCTION public.%I(%s) TO authenticated, service_role',
      fn.proname,
      fn.identity_args
    );

    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', v_private_signature);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', v_private_signature);
  END LOOP;
END
$migration$;

NOTIFY pgrst, 'reload schema';

COMMIT;
