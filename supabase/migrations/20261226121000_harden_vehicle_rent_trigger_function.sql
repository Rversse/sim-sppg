-- This function is invoked only by the kitchens INSERT trigger.
-- It must not be callable as an RPC by browser roles.
alter function public.ensure_shared_vehicle_rent_mapping()
  set search_path = pg_catalog, public, pg_temp;

revoke all on function public.ensure_shared_vehicle_rent_mapping()
  from public, anon, authenticated;
