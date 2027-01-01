-- Add indexes for foreign-key columns flagged by the Supabase performance advisor.
-- These indexes support joins and avoid full scans when referenced rows are
-- updated or deleted. No table data or foreign-key behavior is changed.
create index if not exists idx_kitchen_balance_entries_created_by
  on public.kitchen_balance_entries (created_by);
create index if not exists idx_kitchen_balance_entries_updated_by
  on public.kitchen_balance_entries (updated_by);
create index if not exists idx_kitchen_balance_entry_revisions_actor_id
  on public.kitchen_balance_entry_revisions (actor_id);
create index if not exists idx_kitchen_balance_entry_revisions_kitchen_id
  on public.kitchen_balance_entry_revisions (kitchen_id);
create index if not exists idx_maker_import_audit_revisions_actor_id
  on public.maker_import_audit_revisions (actor_id);
create index if not exists idx_maker_import_batch_rows_account_id
  on public.maker_import_batch_rows (account_id);
create index if not exists idx_maker_import_batch_rows_revised_by
  on public.maker_import_batch_rows (revised_by);
create index if not exists idx_maker_import_batches_created_by
  on public.maker_import_batches (created_by);
create index if not exists idx_maker_kpm_daily_history_kpm_id
  on public.maker_kpm_daily_history (kpm_id);
create index if not exists idx_maker_ops_real_updated_by
  on public.maker_ops_real (updated_by);
create index if not exists idx_real_import_batch_rows_kitchen_id
  on public.real_import_batch_rows (kitchen_id);
create index if not exists idx_real_import_batch_rows_supplier_id
  on public.real_import_batch_rows (supplier_id);
create index if not exists idx_real_import_batches_created_by
  on public.real_import_batches (created_by);
create index if not exists idx_transactions_maker_import_batch_id
  on public.transactions (maker_import_batch_id);
create index if not exists idx_transactions_real_import_batch_id
  on public.transactions (real_import_batch_id);
