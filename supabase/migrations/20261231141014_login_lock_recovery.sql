-- Keep the kitchen lock record consistent after the 15-minute lock period.
-- A successful login is only allowed after maker-auth has verified that the lock expired.
-- Clear all failure state here so Admin Panel does not display an expired lock as active.
CREATE OR REPLACE FUNCTION maker_private.clear_kitchen_login_failures(p_kitchen_id uuid)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  update public.maker_kitchen_login_locks
  set failed_attempts = 0,
      locked_at = null,
      last_failed_at = null,
      updated_at = now()
  where kitchen_id = p_kitchen_id;
$function$;
