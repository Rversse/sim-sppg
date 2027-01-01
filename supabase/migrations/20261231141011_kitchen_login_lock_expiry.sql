-- ROLLBACK: restore the original production definition of maker_private.register_kitchen_login_failure.
-- Run this only if the owner explicitly decides to revert the migration.
-- CREATE OR REPLACE FUNCTION maker_private.register_kitchen_login_failure(p_kitchen_id uuid)
--  RETURNS TABLE(is_locked boolean, attempts integer)
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO 'pg_catalog', 'public'
-- AS $function$
-- declare
--   v_attempts integer;
--   v_locked_at timestamptz;
-- begin
--   insert into public.maker_kitchen_login_locks(kitchen_id, failed_attempts, last_failed_at, updated_at)
--   values (p_kitchen_id, 1, now(), now())
--   on conflict (kitchen_id) do update
--     set failed_attempts = least(public.maker_kitchen_login_locks.failed_attempts + 1, 5),
--         last_failed_at = now(),
--         locked_at = case
--           when public.maker_kitchen_login_locks.locked_at is not null then public.maker_kitchen_login_locks.locked_at
--           when public.maker_kitchen_login_locks.failed_attempts + 1 >= 5 then now()
--           else null
--         end,
--         updated_at = now()
--     returning failed_attempts, locked_at into v_attempts, v_locked_at;
--   return query select (v_locked_at is not null), v_attempts;
-- end;
-- $function$;

CREATE OR REPLACE FUNCTION maker_private.register_kitchen_login_failure(p_kitchen_id uuid)
 RETURNS TABLE(is_locked boolean, attempts integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_attempts integer;
  v_locked_at timestamptz;
begin
  insert into public.maker_kitchen_login_locks(kitchen_id, failed_attempts, last_failed_at, updated_at)
  values (p_kitchen_id, 1, now(), now())
  on conflict (kitchen_id) do update
    set failed_attempts = case
          when public.maker_kitchen_login_locks.locked_at is not null
            and public.maker_kitchen_login_locks.locked_at + interval '15 minutes' <= now() then 1
          else least(public.maker_kitchen_login_locks.failed_attempts + 1, 5)
        end,
        last_failed_at = now(),
        locked_at = case
          when public.maker_kitchen_login_locks.locked_at is not null
            and public.maker_kitchen_login_locks.locked_at + interval '15 minutes' <= now() then null
          when public.maker_kitchen_login_locks.locked_at is not null then public.maker_kitchen_login_locks.locked_at
          when public.maker_kitchen_login_locks.failed_attempts + 1 >= 5 then now()
          else null
        end,
        updated_at = now()
    returning failed_attempts, locked_at into v_attempts, v_locked_at;
  return query select (v_locked_at is not null), v_attempts;
end;
$function$;
