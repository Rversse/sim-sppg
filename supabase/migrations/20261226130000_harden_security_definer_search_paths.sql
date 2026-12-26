-- Harden name resolution for authenticated SECURITY DEFINER RPCs.
-- Authorization checks and EXECUTE grants remain unchanged.
alter function public.delete_koperasi_ops_real_transaction(uuid)
  set search_path = pg_catalog, public, pg_temp;
alter function public.delete_koperasi_real_transaction(uuid)
  set search_path = pg_catalog, public, pg_temp;
alter function public.get_dashboard_operational_mapping_types()
  set search_path = pg_catalog, public, pg_temp;
alter function public.get_koperasi_real_history(date, uuid)
  set search_path = pg_catalog, public, pg_temp;
alter function public.get_operational_destination_roles()
  set search_path = pg_catalog, public, pg_temp;
alter function public.import_maker_transactions(text, uuid, date, text, jsonb)
  set search_path = pg_catalog, public, pg_temp;
alter function public.import_real_transactions(text, text, date, text, jsonb)
  set search_path = pg_catalog, public, pg_temp;
alter function public.revise_maker_audit_amount(uuid, bigint, text)
  set search_path = pg_catalog, public, pg_temp;
alter function public.save_koperasi_ops_real_transactions(text, date, text, jsonb)
  set search_path = pg_catalog, public, pg_temp;
alter function public.save_koperasi_real_transactions(text, date, text, jsonb)
  set search_path = pg_catalog, public, pg_temp;
alter function public.sim_sppg_kpm_latest()
  set search_path = pg_catalog, public, pg_temp;
alter function public.update_koperasi_ops_real_transaction(uuid, bigint)
  set search_path = pg_catalog, public, pg_temp;
alter function public.update_koperasi_real_transaction(uuid, bigint)
  set search_path = pg_catalog, public, pg_temp;
