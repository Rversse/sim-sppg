CREATE TABLE public.accounts (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  bank text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  supplier_id uuid,
  account_number text,
  opening_balance numeric(15,2) DEFAULT 0 NOT NULL,
  account_category text DEFAULT 'supplier'::text NOT NULL,
  is_holding_destination boolean DEFAULT false NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  created_by uuid,
  updated_by uuid
);

CREATE TABLE public.bank_transactions (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  transaction_date date NOT NULL,
  account_id uuid NOT NULL,
  recipient_name text NOT NULL,
  transfer_amount bigint NOT NULL,
  admin_fee bigint DEFAULT 0 NOT NULL,
  payment_for text NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  transfer_type text DEFAULT 'normal'::text NOT NULL,
  recipient_account_id uuid
);

CREATE TABLE public.income_suppliers (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  business_name text NOT NULL,
  owner_name text,
  product_type text,
  phone text,
  address text,
  notes text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  created_by uuid,
  updated_by uuid
);

CREATE TABLE public.kitchen_account_rules (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  kitchen_id uuid,
  account_id uuid,
  flow_type text NOT NULL
);

CREATE TABLE public.kitchen_balance_entries (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  kitchen_id uuid NOT NULL,
  entry_type text NOT NULL,
  entry_date date NOT NULL,
  amount bigint NOT NULL,
  description text NOT NULL,
  note text,
  status text DEFAULT 'posted'::text NOT NULL,
  reconciliation_expected_balance bigint,
  reconciliation_actual_balance bigint,
  reconciliation_source text,
  last_change_reason text,
  created_by uuid DEFAULT auth.uid() NOT NULL,
  updated_by uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  balance_basis text DEFAULT 'opening_balance'::text NOT NULL
);

CREATE TABLE public.kitchen_balance_entry_revisions (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  entry_id uuid NOT NULL,
  kitchen_id uuid NOT NULL,
  action text NOT NULL,
  before_data jsonb,
  after_data jsonb NOT NULL,
  change_reason text NOT NULL,
  actor_id uuid,
  actor_name text DEFAULT 'Admin'::text NOT NULL,
  occurred_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.kitchen_operational_account_rules (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  kitchen_id uuid NOT NULL,
  rule_type text NOT NULL,
  owner_name text NOT NULL,
  bank text NOT NULL,
  account_number text NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  mapping_status text DEFAULT 'active'::text NOT NULL,
  target_role text
);

CREATE TABLE public.kitchen_salary_allocations (
  kitchen_id uuid NOT NULL,
  accountant_percent numeric(5,2) DEFAULT 25.00 NOT NULL,
  nutritionist_percent numeric(5,2) DEFAULT 25.00 NOT NULL,
  aslap_percent numeric(5,2) DEFAULT 25.00 NOT NULL,
  head_percent numeric(5,2) DEFAULT 25.00 NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  allocation_rate numeric(5,2) DEFAULT 30.00 NOT NULL
);

CREATE TABLE public.kitchen_supplier_rules (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  kitchen_id uuid,
  supplier_id uuid
);

CREATE TABLE public.kitchen_vehicles (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  kitchen_id uuid NOT NULL,
  vehicle_type text NOT NULL,
  vehicle_name text,
  plate_number text NOT NULL,
  pkb_expiry date,
  stnk_expiry date,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  created_by uuid,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_by uuid
);

CREATE TABLE public.kitchens (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  beneficiary_count integer DEFAULT 0,
  created_at timestamp with time zone DEFAULT now(),
  total_pm integer DEFAULT 0,
  include_disbursement boolean DEFAULT false,
  is_active boolean DEFAULT true NOT NULL,
  address text,
  pic text,
  foundation text,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  created_by uuid,
  updated_by uuid,
  id_sppg text,
  operational_recipient_name text
);

CREATE TABLE public.koperasi_ops_real_batch_rows (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  batch_id uuid NOT NULL,
  line_number integer NOT NULL,
  kitchen_id uuid,
  kitchen_name text NOT NULL,
  amount bigint NOT NULL,
  note text DEFAULT 'OPS / Real'::text NOT NULL,
  disposition text NOT NULL,
  exclusion_reason text,
  transaction_id uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.maker_assignments (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  maker_user_id uuid NOT NULL,
  kitchen_id uuid NOT NULL,
  assigned_by uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.maker_bootstrap_state (
  singleton_id smallint DEFAULT 1 NOT NULL,
  completed_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
  admin_user_id uuid NOT NULL
);

CREATE TABLE public.maker_credentials (
  maker_user_id uuid NOT NULL,
  login_identifier text NOT NULL,
  credential_type text NOT NULL,
  credential_hash text NOT NULL,
  hash_algorithm text DEFAULT 'pbkdf2_sha256'::text NOT NULL,
  credential_version integer DEFAULT 1 NOT NULL,
  must_change_credential boolean DEFAULT false NOT NULL,
  failed_attempts integer DEFAULT 0 NOT NULL,
  locked_until timestamp with time zone,
  credential_updated_at timestamp with time zone DEFAULT now() NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.maker_drafts (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  kitchen_id uuid NOT NULL,
  created_by uuid NOT NULL,
  title text,
  status text DEFAULT 'draft'::text NOT NULL,
  payload jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  transaction_date date,
  version integer DEFAULT 1 NOT NULL,
  last_event_at timestamp with time zone,
  deleted_at timestamp with time zone,
  deleted_by uuid
);

CREATE TABLE public.maker_history (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  kitchen_id uuid NOT NULL,
  actor_user_id uuid,
  draft_id uuid,
  event_type text NOT NULL,
  summary text,
  snapshot jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  actor_name text
);

CREATE TABLE public.maker_import_audit_revisions (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  maker_import_batch_row_id uuid NOT NULL,
  original_amount bigint NOT NULL,
  previous_amount bigint NOT NULL,
  revised_amount bigint NOT NULL,
  revision_note text NOT NULL,
  actor_id uuid NOT NULL,
  actor_username text NOT NULL,
  actor_role text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.maker_import_batch_rows (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  batch_id uuid NOT NULL,
  line_number integer NOT NULL,
  raw_line text NOT NULL,
  maker_kind text NOT NULL,
  source_category text NOT NULL,
  recipient_name text,
  bank text,
  account_number text,
  amount bigint,
  details text,
  flow_type text,
  category text,
  operational_type text,
  disposition text NOT NULL,
  exclusion_reason text,
  manual_verified boolean DEFAULT false NOT NULL,
  account_id uuid,
  transaction_id uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  revised_amount bigint,
  revised_by uuid,
  revised_at timestamp with time zone,
  revision_note text
);

CREATE TABLE public.maker_import_batches (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  content_hash text NOT NULL,
  kitchen_id uuid NOT NULL,
  transaction_date date NOT NULL,
  source_text text NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  imported_count integer DEFAULT 0 NOT NULL,
  excluded_count integer DEFAULT 0 NOT NULL,
  imported_total_amount bigint DEFAULT 0 NOT NULL,
  excluded_total_amount bigint DEFAULT 0 NOT NULL
);

CREATE TABLE public.maker_kitchen_login_locks (
  kitchen_id uuid NOT NULL,
  failed_attempts integer DEFAULT 0 NOT NULL,
  locked_at timestamp with time zone,
  last_failed_at timestamp with time zone,
  unlocked_at timestamp with time zone,
  unlocked_by uuid,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.maker_kpm_daily (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  kitchen_id uuid NOT NULL,
  kpm_date date NOT NULL,
  jumlah_kpm integer NOT NULL,
  created_by uuid NOT NULL,
  updated_by uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  version integer DEFAULT 1 NOT NULL,
  initial_value integer,
  initial_source text,
  latest_source text,
  is_cleared boolean DEFAULT false NOT NULL
);

CREATE TABLE public.maker_kpm_daily_history (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  kpm_id uuid NOT NULL,
  kitchen_id uuid NOT NULL,
  kpm_date date NOT NULL,
  actor_user_id uuid NOT NULL,
  actor_name text NOT NULL,
  action text NOT NULL,
  previous_value integer,
  next_value integer,
  occurred_at timestamp with time zone DEFAULT now() NOT NULL,
  source_type text
);

CREATE TABLE public.maker_login_attempts (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  identifier_hash text NOT NULL,
  ip_fingerprint text NOT NULL,
  failed_attempts integer DEFAULT 0 NOT NULL,
  window_started_at timestamp with time zone DEFAULT now() NOT NULL,
  locked_until timestamp with time zone,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.maker_master_data_version (
  id integer NOT NULL,
  updated_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL
);

CREATE TABLE public.maker_ops_real (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  kitchen_id uuid NOT NULL,
  transaction_date date NOT NULL,
  amount bigint NOT NULL,
  updated_by uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  note text
);

CREATE TABLE public.maker_profiles (
  user_id uuid DEFAULT gen_random_uuid() NOT NULL,
  role text NOT NULL,
  display_name text NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  accountant_name text,
  accountant_name_source text DEFAULT 'sim_sppg'::text NOT NULL,
  auth_user_id uuid
);

CREATE TABLE public.maker_sessions (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  maker_user_id uuid NOT NULL,
  token_hash text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  expires_at timestamp with time zone NOT NULL,
  last_seen_at timestamp with time zone,
  revoked_at timestamp with time zone,
  revoke_reason text
);

CREATE TABLE public.maker_settings (
  setting_key text NOT NULL,
  setting_value jsonb DEFAULT '{}'::jsonb NOT NULL,
  updated_by uuid,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.ops_real_audit (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  transaction_id uuid NOT NULL,
  action text NOT NULL,
  actor_id uuid,
  actor_role text,
  actor_source text NOT NULL,
  transaction_version bigint,
  old_data jsonb,
  new_data jsonb,
  occurred_at timestamp with time zone DEFAULT now() NOT NULL,
  actor_name text
);

CREATE TABLE public.profiles (
  id uuid NOT NULL,
  role text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  username text NOT NULL
);

CREATE TABLE public.real_import_batch_rows (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  batch_id uuid NOT NULL,
  line_number integer NOT NULL,
  source_line_number integer NOT NULL,
  source_type text NOT NULL,
  raw_line text NOT NULL,
  kitchen_id uuid,
  kitchen_name text NOT NULL,
  supplier_id uuid NOT NULL,
  amount bigint NOT NULL,
  note text NOT NULL,
  disposition text NOT NULL,
  exclusion_reason text,
  transaction_id uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.real_import_batches (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  source_type text NOT NULL,
  content_hash text NOT NULL,
  transaction_date date NOT NULL,
  source_text text NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  imported_count integer DEFAULT 0 NOT NULL,
  excluded_count integer DEFAULT 0 NOT NULL,
  imported_total_amount bigint DEFAULT 0 NOT NULL,
  excluded_total_amount bigint DEFAULT 0 NOT NULL
);

CREATE TABLE public.sim_sppg_kpm_version (
  id smallint NOT NULL,
  updated_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL
);

CREATE TABLE public.suppliers (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  is_active boolean DEFAULT true NOT NULL,
  phone text,
  address text
);

CREATE TABLE public.transactions (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  transaction_date date NOT NULL,
  kitchen_id uuid,
  flow_type text NOT NULL,
  category text NOT NULL,
  account_id uuid,
  supplier_id uuid,
  amount bigint NOT NULL,
  note text,
  created_at timestamp with time zone DEFAULT now(),
  created_by uuid,
  destination_label text,
  operational_type text,
  maker_import_batch_id uuid,
  maker_import_line_number integer,
  real_import_batch_id uuid,
  real_import_line_number integer,
  source_system text DEFAULT 'sim'::text NOT NULL,
  source_record_id uuid,
  source_created_by uuid,
  source_created_role text,
  edited_by uuid,
  edited_role text,
  edited_source text,
  edited_at timestamp with time zone,
  version bigint DEFAULT 1 NOT NULL
);

ALTER TABLE public.accounts ADD CONSTRAINT accounts_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
ALTER TABLE public.accounts ADD CONSTRAINT accounts_name_bank_unique UNIQUE (name, bank);
ALTER TABLE public.accounts ADD CONSTRAINT accounts_pkey PRIMARY KEY (id);
ALTER TABLE public.accounts ADD CONSTRAINT accounts_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES income_suppliers(id) ON UPDATE CASCADE ON DELETE SET NULL;
ALTER TABLE public.accounts ADD CONSTRAINT accounts_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id);
ALTER TABLE public.bank_transactions ADD CONSTRAINT bank_transactions_account_fkey FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE RESTRICT;
ALTER TABLE public.bank_transactions ADD CONSTRAINT bank_transactions_admin_fee_check CHECK (admin_fee >= 0);
ALTER TABLE public.bank_transactions ADD CONSTRAINT bank_transactions_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE RESTRICT;
ALTER TABLE public.bank_transactions ADD CONSTRAINT bank_transactions_payment_for_check CHECK (length(TRIM(BOTH FROM payment_for)) > 0);
ALTER TABLE public.bank_transactions ADD CONSTRAINT bank_transactions_pkey PRIMARY KEY (id);
ALTER TABLE public.bank_transactions ADD CONSTRAINT bank_transactions_recipient_account_fkey FOREIGN KEY (recipient_account_id) REFERENCES accounts(id) ON UPDATE CASCADE ON DELETE SET NULL;
ALTER TABLE public.bank_transactions ADD CONSTRAINT bank_transactions_recipient_name_check CHECK (length(TRIM(BOTH FROM recipient_name)) > 0);
ALTER TABLE public.bank_transactions ADD CONSTRAINT bank_transactions_transfer_amount_check CHECK (transfer_amount > 0);
ALTER TABLE public.income_suppliers ADD CONSTRAINT income_suppliers_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
ALTER TABLE public.income_suppliers ADD CONSTRAINT income_suppliers_pkey PRIMARY KEY (id);
ALTER TABLE public.income_suppliers ADD CONSTRAINT income_suppliers_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id);
ALTER TABLE public.kitchen_account_rules ADD CONSTRAINT kitchen_account_rules_account_id_fkey FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE;
ALTER TABLE public.kitchen_account_rules ADD CONSTRAINT kitchen_account_rules_flow_type_check CHECK (flow_type = ANY (ARRAY['income'::text, 'neutral'::text]));
ALTER TABLE public.kitchen_account_rules ADD CONSTRAINT kitchen_account_rules_kitchen_id_fkey FOREIGN KEY (kitchen_id) REFERENCES kitchens(id) ON DELETE CASCADE;
ALTER TABLE public.kitchen_account_rules ADD CONSTRAINT kitchen_account_rules_pkey PRIMARY KEY (id);
ALTER TABLE public.kitchen_account_rules ADD CONSTRAINT kitchen_account_rules_unique UNIQUE (kitchen_id, account_id, flow_type);
ALTER TABLE public.kitchen_balance_entries ADD CONSTRAINT kitchen_balance_entries_amount_by_type CHECK ((entry_type = ANY (ARRAY['opening_balance'::text, 'top_up'::text])) AND amount > 0 OR entry_type = 'withdrawal'::text AND amount < 0 OR entry_type = 'reconciliation'::text);
ALTER TABLE public.kitchen_balance_entries ADD CONSTRAINT kitchen_balance_entries_balance_basis_check CHECK (balance_basis = ANY (ARRAY['opening_balance'::text, 'remaining_balance'::text]));
ALTER TABLE public.kitchen_balance_entries ADD CONSTRAINT kitchen_balance_entries_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
ALTER TABLE public.kitchen_balance_entries ADD CONSTRAINT kitchen_balance_entries_description_check CHECK (length(btrim(description)) >= 2 AND length(btrim(description)) <= 180);
ALTER TABLE public.kitchen_balance_entries ADD CONSTRAINT kitchen_balance_entries_entry_type_check CHECK (entry_type = ANY (ARRAY['opening_balance'::text, 'top_up'::text, 'withdrawal'::text, 'reconciliation'::text]));
ALTER TABLE public.kitchen_balance_entries ADD CONSTRAINT kitchen_balance_entries_kitchen_id_fkey FOREIGN KEY (kitchen_id) REFERENCES kitchens(id) ON DELETE RESTRICT;
ALTER TABLE public.kitchen_balance_entries ADD CONSTRAINT kitchen_balance_entries_pkey PRIMARY KEY (id);
ALTER TABLE public.kitchen_balance_entries ADD CONSTRAINT kitchen_balance_entries_reconciliation_fields CHECK (entry_type = 'reconciliation'::text AND reconciliation_expected_balance IS NOT NULL AND reconciliation_actual_balance IS NOT NULL AND reconciliation_source IS NOT NULL OR entry_type <> 'reconciliation'::text AND reconciliation_expected_balance IS NULL AND reconciliation_actual_balance IS NULL AND reconciliation_source IS NULL);
ALTER TABLE public.kitchen_balance_entries ADD CONSTRAINT kitchen_balance_entries_reconciliation_source_check CHECK (reconciliation_source IS NULL OR (reconciliation_source = ANY (ARRAY['admin_checked'::text, 'kitchen_reported'::text])));
ALTER TABLE public.kitchen_balance_entries ADD CONSTRAINT kitchen_balance_entries_status_check CHECK (status = ANY (ARRAY['posted'::text, 'cancelled'::text]));
ALTER TABLE public.kitchen_balance_entries ADD CONSTRAINT kitchen_balance_entries_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id);
ALTER TABLE public.kitchen_balance_entry_revisions ADD CONSTRAINT kitchen_balance_entry_revisions_action_check CHECK (action = ANY (ARRAY['created'::text, 'updated'::text, 'cancelled'::text]));
ALTER TABLE public.kitchen_balance_entry_revisions ADD CONSTRAINT kitchen_balance_entry_revisions_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES auth.users(id);
ALTER TABLE public.kitchen_balance_entry_revisions ADD CONSTRAINT kitchen_balance_entry_revisions_entry_id_fkey FOREIGN KEY (entry_id) REFERENCES kitchen_balance_entries(id) ON DELETE RESTRICT;
ALTER TABLE public.kitchen_balance_entry_revisions ADD CONSTRAINT kitchen_balance_entry_revisions_kitchen_id_fkey FOREIGN KEY (kitchen_id) REFERENCES kitchens(id) ON DELETE RESTRICT;
ALTER TABLE public.kitchen_balance_entry_revisions ADD CONSTRAINT kitchen_balance_entry_revisions_pkey PRIMARY KEY (id);
ALTER TABLE public.kitchen_operational_account_rules ADD CONSTRAINT kitchen_operational_account_rules_account_number_check CHECK (length(btrim(account_number)) > 0);
ALTER TABLE public.kitchen_operational_account_rules ADD CONSTRAINT kitchen_operational_account_rules_bank_check CHECK (length(btrim(bank)) > 0);
ALTER TABLE public.kitchen_operational_account_rules ADD CONSTRAINT kitchen_operational_account_rules_kitchen_id_fkey FOREIGN KEY (kitchen_id) REFERENCES kitchens(id) ON DELETE CASCADE;
ALTER TABLE public.kitchen_operational_account_rules ADD CONSTRAINT kitchen_operational_account_rules_mapping_status_check CHECK (mapping_status = ANY (ARRAY['active'::text, 'excluded'::text]));
ALTER TABLE public.kitchen_operational_account_rules ADD CONSTRAINT kitchen_operational_account_rules_owner_name_check CHECK (length(btrim(owner_name)) > 0);
ALTER TABLE public.kitchen_operational_account_rules ADD CONSTRAINT kitchen_operational_account_rules_pkey PRIMARY KEY (id);
ALTER TABLE public.kitchen_operational_account_rules ADD CONSTRAINT kitchen_operational_account_rules_rule_type_check CHECK (rule_type = ANY (ARRAY['ops_harian'::text, 'gaji_relawan'::text, 'gaji_akuntan'::text, 'gaji_ahli_gizi'::text, 'pic_incentive_school'::text, 'pic_incentive_posyandu'::text, 'sppg_rent'::text, 'vehicle_rent'::text]));
ALTER TABLE public.kitchen_operational_account_rules ADD CONSTRAINT kitchen_operational_account_rules_target_role_check CHECK (target_role IS NULL OR (target_role = ANY (ARRAY['aslap'::text, 'akuntan'::text, 'pic_yayasan'::text, 'berkah_mandiri_putra'::text, 'supplier'::text, 'other'::text])));
ALTER TABLE public.kitchen_operational_account_rules ADD CONSTRAINT kitchen_operational_account_rules_unique UNIQUE (kitchen_id, rule_type, bank, account_number);
ALTER TABLE public.kitchen_salary_allocations ADD CONSTRAINT kitchen_salary_allocations_allocation_rate_check CHECK (allocation_rate >= 0::numeric AND allocation_rate <= 100::numeric);
ALTER TABLE public.kitchen_salary_allocations ADD CONSTRAINT kitchen_salary_allocations_kitchen_id_fkey FOREIGN KEY (kitchen_id) REFERENCES kitchens(id) ON DELETE CASCADE;
ALTER TABLE public.kitchen_salary_allocations ADD CONSTRAINT kitchen_salary_allocations_percent_range_check CHECK (accountant_percent >= 0::numeric AND accountant_percent <= 100::numeric AND nutritionist_percent >= 0::numeric AND nutritionist_percent <= 100::numeric AND aslap_percent >= 0::numeric AND aslap_percent <= 100::numeric AND head_percent >= 0::numeric AND head_percent <= 100::numeric);
ALTER TABLE public.kitchen_salary_allocations ADD CONSTRAINT kitchen_salary_allocations_percent_total_check CHECK ((accountant_percent + nutritionist_percent + aslap_percent + head_percent) = 100::numeric);
ALTER TABLE public.kitchen_salary_allocations ADD CONSTRAINT kitchen_salary_allocations_pkey PRIMARY KEY (kitchen_id);
ALTER TABLE public.kitchen_supplier_rules ADD CONSTRAINT kitchen_supplier_rules_kitchen_id_fkey FOREIGN KEY (kitchen_id) REFERENCES kitchens(id) ON DELETE CASCADE;
ALTER TABLE public.kitchen_supplier_rules ADD CONSTRAINT kitchen_supplier_rules_pkey PRIMARY KEY (id);
ALTER TABLE public.kitchen_supplier_rules ADD CONSTRAINT kitchen_supplier_rules_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE CASCADE;
ALTER TABLE public.kitchen_vehicles ADD CONSTRAINT kitchen_vehicles_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
ALTER TABLE public.kitchen_vehicles ADD CONSTRAINT kitchen_vehicles_kitchen_id_fkey FOREIGN KEY (kitchen_id) REFERENCES kitchens(id);
ALTER TABLE public.kitchen_vehicles ADD CONSTRAINT kitchen_vehicles_pkey PRIMARY KEY (id);
ALTER TABLE public.kitchen_vehicles ADD CONSTRAINT kitchen_vehicles_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id);
ALTER TABLE public.kitchens ADD CONSTRAINT kitchens_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
ALTER TABLE public.kitchens ADD CONSTRAINT kitchens_id_sppg_format_check CHECK (id_sppg IS NULL OR id_sppg ~ '^[A-Z0-9]+$'::text);
ALTER TABLE public.kitchens ADD CONSTRAINT kitchens_name_key UNIQUE (name);
ALTER TABLE public.kitchens ADD CONSTRAINT kitchens_pkey PRIMARY KEY (id);
ALTER TABLE public.kitchens ADD CONSTRAINT kitchens_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id);
ALTER TABLE public.koperasi_ops_real_batch_rows ADD CONSTRAINT koperasi_ops_real_batch_rows_amount_check CHECK (amount > 0);
ALTER TABLE public.koperasi_ops_real_batch_rows ADD CONSTRAINT koperasi_ops_real_batch_rows_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES real_import_batches(id) ON DELETE CASCADE;
ALTER TABLE public.koperasi_ops_real_batch_rows ADD CONSTRAINT koperasi_ops_real_batch_rows_batch_line_key UNIQUE (batch_id, line_number);
ALTER TABLE public.koperasi_ops_real_batch_rows ADD CONSTRAINT koperasi_ops_real_batch_rows_disposition_check CHECK (disposition = ANY (ARRAY['imported'::text, 'excluded'::text]));
ALTER TABLE public.koperasi_ops_real_batch_rows ADD CONSTRAINT koperasi_ops_real_batch_rows_kitchen_id_fkey FOREIGN KEY (kitchen_id) REFERENCES kitchens(id) ON DELETE SET NULL;
ALTER TABLE public.koperasi_ops_real_batch_rows ADD CONSTRAINT koperasi_ops_real_batch_rows_line_number_check CHECK (line_number > 0);
ALTER TABLE public.koperasi_ops_real_batch_rows ADD CONSTRAINT koperasi_ops_real_batch_rows_pkey PRIMARY KEY (id);
ALTER TABLE public.koperasi_ops_real_batch_rows ADD CONSTRAINT koperasi_ops_real_batch_rows_transaction_id_fkey FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE SET NULL;
ALTER TABLE public.maker_assignments ADD CONSTRAINT maker_assignments_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES maker_profiles(user_id) ON DELETE SET NULL;
ALTER TABLE public.maker_assignments ADD CONSTRAINT maker_assignments_kitchen_id_fkey FOREIGN KEY (kitchen_id) REFERENCES kitchens(id) ON DELETE RESTRICT;
ALTER TABLE public.maker_assignments ADD CONSTRAINT maker_assignments_maker_user_id_fkey FOREIGN KEY (maker_user_id) REFERENCES maker_profiles(user_id) ON DELETE CASCADE;
ALTER TABLE public.maker_assignments ADD CONSTRAINT maker_assignments_maker_user_id_kitchen_id_key UNIQUE (maker_user_id, kitchen_id);
ALTER TABLE public.maker_assignments ADD CONSTRAINT maker_assignments_pkey PRIMARY KEY (id);
ALTER TABLE public.maker_bootstrap_state ADD CONSTRAINT maker_bootstrap_state_pkey PRIMARY KEY (singleton_id);
ALTER TABLE public.maker_bootstrap_state ADD CONSTRAINT maker_bootstrap_state_singleton_id_check CHECK (singleton_id = 1);
ALTER TABLE public.maker_credentials ADD CONSTRAINT maker_credentials_credential_type_check CHECK (credential_type = ANY (ARRAY['admin_pin'::text, 'admin_password'::text, 'accountant_password'::text]));
ALTER TABLE public.maker_credentials ADD CONSTRAINT maker_credentials_credential_version_check CHECK (credential_version > 0);
ALTER TABLE public.maker_credentials ADD CONSTRAINT maker_credentials_failed_attempts_check CHECK (failed_attempts >= 0);
ALTER TABLE public.maker_credentials ADD CONSTRAINT maker_credentials_login_identifier_key UNIQUE (login_identifier);
ALTER TABLE public.maker_credentials ADD CONSTRAINT maker_credentials_maker_user_id_fkey FOREIGN KEY (maker_user_id) REFERENCES maker_profiles(user_id) ON DELETE CASCADE;
ALTER TABLE public.maker_credentials ADD CONSTRAINT maker_credentials_pkey PRIMARY KEY (maker_user_id);
ALTER TABLE public.maker_credentials ADD CONSTRAINT maker_credentials_role_type_check CHECK (credential_type = ANY (ARRAY['admin_pin'::text, 'admin_password'::text, 'accountant_password'::text]));
ALTER TABLE public.maker_drafts ADD CONSTRAINT maker_drafts_created_by_fkey FOREIGN KEY (created_by) REFERENCES maker_profiles(user_id) ON DELETE RESTRICT;
ALTER TABLE public.maker_drafts ADD CONSTRAINT maker_drafts_deleted_by_fkey FOREIGN KEY (deleted_by) REFERENCES maker_profiles(user_id) ON DELETE SET NULL;
ALTER TABLE public.maker_drafts ADD CONSTRAINT maker_drafts_kitchen_id_fkey FOREIGN KEY (kitchen_id) REFERENCES kitchens(id) ON DELETE RESTRICT;
ALTER TABLE public.maker_drafts ADD CONSTRAINT maker_drafts_pkey PRIMARY KEY (id);
ALTER TABLE public.maker_drafts ADD CONSTRAINT maker_drafts_status_check CHECK (status = ANY (ARRAY['draft'::text, 'ready'::text, 'archived'::text]));
ALTER TABLE public.maker_history ADD CONSTRAINT maker_history_actor_user_id_fkey FOREIGN KEY (actor_user_id) REFERENCES maker_profiles(user_id) ON DELETE SET NULL;
ALTER TABLE public.maker_history ADD CONSTRAINT maker_history_draft_id_fkey FOREIGN KEY (draft_id) REFERENCES maker_drafts(id) ON DELETE SET NULL;
ALTER TABLE public.maker_history ADD CONSTRAINT maker_history_kitchen_id_fkey FOREIGN KEY (kitchen_id) REFERENCES kitchens(id) ON DELETE RESTRICT;
ALTER TABLE public.maker_history ADD CONSTRAINT maker_history_pkey PRIMARY KEY (id);
ALTER TABLE public.maker_import_audit_revisions ADD CONSTRAINT maker_import_audit_revisions_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES auth.users(id);
ALTER TABLE public.maker_import_audit_revisions ADD CONSTRAINT maker_import_audit_revisions_actor_role_check CHECK (actor_role = 'admin'::text);
ALTER TABLE public.maker_import_audit_revisions ADD CONSTRAINT maker_import_audit_revisions_maker_import_batch_row_id_fkey FOREIGN KEY (maker_import_batch_row_id) REFERENCES maker_import_batch_rows(id) ON DELETE CASCADE;
ALTER TABLE public.maker_import_audit_revisions ADD CONSTRAINT maker_import_audit_revisions_original_amount_check CHECK (original_amount > 0);
ALTER TABLE public.maker_import_audit_revisions ADD CONSTRAINT maker_import_audit_revisions_pkey PRIMARY KEY (id);
ALTER TABLE public.maker_import_audit_revisions ADD CONSTRAINT maker_import_audit_revisions_previous_amount_check CHECK (previous_amount > 0);
ALTER TABLE public.maker_import_audit_revisions ADD CONSTRAINT maker_import_audit_revisions_revised_amount_check CHECK (revised_amount > 0);
ALTER TABLE public.maker_import_audit_revisions ADD CONSTRAINT maker_import_audit_revisions_revision_note_check CHECK (length(btrim(revision_note)) >= 3 AND length(btrim(revision_note)) <= 500);
ALTER TABLE public.maker_import_batch_rows ADD CONSTRAINT maker_import_batch_rows_account_id_fkey FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE SET NULL;
ALTER TABLE public.maker_import_batch_rows ADD CONSTRAINT maker_import_batch_rows_amount_check CHECK (amount IS NULL OR amount > 0);
ALTER TABLE public.maker_import_batch_rows ADD CONSTRAINT maker_import_batch_rows_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES maker_import_batches(id) ON DELETE CASCADE;
ALTER TABLE public.maker_import_batch_rows ADD CONSTRAINT maker_import_batch_rows_batch_line_unique UNIQUE (batch_id, line_number);
ALTER TABLE public.maker_import_batch_rows ADD CONSTRAINT maker_import_batch_rows_disposition_check CHECK (disposition = ANY (ARRAY['imported'::text, 'excluded'::text]));
ALTER TABLE public.maker_import_batch_rows ADD CONSTRAINT maker_import_batch_rows_line_number_check CHECK (line_number > 0);
ALTER TABLE public.maker_import_batch_rows ADD CONSTRAINT maker_import_batch_rows_pkey PRIMARY KEY (id);
ALTER TABLE public.maker_import_batch_rows ADD CONSTRAINT maker_import_batch_rows_revised_amount_check CHECK (revised_amount IS NULL OR revised_amount > 0);
ALTER TABLE public.maker_import_batch_rows ADD CONSTRAINT maker_import_batch_rows_revised_by_fkey FOREIGN KEY (revised_by) REFERENCES auth.users(id);
ALTER TABLE public.maker_import_batch_rows ADD CONSTRAINT maker_import_batch_rows_transaction_id_fkey FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE SET NULL;
ALTER TABLE public.maker_import_batches ADD CONSTRAINT maker_import_batches_content_hash_check CHECK (content_hash ~ '^[0-9a-f]{64}$'::text);
ALTER TABLE public.maker_import_batches ADD CONSTRAINT maker_import_batches_content_hash_key UNIQUE (content_hash);
ALTER TABLE public.maker_import_batches ADD CONSTRAINT maker_import_batches_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
ALTER TABLE public.maker_import_batches ADD CONSTRAINT maker_import_batches_excluded_count_check CHECK (excluded_count >= 0);
ALTER TABLE public.maker_import_batches ADD CONSTRAINT maker_import_batches_excluded_total_amount_check CHECK (excluded_total_amount >= 0);
ALTER TABLE public.maker_import_batches ADD CONSTRAINT maker_import_batches_imported_count_check CHECK (imported_count >= 0);
ALTER TABLE public.maker_import_batches ADD CONSTRAINT maker_import_batches_imported_total_amount_check CHECK (imported_total_amount >= 0);
ALTER TABLE public.maker_import_batches ADD CONSTRAINT maker_import_batches_kitchen_id_fkey FOREIGN KEY (kitchen_id) REFERENCES kitchens(id);
ALTER TABLE public.maker_import_batches ADD CONSTRAINT maker_import_batches_pkey PRIMARY KEY (id);
ALTER TABLE public.maker_import_batches ADD CONSTRAINT maker_import_batches_source_text_check CHECK (length(source_text) <= 250000);
ALTER TABLE public.maker_kitchen_login_locks ADD CONSTRAINT maker_kitchen_login_locks_failed_attempts_check CHECK (failed_attempts >= 0 AND failed_attempts <= 5);
ALTER TABLE public.maker_kitchen_login_locks ADD CONSTRAINT maker_kitchen_login_locks_kitchen_id_fkey FOREIGN KEY (kitchen_id) REFERENCES kitchens(id) ON DELETE CASCADE;
ALTER TABLE public.maker_kitchen_login_locks ADD CONSTRAINT maker_kitchen_login_locks_pkey PRIMARY KEY (kitchen_id);
ALTER TABLE public.maker_kitchen_login_locks ADD CONSTRAINT maker_kitchen_login_locks_unlocked_by_fkey FOREIGN KEY (unlocked_by) REFERENCES maker_profiles(user_id);
ALTER TABLE public.maker_kpm_daily ADD CONSTRAINT maker_kpm_daily_initial_source_check CHECK (initial_source IS NULL OR (initial_source = ANY (ARRAY['PENCAIRAN'::text, 'RIWAYAT'::text, 'LEGACY_DRAFT_UNVERIFIED'::text])));
ALTER TABLE public.maker_kpm_daily ADD CONSTRAINT maker_kpm_daily_initial_value_check CHECK (initial_value IS NULL OR initial_value >= 0 AND initial_value <= 999999999);
ALTER TABLE public.maker_kpm_daily ADD CONSTRAINT maker_kpm_daily_jumlah_kpm_check CHECK (jumlah_kpm >= 0 AND jumlah_kpm <= 999999999);
ALTER TABLE public.maker_kpm_daily ADD CONSTRAINT maker_kpm_daily_kitchen_id_fkey FOREIGN KEY (kitchen_id) REFERENCES kitchens(id) ON DELETE RESTRICT;
ALTER TABLE public.maker_kpm_daily ADD CONSTRAINT maker_kpm_daily_kitchen_id_kpm_date_key UNIQUE (kitchen_id, kpm_date);
ALTER TABLE public.maker_kpm_daily ADD CONSTRAINT maker_kpm_daily_kpm_date_check CHECK (EXTRACT(isodow FROM kpm_date) >= 1::numeric AND EXTRACT(isodow FROM kpm_date) <= 5::numeric);
ALTER TABLE public.maker_kpm_daily ADD CONSTRAINT maker_kpm_daily_latest_source_check CHECK (latest_source IS NULL OR (latest_source = ANY (ARRAY['PENCAIRAN'::text, 'RIWAYAT'::text, 'LEGACY_DRAFT_UNVERIFIED'::text])));
ALTER TABLE public.maker_kpm_daily ADD CONSTRAINT maker_kpm_daily_pkey PRIMARY KEY (id);
ALTER TABLE public.maker_kpm_daily_history ADD CONSTRAINT maker_kpm_daily_history_action_check CHECK (action = ANY (ARRAY['INPUT'::text, 'REVISI'::text, 'DATA_AWAL'::text, 'CLEAR'::text]));
ALTER TABLE public.maker_kpm_daily_history ADD CONSTRAINT maker_kpm_daily_history_kitchen_id_fkey FOREIGN KEY (kitchen_id) REFERENCES kitchens(id) ON DELETE RESTRICT;
ALTER TABLE public.maker_kpm_daily_history ADD CONSTRAINT maker_kpm_daily_history_kpm_id_fkey FOREIGN KEY (kpm_id) REFERENCES maker_kpm_daily(id) ON DELETE RESTRICT;
ALTER TABLE public.maker_kpm_daily_history ADD CONSTRAINT maker_kpm_daily_history_next_value_check CHECK (next_value >= 0 AND next_value <= 999999999);
ALTER TABLE public.maker_kpm_daily_history ADD CONSTRAINT maker_kpm_daily_history_pkey PRIMARY KEY (id);
ALTER TABLE public.maker_kpm_daily_history ADD CONSTRAINT maker_kpm_daily_history_source_type_check CHECK (source_type IS NULL OR (source_type = ANY (ARRAY['PENCAIRAN'::text, 'RIWAYAT'::text, 'LEGACY_DRAFT_UNVERIFIED'::text])));
ALTER TABLE public.maker_login_attempts ADD CONSTRAINT maker_login_attempts_failed_attempts_check CHECK (failed_attempts >= 0);
ALTER TABLE public.maker_login_attempts ADD CONSTRAINT maker_login_attempts_fingerprint_key UNIQUE (identifier_hash, ip_fingerprint);
ALTER TABLE public.maker_login_attempts ADD CONSTRAINT maker_login_attempts_pkey PRIMARY KEY (id);
ALTER TABLE public.maker_master_data_version ADD CONSTRAINT maker_master_data_version_id_check CHECK (id = 1);
ALTER TABLE public.maker_master_data_version ADD CONSTRAINT maker_master_data_version_pkey PRIMARY KEY (id);
ALTER TABLE public.maker_ops_real ADD CONSTRAINT maker_ops_real_amount_check CHECK (amount > 0);
ALTER TABLE public.maker_ops_real ADD CONSTRAINT maker_ops_real_kitchen_id_fkey FOREIGN KEY (kitchen_id) REFERENCES kitchens(id) ON DELETE CASCADE;
ALTER TABLE public.maker_ops_real ADD CONSTRAINT maker_ops_real_kitchen_id_transaction_date_key UNIQUE (kitchen_id, transaction_date);
ALTER TABLE public.maker_ops_real ADD CONSTRAINT maker_ops_real_note_required CHECK (note IS NOT NULL AND length(btrim(note)) > 0) NOT VALID;
ALTER TABLE public.maker_ops_real ADD CONSTRAINT maker_ops_real_pkey PRIMARY KEY (id);
ALTER TABLE public.maker_ops_real ADD CONSTRAINT maker_ops_real_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES maker_profiles(user_id);
ALTER TABLE public.maker_profiles ADD CONSTRAINT maker_profiles_accountant_name_source_check CHECK (accountant_name_source = ANY (ARRAY['sim_sppg'::text, 'manual'::text]));
ALTER TABLE public.maker_profiles ADD CONSTRAINT maker_profiles_auth_user_id_fkey FOREIGN KEY (auth_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.maker_profiles ADD CONSTRAINT maker_profiles_pkey PRIMARY KEY (user_id);
ALTER TABLE public.maker_profiles ADD CONSTRAINT maker_profiles_role_check CHECK (role = ANY (ARRAY['admin'::text, 'accountant'::text]));
ALTER TABLE public.maker_sessions ADD CONSTRAINT maker_sessions_expiry_check CHECK (expires_at > created_at);
ALTER TABLE public.maker_sessions ADD CONSTRAINT maker_sessions_maker_user_id_fkey FOREIGN KEY (maker_user_id) REFERENCES maker_profiles(user_id) ON DELETE CASCADE;
ALTER TABLE public.maker_sessions ADD CONSTRAINT maker_sessions_pkey PRIMARY KEY (id);
ALTER TABLE public.maker_sessions ADD CONSTRAINT maker_sessions_token_hash_key UNIQUE (token_hash);
ALTER TABLE public.maker_settings ADD CONSTRAINT maker_settings_pkey PRIMARY KEY (setting_key);
ALTER TABLE public.maker_settings ADD CONSTRAINT maker_settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES maker_profiles(user_id) ON DELETE SET NULL;
ALTER TABLE public.ops_real_audit ADD CONSTRAINT ops_real_audit_action_check CHECK (action = ANY (ARRAY['INSERT'::text, 'UPDATE'::text, 'DELETE'::text]));
ALTER TABLE public.ops_real_audit ADD CONSTRAINT ops_real_audit_actor_source_check CHECK (actor_source = ANY (ARRAY['sim'::text, 'maker'::text, 'system'::text]));
ALTER TABLE public.ops_real_audit ADD CONSTRAINT ops_real_audit_pkey PRIMARY KEY (id);
ALTER TABLE public.profiles ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check CHECK (role = ANY (ARRAY['admin'::text, 'operator'::text, 'viewer'::text, 'guest'::text, 'koperasi'::text, 'accountant'::text]));
ALTER TABLE public.profiles ADD CONSTRAINT profiles_username_unique UNIQUE (username);
ALTER TABLE public.real_import_batch_rows ADD CONSTRAINT real_import_batch_rows_amount_check CHECK (amount > 0);
ALTER TABLE public.real_import_batch_rows ADD CONSTRAINT real_import_batch_rows_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES real_import_batches(id) ON DELETE CASCADE;
ALTER TABLE public.real_import_batch_rows ADD CONSTRAINT real_import_batch_rows_batch_id_line_number_key UNIQUE (batch_id, line_number);
ALTER TABLE public.real_import_batch_rows ADD CONSTRAINT real_import_batch_rows_disposition_check CHECK (disposition = ANY (ARRAY['imported'::text, 'excluded'::text]));
ALTER TABLE public.real_import_batch_rows ADD CONSTRAINT real_import_batch_rows_kitchen_id_fkey FOREIGN KEY (kitchen_id) REFERENCES kitchens(id) ON DELETE SET NULL;
ALTER TABLE public.real_import_batch_rows ADD CONSTRAINT real_import_batch_rows_line_number_check CHECK (line_number > 0);
ALTER TABLE public.real_import_batch_rows ADD CONSTRAINT real_import_batch_rows_pkey PRIMARY KEY (id);
ALTER TABLE public.real_import_batch_rows ADD CONSTRAINT real_import_batch_rows_source_line_number_check CHECK (source_line_number > 0);
ALTER TABLE public.real_import_batch_rows ADD CONSTRAINT real_import_batch_rows_source_type_check CHECK (source_type = ANY (ARRAY['cianjur'::text, 'cidaun'::text, 'umum'::text]));
ALTER TABLE public.real_import_batch_rows ADD CONSTRAINT real_import_batch_rows_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE RESTRICT;
ALTER TABLE public.real_import_batch_rows ADD CONSTRAINT real_import_batch_rows_transaction_id_fkey FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE SET NULL;
ALTER TABLE public.real_import_batches ADD CONSTRAINT real_import_batches_content_hash_check CHECK (content_hash ~ '^[a-f0-9]{64}$'::text);
ALTER TABLE public.real_import_batches ADD CONSTRAINT real_import_batches_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id);
ALTER TABLE public.real_import_batches ADD CONSTRAINT real_import_batches_excluded_count_check CHECK (excluded_count >= 0);
ALTER TABLE public.real_import_batches ADD CONSTRAINT real_import_batches_excluded_total_amount_check CHECK (excluded_total_amount >= 0);
ALTER TABLE public.real_import_batches ADD CONSTRAINT real_import_batches_imported_count_check CHECK (imported_count >= 0);
ALTER TABLE public.real_import_batches ADD CONSTRAINT real_import_batches_imported_total_amount_check CHECK (imported_total_amount >= 0);
ALTER TABLE public.real_import_batches ADD CONSTRAINT real_import_batches_pkey PRIMARY KEY (id);
ALTER TABLE public.real_import_batches ADD CONSTRAINT real_import_batches_source_type_check CHECK (source_type = ANY (ARRAY['cianjur'::text, 'cidaun'::text, 'koperasi'::text, 'koperasi_ops_real'::text]));
ALTER TABLE public.real_import_batches ADD CONSTRAINT real_import_batches_source_type_content_hash_key UNIQUE (source_type, content_hash);
ALTER TABLE public.sim_sppg_kpm_version ADD CONSTRAINT sim_sppg_kpm_version_id_check CHECK (id = 1);
ALTER TABLE public.sim_sppg_kpm_version ADD CONSTRAINT sim_sppg_kpm_version_pkey PRIMARY KEY (id);
ALTER TABLE public.suppliers ADD CONSTRAINT suppliers_name_key UNIQUE (name);
ALTER TABLE public.suppliers ADD CONSTRAINT suppliers_pkey PRIMARY KEY (id);
ALTER TABLE public.transactions ADD CONSTRAINT transactions_account_id_fkey FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE SET NULL;
ALTER TABLE public.transactions ADD CONSTRAINT transactions_amount_check CHECK (amount > 0);
ALTER TABLE public.transactions ADD CONSTRAINT transactions_category_check CHECK (category = ANY (ARRAY['RAB'::text, 'Supplier'::text, 'KPWS'::text, 'OPS'::text, 'GAS'::text, 'SEWA_SPPG'::text, 'OPERATIONAL'::text, 'LAIN_LAIN'::text]));
ALTER TABLE public.transactions ADD CONSTRAINT transactions_edited_source_check CHECK (edited_source IS NULL OR (edited_source = ANY (ARRAY['sim'::text, 'maker'::text])));
ALTER TABLE public.transactions ADD CONSTRAINT transactions_flow_type_check CHECK (flow_type = ANY (ARRAY['income'::text, 'expense'::text, 'neutral'::text, 'ops_disbursement'::text, 'ops_disbursement_real'::text, 'operational_disbursement'::text]));
ALTER TABLE public.transactions ADD CONSTRAINT transactions_kitchen_id_fkey FOREIGN KEY (kitchen_id) REFERENCES kitchens(id) ON DELETE CASCADE;
ALTER TABLE public.transactions ADD CONSTRAINT transactions_maker_import_batch_id_fkey FOREIGN KEY (maker_import_batch_id) REFERENCES maker_import_batches(id);
ALTER TABLE public.transactions ADD CONSTRAINT transactions_operational_flow_consistency_check CHECK (flow_type = 'operational_disbursement'::text AND category = 'OPERATIONAL'::text AND operational_type IS NOT NULL AND account_id IS NULL AND supplier_id IS NULL AND NULLIF(TRIM(BOTH FROM COALESCE(destination_label, ''::text)), ''::text) IS NULL AND (note IS NULL OR operational_type = 'vehicle_rent'::text OR operational_type = 'relawan_salary'::text AND note ~~ 'GAJI SECURITY %'::text) OR flow_type <> 'operational_disbursement'::text AND operational_type IS NULL);
ALTER TABLE public.transactions ADD CONSTRAINT transactions_operational_type_check CHECK (operational_type IS NULL OR (operational_type = ANY (ARRAY['relawan_salary'::text, 'pic_incentive'::text, 'vehicle_rent'::text, 'sppg_rent'::text])));
ALTER TABLE public.transactions ADD CONSTRAINT transactions_pkey PRIMARY KEY (id);
ALTER TABLE public.transactions ADD CONSTRAINT transactions_real_import_batch_id_fkey FOREIGN KEY (real_import_batch_id) REFERENCES real_import_batches(id);
ALTER TABLE public.transactions ADD CONSTRAINT transactions_source_system_check CHECK (source_system = ANY (ARRAY['sim'::text, 'maker'::text]));
ALTER TABLE public.transactions ADD CONSTRAINT transactions_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL;
CREATE INDEX idx_accounts_created_by ON public.accounts USING btree (created_by);
CREATE INDEX idx_accounts_supplier_id ON public.accounts USING btree (supplier_id);
CREATE INDEX idx_accounts_updated_by ON public.accounts USING btree (updated_by);
CREATE INDEX idx_bank_transactions_account_date ON public.bank_transactions USING btree (account_id, transaction_date);
CREATE INDEX idx_bank_transactions_account_id ON public.bank_transactions USING btree (account_id);
CREATE INDEX idx_bank_transactions_created_by ON public.bank_transactions USING btree (created_by);
CREATE INDEX idx_bank_transactions_recipient_account ON public.bank_transactions USING btree (recipient_account_id);
CREATE INDEX idx_bank_transactions_transaction_date ON public.bank_transactions USING btree (transaction_date);
CREATE INDEX idx_income_suppliers_created_by ON public.income_suppliers USING btree (created_by);
CREATE INDEX idx_income_suppliers_updated_by ON public.income_suppliers USING btree (updated_by);
CREATE INDEX idx_kitchen_balance_entries_created_by ON public.kitchen_balance_entries USING btree (created_by);
CREATE INDEX idx_kitchen_balance_entries_updated_by ON public.kitchen_balance_entries USING btree (updated_by);
CREATE INDEX idx_kitchen_balance_entry_revisions_actor_id ON public.kitchen_balance_entry_revisions USING btree (actor_id);
CREATE INDEX idx_kitchen_balance_entry_revisions_kitchen_id ON public.kitchen_balance_entry_revisions USING btree (kitchen_id);
CREATE INDEX idx_kitchen_supplier_rules_kitchen_id ON public.kitchen_supplier_rules USING btree (kitchen_id);
CREATE INDEX idx_kitchen_supplier_rules_supplier_id ON public.kitchen_supplier_rules USING btree (supplier_id);
CREATE INDEX idx_kitchen_vehicles_created_by ON public.kitchen_vehicles USING btree (created_by);
CREATE INDEX idx_kitchen_vehicles_updated_by ON public.kitchen_vehicles USING btree (updated_by);
CREATE INDEX idx_kitchens_created_by ON public.kitchens USING btree (created_by);
CREATE INDEX idx_kitchens_updated_by ON public.kitchens USING btree (updated_by);
CREATE INDEX idx_maker_import_audit_revisions_actor_id ON public.maker_import_audit_revisions USING btree (actor_id);
CREATE INDEX idx_maker_import_batch_rows_account_id ON public.maker_import_batch_rows USING btree (account_id);
CREATE INDEX idx_maker_import_batch_rows_revised_by ON public.maker_import_batch_rows USING btree (revised_by);
CREATE INDEX idx_maker_import_batches_created_by ON public.maker_import_batches USING btree (created_by);
CREATE INDEX idx_maker_kpm_daily_history_kpm_id ON public.maker_kpm_daily_history USING btree (kpm_id);
CREATE INDEX idx_maker_ops_real_updated_by ON public.maker_ops_real USING btree (updated_by);
CREATE INDEX idx_real_import_batch_rows_kitchen_id ON public.real_import_batch_rows USING btree (kitchen_id);
CREATE INDEX idx_real_import_batch_rows_supplier_id ON public.real_import_batch_rows USING btree (supplier_id);
CREATE INDEX idx_real_import_batches_created_by ON public.real_import_batches USING btree (created_by);
CREATE INDEX idx_transactions_account_id ON public.transactions USING btree (account_id);
CREATE INDEX idx_transactions_created ON public.transactions USING btree (created_at);
CREATE INDEX idx_transactions_date ON public.transactions USING btree (transaction_date);
CREATE INDEX idx_transactions_flow ON public.transactions USING btree (flow_type);
CREATE INDEX idx_transactions_kitchen ON public.transactions USING btree (kitchen_id);
CREATE INDEX idx_transactions_maker_import_batch_id ON public.transactions USING btree (maker_import_batch_id);
CREATE INDEX idx_transactions_real_import_batch_id ON public.transactions USING btree (real_import_batch_id);
CREATE INDEX idx_transactions_supplier_id ON public.transactions USING btree (supplier_id);
CREATE INDEX kitchen_balance_entries_kitchen_date_idx ON public.kitchen_balance_entries USING btree (kitchen_id, entry_date, created_at);
CREATE INDEX kitchen_balance_entry_revisions_entry_idx ON public.kitchen_balance_entry_revisions USING btree (entry_id, occurred_at DESC);
CREATE INDEX kitchen_operational_account_rules_lookup_idx ON public.kitchen_operational_account_rules USING btree (kitchen_id, rule_type, is_active);
CREATE INDEX kitchen_operational_account_rules_policy_lookup_idx ON public.kitchen_operational_account_rules USING btree (kitchen_id, rule_type, mapping_status, is_active);
CREATE INDEX kitchen_vehicles_kitchen_id_idx ON public.kitchen_vehicles USING btree (kitchen_id);
CREATE INDEX kitchen_vehicles_pkb_expiry_idx ON public.kitchen_vehicles USING btree (pkb_expiry);
CREATE INDEX kitchen_vehicles_stnk_expiry_idx ON public.kitchen_vehicles USING btree (stnk_expiry);
CREATE INDEX koperasi_ops_real_batch_rows_batch_disposition_idx ON public.koperasi_ops_real_batch_rows USING btree (batch_id, disposition);
CREATE INDEX koperasi_ops_real_batch_rows_kitchen_idx ON public.koperasi_ops_real_batch_rows USING btree (kitchen_id) WHERE (kitchen_id IS NOT NULL);
CREATE INDEX koperasi_ops_real_batch_rows_transaction_idx ON public.koperasi_ops_real_batch_rows USING btree (transaction_id) WHERE (transaction_id IS NOT NULL);
CREATE INDEX maker_assignments_assigned_by_idx ON public.maker_assignments USING btree (assigned_by);
CREATE INDEX maker_assignments_kitchen_idx ON public.maker_assignments USING btree (kitchen_id);
CREATE INDEX maker_drafts_active_history_idx ON public.maker_drafts USING btree (kitchen_id, transaction_date, created_at DESC) WHERE (deleted_at IS NULL);
CREATE INDEX maker_drafts_creator_updated_idx ON public.maker_drafts USING btree (created_by, updated_at DESC);
CREATE INDEX maker_drafts_deleted_by_idx ON public.maker_drafts USING btree (deleted_by);
CREATE INDEX maker_drafts_kitchen_created_at_idx ON public.maker_drafts USING btree (kitchen_id, created_at DESC);
CREATE INDEX maker_drafts_kitchen_idx ON public.maker_drafts USING btree (kitchen_id);
CREATE INDEX maker_drafts_kitchen_transaction_date_idx ON public.maker_drafts USING btree (kitchen_id, transaction_date, created_at DESC) WHERE (transaction_date IS NOT NULL);
CREATE INDEX maker_history_actor_created_idx ON public.maker_history USING btree (actor_user_id, created_at DESC);
CREATE INDEX maker_history_draft_created_at_idx ON public.maker_history USING btree (draft_id, created_at);
CREATE INDEX maker_history_kitchen_created_at_idx ON public.maker_history USING btree (kitchen_id, created_at DESC);
CREATE INDEX maker_import_audit_revisions_row_idx ON public.maker_import_audit_revisions USING btree (maker_import_batch_row_id, created_at DESC);
CREATE INDEX maker_import_batch_rows_batch_idx ON public.maker_import_batch_rows USING btree (batch_id);
CREATE INDEX maker_import_batch_rows_transaction_idx ON public.maker_import_batch_rows USING btree (transaction_id) WHERE (transaction_id IS NOT NULL);
CREATE INDEX maker_import_batches_date_idx ON public.maker_import_batches USING btree (kitchen_id, transaction_date DESC);
CREATE INDEX maker_import_batches_kitchen_date_idx ON public.maker_import_batches USING btree (kitchen_id, transaction_date, created_at DESC);
CREATE INDEX maker_kitchen_login_locks_unlocked_by_idx ON public.maker_kitchen_login_locks USING btree (unlocked_by);
CREATE INDEX maker_kpm_daily_date_idx ON public.maker_kpm_daily USING btree (kpm_date DESC, kitchen_id);
CREATE INDEX maker_kpm_daily_history_lookup_idx ON public.maker_kpm_daily_history USING btree (kitchen_id, kpm_date, occurred_at DESC);
CREATE INDEX maker_login_attempts_locked_idx ON public.maker_login_attempts USING btree (locked_until) WHERE (locked_until IS NOT NULL);
CREATE INDEX maker_ops_real_transaction_date_idx ON public.maker_ops_real USING btree (transaction_date DESC);
CREATE INDEX maker_sessions_expiry_idx ON public.maker_sessions USING btree (expires_at) WHERE (revoked_at IS NULL);
CREATE INDEX maker_sessions_user_active_idx ON public.maker_sessions USING btree (maker_user_id, expires_at DESC) WHERE (revoked_at IS NULL);
CREATE INDEX maker_settings_updated_by_idx ON public.maker_settings USING btree (updated_by);
CREATE INDEX real_import_batches_date_idx ON public.real_import_batches USING btree (transaction_date, source_type, created_at DESC);
CREATE INDEX real_import_rows_source_kitchen_idx ON public.real_import_batch_rows USING btree (source_type, kitchen_id, amount);
CREATE INDEX real_import_rows_transaction_idx ON public.real_import_batch_rows USING btree (transaction_id);
CREATE INDEX transactions_import_batch_order_idx ON public.transactions USING btree (created_at DESC, maker_import_batch_id, maker_import_line_number, real_import_batch_id, real_import_line_number, id);
CREATE INDEX transactions_operational_destination_idx ON public.transactions USING btree (transaction_date, kitchen_id, flow_type, destination_label);
CREATE INDEX transactions_ops_real_source_lookup ON public.transactions USING btree (kitchen_id, transaction_date) WHERE ((flow_type = 'ops_disbursement_real'::text) AND (category = 'OPS'::text));
CREATE UNIQUE INDEX accounts_name_bank_unique ON public.accounts USING btree (name, bank);
CREATE UNIQUE INDEX accounts_pkey ON public.accounts USING btree (id);
CREATE UNIQUE INDEX bank_transactions_pkey ON public.bank_transactions USING btree (id);
CREATE UNIQUE INDEX income_suppliers_pkey ON public.income_suppliers USING btree (id);
CREATE UNIQUE INDEX kitchen_account_rules_account_kitchen_flow_uidx ON public.kitchen_account_rules USING btree (account_id, kitchen_id, flow_type);
CREATE UNIQUE INDEX kitchen_account_rules_pkey ON public.kitchen_account_rules USING btree (id);
CREATE UNIQUE INDEX kitchen_account_rules_unique ON public.kitchen_account_rules USING btree (kitchen_id, account_id, flow_type);
CREATE UNIQUE INDEX kitchen_balance_entries_pkey ON public.kitchen_balance_entries USING btree (id);
CREATE UNIQUE INDEX kitchen_balance_entry_revisions_pkey ON public.kitchen_balance_entry_revisions USING btree (id);
CREATE UNIQUE INDEX kitchen_balance_one_active_opening_per_kitchen ON public.kitchen_balance_entries USING btree (kitchen_id) WHERE ((entry_type = 'opening_balance'::text) AND (status = 'posted'::text));
CREATE UNIQUE INDEX kitchen_operational_account_rules_pkey ON public.kitchen_operational_account_rules USING btree (id);
CREATE UNIQUE INDEX kitchen_operational_account_rules_unique ON public.kitchen_operational_account_rules USING btree (kitchen_id, rule_type, bank, account_number);
CREATE UNIQUE INDEX kitchen_salary_allocations_pkey ON public.kitchen_salary_allocations USING btree (kitchen_id);
CREATE UNIQUE INDEX kitchen_supplier_rules_pkey ON public.kitchen_supplier_rules USING btree (id);
CREATE UNIQUE INDEX kitchen_vehicles_pkey ON public.kitchen_vehicles USING btree (id);
CREATE UNIQUE INDEX kitchens_id_sppg_unique ON public.kitchens USING btree (id_sppg) WHERE (id_sppg IS NOT NULL);
CREATE UNIQUE INDEX kitchens_name_key ON public.kitchens USING btree (name);
CREATE UNIQUE INDEX kitchens_pkey ON public.kitchens USING btree (id);
CREATE UNIQUE INDEX koperasi_ops_real_batch_rows_batch_line_key ON public.koperasi_ops_real_batch_rows USING btree (batch_id, line_number);
CREATE UNIQUE INDEX koperasi_ops_real_batch_rows_pkey ON public.koperasi_ops_real_batch_rows USING btree (id);
CREATE UNIQUE INDEX maker_assignments_maker_user_id_kitchen_id_key ON public.maker_assignments USING btree (maker_user_id, kitchen_id);
CREATE UNIQUE INDEX maker_assignments_one_account_per_kitchen_uidx ON public.maker_assignments USING btree (kitchen_id);
CREATE UNIQUE INDEX maker_assignments_pkey ON public.maker_assignments USING btree (id);
CREATE UNIQUE INDEX maker_bootstrap_state_pkey ON public.maker_bootstrap_state USING btree (singleton_id);
CREATE UNIQUE INDEX maker_credentials_login_identifier_key ON public.maker_credentials USING btree (login_identifier);
CREATE UNIQUE INDEX maker_credentials_pkey ON public.maker_credentials USING btree (maker_user_id);
CREATE UNIQUE INDEX maker_drafts_pkey ON public.maker_drafts USING btree (id);
CREATE UNIQUE INDEX maker_history_pkey ON public.maker_history USING btree (id);
CREATE UNIQUE INDEX maker_import_audit_revisions_pkey ON public.maker_import_audit_revisions USING btree (id);
CREATE UNIQUE INDEX maker_import_batch_rows_batch_line_unique ON public.maker_import_batch_rows USING btree (batch_id, line_number);
CREATE UNIQUE INDEX maker_import_batch_rows_pkey ON public.maker_import_batch_rows USING btree (id);
CREATE UNIQUE INDEX maker_import_batches_content_hash_key ON public.maker_import_batches USING btree (content_hash);
CREATE UNIQUE INDEX maker_import_batches_pkey ON public.maker_import_batches USING btree (id);
CREATE UNIQUE INDEX maker_kitchen_login_locks_pkey ON public.maker_kitchen_login_locks USING btree (kitchen_id);
CREATE UNIQUE INDEX maker_kpm_daily_history_pkey ON public.maker_kpm_daily_history USING btree (id);
CREATE UNIQUE INDEX maker_kpm_daily_kitchen_id_kpm_date_key ON public.maker_kpm_daily USING btree (kitchen_id, kpm_date);
CREATE UNIQUE INDEX maker_kpm_daily_pkey ON public.maker_kpm_daily USING btree (id);
CREATE UNIQUE INDEX maker_login_attempts_fingerprint_key ON public.maker_login_attempts USING btree (identifier_hash, ip_fingerprint);
CREATE UNIQUE INDEX maker_login_attempts_pkey ON public.maker_login_attempts USING btree (id);
CREATE UNIQUE INDEX maker_master_data_version_pkey ON public.maker_master_data_version USING btree (id);
CREATE UNIQUE INDEX maker_ops_real_kitchen_id_transaction_date_key ON public.maker_ops_real USING btree (kitchen_id, transaction_date);
CREATE UNIQUE INDEX maker_ops_real_pkey ON public.maker_ops_real USING btree (id);
CREATE UNIQUE INDEX maker_profiles_auth_user_id_unique ON public.maker_profiles USING btree (auth_user_id) WHERE (auth_user_id IS NOT NULL);
CREATE UNIQUE INDEX maker_profiles_pkey ON public.maker_profiles USING btree (user_id);
CREATE UNIQUE INDEX maker_sessions_pkey ON public.maker_sessions USING btree (id);
CREATE UNIQUE INDEX maker_sessions_token_hash_key ON public.maker_sessions USING btree (token_hash);
CREATE UNIQUE INDEX maker_settings_pkey ON public.maker_settings USING btree (setting_key);
CREATE UNIQUE INDEX ops_real_audit_pkey ON public.ops_real_audit USING btree (id);
CREATE UNIQUE INDEX profiles_pkey ON public.profiles USING btree (id);
CREATE UNIQUE INDEX profiles_username_unique ON public.profiles USING btree (username);
CREATE UNIQUE INDEX real_import_batch_rows_batch_id_line_number_key ON public.real_import_batch_rows USING btree (batch_id, line_number);
CREATE UNIQUE INDEX real_import_batch_rows_pkey ON public.real_import_batch_rows USING btree (id);
CREATE UNIQUE INDEX real_import_batches_pkey ON public.real_import_batches USING btree (id);
CREATE UNIQUE INDEX real_import_batches_source_type_content_hash_key ON public.real_import_batches USING btree (source_type, content_hash);
CREATE UNIQUE INDEX sim_sppg_kpm_version_pkey ON public.sim_sppg_kpm_version USING btree (id);
CREATE UNIQUE INDEX suppliers_name_key ON public.suppliers USING btree (name);
CREATE UNIQUE INDEX suppliers_pkey ON public.suppliers USING btree (id);
CREATE UNIQUE INDEX transactions_ops_real_identity_unique ON public.transactions USING btree (kitchen_id, transaction_date, amount, lower(regexp_replace(btrim(COALESCE(note, ''::text)), '[[:space:]]+'::text, ' '::text, 'g'::text))) WHERE ((flow_type = 'ops_disbursement_real'::text) AND (category = 'OPS'::text));
CREATE UNIQUE INDEX transactions_pkey ON public.transactions USING btree (id);
CREATE UNIQUE INDEX transactions_source_record_unique ON public.transactions USING btree (source_system, source_record_id) WHERE (source_record_id IS NOT NULL);
CREATE OR REPLACE FUNCTION public.bump_maker_master_data_version()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  insert into public.maker_master_data_version (id, updated_at)
  values (1, clock_timestamp())
  on conflict (id) do update
    set updated_at = excluded.updated_at;

  return null;
end;
$function$


CREATE OR REPLACE FUNCTION public.delete_koperasi_ops_real_transaction(p_transaction_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare
 v_user_id uuid:=auth.uid(); v_role text; v_batch_id uuid; v_line_number integer; v_amount bigint;
begin
 select p.role into v_role from public.profiles p where p.id=v_user_id;
 if v_user_id is null or v_role is distinct from 'koperasi' then
  raise exception using errcode='42501',message='Akses hanya untuk akun Koperasi.';
 end if;
 if p_transaction_id is null then raise exception 'ID transaksi OPS / Real wajib diisi.'; end if;
 select t.real_import_batch_id,t.real_import_line_number,r.amount
 into v_batch_id,v_line_number,v_amount
 from public.transactions t
 join public.real_import_batches b on b.id=t.real_import_batch_id
 join public.koperasi_ops_real_batch_rows r on r.transaction_id=t.id and r.batch_id=b.id
 where t.id=p_transaction_id and t.created_by=v_user_id and t.flow_type='expense' and t.category='OPS'
  and b.source_type='koperasi_ops_real' and b.created_by=v_user_id and r.disposition='imported'
 for update of t,b,r;
 if v_batch_id is null then
  raise exception using errcode='42501',message='Transaksi OPS / Real ini bukan transaksi aktif milik akun Koperasi Anda.';
 end if;
 update public.koperasi_ops_real_batch_rows set disposition='excluded',
  exclusion_reason='Dihapus oleh akun Koperasi',transaction_id=null
 where transaction_id=p_transaction_id and batch_id=v_batch_id
  and line_number=v_line_number and disposition='imported';
 delete from public.transactions where id=p_transaction_id;
 update public.real_import_batches b set
  imported_count=(select count(*) from public.koperasi_ops_real_batch_rows r where r.batch_id=v_batch_id and r.disposition='imported'),
  excluded_count=(select count(*) from public.koperasi_ops_real_batch_rows r where r.batch_id=v_batch_id and r.disposition='excluded'),
  imported_total_amount=coalesce((select sum(r.amount) from public.koperasi_ops_real_batch_rows r where r.batch_id=v_batch_id and r.disposition='imported'),0),
  excluded_total_amount=coalesce((select sum(r.amount) from public.koperasi_ops_real_batch_rows r where r.batch_id=v_batch_id and r.disposition='excluded'),0)
 where b.id=v_batch_id;
 return jsonb_build_object('deleted',true,'transaction_id',p_transaction_id,'batch_id',v_batch_id,'excluded_amount',v_amount);
end;
$function$


CREATE OR REPLACE FUNCTION public.delete_koperasi_real_transaction(p_transaction_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare
  v_user_id uuid := auth.uid(); v_role text; v_batch_id uuid;
begin
  select p.role into v_role from public.profiles p where p.id = v_user_id;
  if v_user_id is null or v_role <> 'koperasi' then
    raise exception using errcode = '42501', message = 'Akses hanya untuk akun Koperasi.';
  end if;
  if p_transaction_id is null then raise exception 'ID transaksi wajib diisi.'; end if;
  select b.id into v_batch_id
  from public.transactions t
  join public.real_import_batches b on b.id = t.real_import_batch_id
  join public.real_import_batch_rows r on r.transaction_id = t.id and r.batch_id = b.id
  where t.id = p_transaction_id and t.created_by = v_user_id
    and t.flow_type = 'expense' and t.category = 'Supplier'
    and b.source_type = 'koperasi' and b.created_by = v_user_id and r.disposition = 'imported'
  for update of b, t, r;
  if v_batch_id is null then
    raise exception using errcode = '42501', message = 'Transaksi ini bukan transaksi aktif milik akun Koperasi Anda.';
  end if;
  update public.real_import_batch_rows set disposition = 'excluded', transaction_id = null
  where transaction_id = p_transaction_id and batch_id = v_batch_id;
  delete from public.transactions where id = p_transaction_id;
  update public.real_import_batches b set
    imported_count = (select count(*) from public.real_import_batch_rows r
      where r.batch_id = v_batch_id and r.disposition = 'imported'),
    imported_total_amount = coalesce((select sum(r.amount) from public.real_import_batch_rows r
      where r.batch_id = v_batch_id and r.disposition = 'imported'), 0)
  where b.id = v_batch_id;
  return jsonb_build_object('deleted', true, 'transaction_id', p_transaction_id, 'batch_id', v_batch_id);
end;
$function$


CREATE OR REPLACE FUNCTION public.ensure_shared_vehicle_rent_mapping()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
begin
  insert into public.kitchen_operational_account_rules
    (kitchen_id, rule_type, owner_name, bank, account_number, is_active, mapping_status, target_role)
  values
    (new.id, 'vehicle_rent', 'Berkah Mandiri Putra', 'MANDIRI', '1820015963523',
     true, 'active', 'berkah_mandiri_putra')
  on conflict (kitchen_id, rule_type, bank, account_number)
  do update set
    owner_name = excluded.owner_name,
    is_active = true,
    mapping_status = 'active',
    target_role = 'berkah_mandiri_putra',
    updated_at = now();

  return new;
end;
$function$


CREATE OR REPLACE FUNCTION public.get_dashboard_daily_status(p_selected_date date)
 RETURNS TABLE(kitchen_id uuid, kitchen_name text, income boolean, expense boolean, ops_real boolean, gas boolean, operational boolean)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
with transaction_flags as (
  select
    t.kitchen_id,
    coalesce(bool_or(t.flow_type = 'income'), false) as income,
    coalesce(bool_or(t.flow_type = 'expense' and t.category = 'Supplier'), false) as expense,
    coalesce(bool_or(t.flow_type = 'expense' and t.category = 'OPS'), false) as ops_real,
    coalesce(bool_or(
      t.flow_type = 'neutral'
      and t.category in ('GAS', 'OPS')
      and lower(regexp_replace(btrim(coalesce(a.name, '')), '\s+', ' ', 'g')) = 'koperasi arutala'
      and exists (
        select 1
        from public.kitchen_account_rules kar
        where kar.kitchen_id = t.kitchen_id
          and kar.account_id = t.account_id
          and kar.flow_type = 'neutral'
      )
    ), false) as gas,
    coalesce(bool_or(t.flow_type = 'ops_disbursement'), false) as operational
  from public.transactions t
  left join public.accounts a on a.id = t.account_id
  where t.transaction_date = p_selected_date
  group by t.kitchen_id
)
select
  k.id as kitchen_id,
  k.name as kitchen_name,
  coalesce(tf.income, false) as income,
  coalesce(tf.expense, false) as expense,
  coalesce(tf.ops_real, false) as ops_real,
  coalesce(tf.gas, false) as gas,
  coalesce(tf.operational, false) as operational
from public.kitchens k
left join transaction_flags tf
  on tf.kitchen_id = k.id
where k.is_active = true
order by k.name;
$function$


CREATE OR REPLACE FUNCTION public.get_dashboard_operational_mapping_types()
 RETURNS TABLE(kitchen_id uuid, rule_type text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  select distinct r.kitchen_id, r.rule_type
  from public.kitchen_operational_account_rules r
  where r.is_active
    and r.mapping_status = 'active'
    and r.rule_type in (
      'ops_harian',
      'sppg_rent',
      'gaji_relawan',
      'gaji_akuntan',
      'gaji_ahli_gizi',
      'pic_incentive_school',
      'pic_incentive_posyandu',
      'vehicle_rent'
    )
    and exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role in ('admin', 'operator')
    );
$function$


CREATE OR REPLACE FUNCTION public.get_dashboard_summary(start_date date, end_date date, kitchen_uuid uuid, flow_types text[] DEFAULT NULL::text[], supplier_filter text DEFAULT NULL::text)
 RETURNS TABLE(income bigint, expense bigint, gas bigint, ops_real bigint, operational bigint, operational_disbursement bigint, sppg_rent bigint)
 LANGUAGE sql
 SET search_path TO 'public', 'pg_temp'
AS $function$
select
  coalesce(sum(case when t.flow_type = 'income' then t.amount else 0 end), 0)::bigint as income,
  coalesce(sum(case when t.flow_type = 'expense' and t.category = 'Supplier' then t.amount else 0 end), 0)::bigint as expense,
  coalesce(sum(case
    when t.flow_type = 'neutral'
      and lower(regexp_replace(btrim(coalesce(a.name, '')), '\s+', ' ', 'g')) = 'koperasi arutala'
    then t.amount else 0 end), 0)::bigint as gas,
  coalesce(sum(case when t.flow_type = 'expense' and t.category = 'OPS' then t.amount else 0 end), 0)::bigint as ops_real,
  coalesce(sum(case when t.flow_type = 'ops_disbursement' then t.amount else 0 end), 0)::bigint as operational,
  coalesce(sum(case when t.flow_type = 'ops_disbursement' then t.amount else 0 end), 0)::bigint as operational_disbursement,
  coalesce(sum(case when t.flow_type = 'sppg_rent' then t.amount else 0 end), 0)::bigint as sppg_rent
from public.transactions t
left join public.accounts a on a.id = t.account_id
left join public.suppliers s on s.id = t.supplier_id
where t.transaction_date between start_date and end_date
  and (kitchen_uuid is null or t.kitchen_id = kitchen_uuid)
  and (
    flow_types is null
    or (
      t.flow_type = any(flow_types)
      and (t.flow_type <> 'expense' or t.category = 'Supplier')
    )
    or (
      'gas' = any(flow_types)
      and t.flow_type = 'neutral'
      and lower(regexp_replace(btrim(coalesce(a.name, '')), '\s+', ' ', 'g')) = 'koperasi arutala'
    )
    or ('ops_real' = any(flow_types) and t.flow_type = 'expense' and t.category = 'OPS')
  )
  and (
    supplier_filter is null
    or (t.flow_type = 'income' and a.id::text = supplier_filter)
    or (t.flow_type = 'expense' and t.category = 'Supplier' and s.name = supplier_filter)
    or (t.flow_type = 'neutral' and a.id::text = supplier_filter)
    or (t.flow_type = 'ops_disbursement' and t.destination_label = supplier_filter)
  );
$function$


CREATE OR REPLACE FUNCTION public.get_koperasi_real_history(p_transaction_date date, p_supplier_id uuid)
 RETURNS TABLE(id uuid, transaction_date date, kitchen_id uuid, amount bigint, note text, real_import_batch_id uuid, kitchen_name text, created_by uuid, creator_role text, category text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_role text;
begin
  select p.role into v_role
  from public.profiles p
  where p.id = v_user_id;

  if v_user_id is null or v_role is distinct from 'koperasi' then
    raise exception using errcode = '42501',
      message = 'Akses hanya untuk akun Koperasi.';
  end if;

  if p_transaction_date is null then
    raise exception 'Tanggal riwayat wajib diisi.';
  end if;

  return query
  select
    t.id,
    t.transaction_date,
    t.kitchen_id,
    t.amount,
    t.note,
    t.real_import_batch_id,
    k.name as kitchen_name,
    t.created_by,
    creator.role as creator_role,
    t.category
  from public.transactions t
  join public.kitchens k on k.id = t.kitchen_id
  join public.profiles creator on creator.id = t.created_by
  where t.transaction_date = p_transaction_date
    and t.flow_type = 'expense'
    and creator.role in ('admin', 'koperasi')
    and (
      (
        t.category = 'Supplier'
        and p_supplier_id is not null
        and t.supplier_id = p_supplier_id
      )
      or (
        t.category = 'OPS'
        and t.account_id is null
        and t.supplier_id is null
      )
    )
  order by k.name, t.created_at, t.id;
end;
$function$


CREATE OR REPLACE FUNCTION public.get_operational_destination_roles()
 RETURNS TABLE(kitchen_id uuid, target_role text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  select r.kitchen_id, r.target_role
  from public.kitchen_operational_account_rules r
  where r.rule_type = 'ops_harian'
    and r.is_active
    and r.mapping_status = 'active'
    and r.target_role is not null
    and exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role in ('admin', 'operator')
    );
$function$


CREATE OR REPLACE FUNCTION public.get_profile_names(profile_ids uuid[])
 RETURNS TABLE(id uuid, username text)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select p.id, p.username
  from public.profiles p
  where p.id = any(profile_ids);
$function$


CREATE OR REPLACE FUNCTION public.import_maker_transactions(p_content_hash text, p_kitchen_id uuid, p_transaction_date date, p_source_text text, p_rows jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_kitchen public.kitchens%rowtype;
  v_batch_id uuid;
  v_row jsonb;
  v_line_number integer;
  v_kind text;
  v_flow text;
  v_category text;
  v_operational_type text;
  v_account_id uuid;
  v_amount bigint;
  v_amount_numeric numeric;
  v_recipient text;
  v_bank text;
  v_account_number text;
  v_details text;
  v_raw_line text;
  v_source_category text;
  v_disposition text;
  v_exclusion_reason text;
  v_verified boolean;
  v_note text;
  v_imported_count integer := 0;
  v_excluded_count integer := 0;
  v_imported_total bigint := 0;
  v_excluded_total bigint := 0;
  v_transaction_id uuid;
  v_rule_type text;
  v_mapping_status text;
  v_destination_role text;
  v_source_lines text[];
  v_expected_row_count integer;
  v_requested_disposition text;
  v_source_label text;
  v_expected_kind text;
  v_source_amount_text text;
  v_source_amount_numeric numeric;
  v_source_body text;
  v_source_prefix text;
  v_source_match text[];
  v_source_recipient text;
  v_source_bank text;
  v_source_account_number text;
  v_payload_amount_text text;
  v_header_match text[];
  v_header_month integer;
  v_header_date date;
  v_suffix_match_count integer;
  v_ops_harian_arutala boolean := false;
begin
  if v_user_id is null or not exists (
    select 1 from public.profiles p where p.id = v_user_id and p.role = 'admin'
  ) then
    raise exception using errcode = '42501', message = 'Hanya Admin yang dapat menjalankan impor Maker.';
  end if;

  if p_content_hash is null or p_content_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Hash dokumen tidak valid.';
  end if;
  if p_source_text is null or length(p_source_text) = 0 or length(p_source_text) > 250000 then
    raise exception 'Teks sumber kosong atau terlalu panjang.';
  end if;
  if encode(extensions.digest(convert_to(replace(replace(btrim(p_source_text), chr(13) || chr(10), chr(10)), chr(13), chr(10)), 'UTF8'), 'sha256'), 'hex') <> p_content_hash then
    raise exception 'Hash sumber tidak cocok. Buat ulang preview sebelum menyimpan.';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) is distinct from 'array' then
    raise exception 'Daftar baris impor harus berupa array.';
  end if;
  if jsonb_array_length(p_rows) < 1 or jsonb_array_length(p_rows) > 500 then
    raise exception 'Batch harus berisi 1 sampai 500 baris.';
  end if;
  v_source_lines := string_to_array(
    replace(replace(btrim(p_source_text), chr(13) || chr(10), chr(10)), chr(13), chr(10)),
    chr(10)
  );
  v_header_match := regexp_match(
    btrim(v_source_lines[1]),
    '^(.+),[[:space:]]*([0-9]{1,2})-([A-Za-z]{3})-([0-9]{4})(?:[[:space:]]+\(([0-9]+)\))?$'
  );
  if v_header_match is null then
    raise exception 'Header Maker harus berformat NamaDapur, DD-Mon-YYYY.';
  end if;
  if v_header_match[5] is not null and (
    (lower(regexp_replace(btrim(v_header_match[1]), '[[:space:]]+', ' ', 'g')) = 'cibaregbeg' and v_header_match[5] <> '29')
    or (lower(regexp_replace(btrim(v_header_match[1]), '[[:space:]]+', ' ', 'g')) = 'warungbitung' and v_header_match[5] <> '37')
    or lower(regexp_replace(btrim(v_header_match[1]), '[[:space:]]+', ' ', 'g')) not in ('cibaregbeg', 'warungbitung')
  ) then
    raise exception 'Penanda request pada header Maker tidak cocok dengan nama dapur.';
  end if;
  v_header_month := case lower(v_header_match[3])
    when 'jan' then 1 when 'feb' then 2 when 'mar' then 3 when 'apr' then 4
    when 'may' then 5 when 'mei' then 5 when 'jun' then 6 when 'jul' then 7
    when 'aug' then 8 when 'agu' then 8 when 'sep' then 9
    when 'oct' then 10 when 'okt' then 10 when 'nov' then 11
    when 'dec' then 12 when 'des' then 12
    else null
  end;
  if v_header_month is null then
    raise exception 'Bulan pada header Maker tidak valid.';
  end if;
  begin
    v_header_date := make_date(v_header_match[4]::integer, v_header_month, v_header_match[2]::integer);
  exception when others then
    raise exception 'Tanggal pada header Maker tidak valid.';
  end;
  if v_header_date <> p_transaction_date then
    raise exception 'Tanggal pada header Maker berbeda dari tanggal transaksi preview.';
  end if;

  select count(*)::integer into v_expected_row_count
  from unnest(v_source_lines) with ordinality as src(line, ordinal)
  where src.ordinal > 1 and length(btrim(src.line)) > 0;
  if v_expected_row_count <> jsonb_array_length(p_rows) then
    raise exception 'Jumlah baris draft tidak sama dengan jumlah baris pada teks sumber. Buat ulang preview.';
  end if;
  if p_transaction_date is null then
    raise exception 'Tanggal transaksi wajib diisi.';
  end if;

  select * into v_kitchen
  from public.kitchens k
  where k.id = p_kitchen_id and k.is_active = true;
  if not found then
    raise exception 'Dapur tidak ditemukan atau tidak aktif.';
  end if;

  if lower(regexp_replace(btrim(v_header_match[1]), '\s+', ' ', 'g')) <>
     lower(regexp_replace(btrim(v_kitchen.name), '\s+', ' ', 'g')) then
    raise exception 'Nama dapur pada header Maker harus sama persis dengan dapur yang dipilih.';
  end if;

  -- Serialize Maker imports for the same kitchen/date to reduce race-condition duplicates.
  perform pg_advisory_xact_lock(
    hashtextextended(p_kitchen_id::text || '|' || p_transaction_date::text, 0)
  );

  insert into public.maker_import_batches
    (content_hash, kitchen_id, transaction_date, source_text, created_by)
  values
    (p_content_hash, p_kitchen_id, p_transaction_date,
     replace(replace(btrim(p_source_text), chr(13) || chr(10), chr(10)), chr(13), chr(10)), v_user_id)
  on conflict (content_hash) do nothing
  returning id into v_batch_id;

  if v_batch_id is null then
    return jsonb_build_object(
      'duplicate', true, 'inserted_count', 0, 'excluded_count', 0,
      'total_amount', 0, 'excluded_total_amount', 0, 'batch_id', null
    );
  end if;

  for v_row in select value from jsonb_array_elements(p_rows) as t(value)
  loop
    v_line_number := nullif(v_row->>'line_number','')::integer;
    v_kind := coalesce(v_row->>'maker_kind','');
    v_flow := nullif(v_row->>'flow_type','');
    v_category := nullif(v_row->>'category','');
    v_operational_type := nullif(v_row->>'operational_type','');
    v_account_id := nullif(v_row->>'account_id','')::uuid;
    v_recipient := btrim(coalesce(v_row->>'maker_recipient_name',''));
    v_bank := upper(regexp_replace(btrim(coalesce(v_row->>'maker_bank','')), '\s+', ' ', 'g'));
    v_account_number := regexp_replace(btrim(coalesce(v_row->>'maker_account_number','')), '\s+', '', 'g');
    v_details := nullif(btrim(coalesce(v_row->>'maker_details','')), '');
    v_raw_line := coalesce(v_row->>'maker_source_line','');
    v_source_category := coalesce(nullif(v_row->>'maker_source_category',''), 'Lain-lain');
    v_requested_disposition := coalesce(v_row->>'disposition','import');
    v_disposition := 'import';
    v_exclusion_reason := nullif(btrim(coalesce(v_row->>'excluded_reason','')), '');
    v_verified := coalesce((v_row->>'maker_manual_verified')::boolean, false);
    v_ops_harian_arutala := false;
    v_amount := null;

    if v_line_number is null or v_line_number < 2 or length(v_raw_line) = 0 or
      v_line_number > cardinality(v_source_lines) or
      btrim(v_source_lines[v_line_number]) <> btrim(v_raw_line) then
      raise exception 'Nomor baris atau teks sumber tidak cocok pada baris %.', coalesce(v_line_number, 0);
    end if;
    if v_kind not in (
      'rab','gas','ops_harian','sppg_rent','relawan_salary','accountant_salary','nutritionist_salary','pic_school',
      'pic_posyandu','combined_pic_incentive','combined_payroll','vehicle_rent','security_salary','lain_lain','real_ops'
    ) then
      raise exception 'Jenis sumber tidak dikenal pada baris %.', v_line_number;
    end if;
    if v_disposition not in ('import','excluded') then
      raise exception 'Status baris tidak dikenal pada baris %.', v_line_number;
    end if;

    if v_requested_disposition not in ('import','excluded') then
      raise exception 'Status baris tidak dikenal pada baris %.', v_line_number;
    end if;
      if btrim(v_raw_line) ~ '^_OPS Real_[[:space:]]*·[[:space:]]*[0-9]+(\.[0-9]{3})*$' then
        v_source_label := 'OPS Real';
        v_expected_kind := 'real_ops';
      else
      if position(':' in v_raw_line) = 0 then
        raise exception 'Label kategori sumber pada baris % tidak dikenali.', v_line_number;
      end if;
      v_source_label := btrim(substring(v_raw_line from 1 for position(':' in v_raw_line) - 1));
      if upper(v_source_label) in ('RAB', 'RAB B3') then v_expected_kind := 'rab';
      elsif upper(v_source_label) = 'GAS' then v_expected_kind := 'gas';
      elsif upper(v_source_label) = 'OPS HARIAN' then v_expected_kind := 'ops_harian';
      -- Accept the renamed UI category while preserving the existing sppg_rent mapping.
      elsif upper(v_source_label) in ('SEWA SPPG', 'INSENTIF FASILITAS SPPG') then v_expected_kind := 'sppg_rent';
      elsif upper(v_source_label) = 'GAJI RELAWAN' then v_expected_kind := 'relawan_salary';
      elsif upper(v_source_label) like 'GAJI SECURITY % HARI (%' then v_expected_kind := 'security_salary';
      elsif upper(v_source_label) = 'GAJI AKUNTAN' then v_expected_kind := 'accountant_salary';
      elsif upper(v_source_label) in ('GAJI AHLI GIZI', 'GAJI NUTRISIONIS') then v_expected_kind := 'nutritionist_salary';
      elsif upper(v_source_label) = 'INSENTIF PIC SEKOLAH' then v_expected_kind := 'pic_school';
      elsif upper(v_source_label) = 'INSENTIF PIC POSYANDU' then v_expected_kind := 'pic_posyandu';
      elsif upper(v_source_label) = 'INSENTIF PIC SEKOLAH, INSENTIF PIC POSYANDU' then v_expected_kind := 'combined_pic_incentive';
      elsif v_source_label ~* '^Sewa Kendaraan ([0-9]+ Unit )?(Mobil|Motor) \(.+\)$' then v_expected_kind := 'vehicle_rent';
      elsif lower(v_source_label) like '%gaji relawan%' and lower(v_source_label) like '%insentif pic%' then v_expected_kind := 'combined_payroll';
      elsif upper(v_source_label) = 'LAIN-LAIN' then v_expected_kind := 'lain_lain';
      else raise exception 'Kategori sumber "%" pada baris % tidak didukung.', v_source_label, v_line_number;
      end if;
      end if;
    if v_kind <> v_expected_kind then
      raise exception 'Klasifikasi baris % berbeda dari label sumber Maker. Buat ulang preview.', v_line_number;
    end if;
    v_source_category := v_source_label;

    -- OPS HARIAN with the standard description keeps its existing OPS / Pencairan route.
    -- A mapped Koperasi Arutala account is the sole exception: it follows GAS
    -- through the kitchen's neutral account mapping and is stored as OPS / Arutala.
    if v_kind = 'ops_harian'
      or (v_kind = 'lain_lain' and v_flow = 'neutral' and v_category = 'OPS') then
      v_category := 'OPS';
      v_operational_type := null;
      if v_flow = 'neutral' then
        select exists (
          select 1
          from public.accounts a
          join public.kitchen_account_rules kar
            on kar.account_id = a.id
           and kar.kitchen_id = p_kitchen_id
           and kar.flow_type = 'neutral'
          where a.id = v_account_id
            and lower(regexp_replace(btrim(a.name), '\s+', ' ', 'g')) = 'koperasi arutala'
            and upper(regexp_replace(btrim(a.bank), '\s+', ' ', 'g')) =
                upper(regexp_replace(btrim(v_bank), '\s+', ' ', 'g'))
            and regexp_replace(btrim(coalesce(a.account_number, '')), '\s+', '', 'g') =
                regexp_replace(btrim(coalesce(v_account_number, '')), '\s+', '', 'g')
            and lower(regexp_replace(btrim(v_recipient), '\s+', ' ', 'g')) = 'koperasi arutala'
        ) into v_ops_harian_arutala;
        if not v_ops_harian_arutala then
          raise exception 'OPS HARIAN ke Arutala harus memakai rekening Neutral yang terpetakan pada dapur ini.';
        end if;
      elsif v_flow <> 'ops_disbursement' then
        if lower(regexp_replace(btrim(coalesce(v_details, '')), '\s+', ' ', 'g')) = 'ops harian' then
          raise exception 'Catatan "Ops Harian" harus memakai flow OPS / Pencairan atau rekening Netral Arutala yang valid.';
        end if;
        raise exception 'Catatan OPS HARIAN custom harus memakai flow OPS / Pencairan atau rekening Koperasi Arutala yang valid.';
      end if;
    end if;

    v_source_amount_text := btrim(regexp_replace(v_raw_line, '^.*·[[:space:]]*', ''));
    if v_source_amount_text !~ '^[0-9]+(\.[0-9]{3})*$' then
      raise exception 'Nominal sumber baris % tidak valid. Perbaiki di Maker.', v_line_number;
    end if;
    v_source_amount_numeric := replace(v_source_amount_text, '.', '')::numeric;
    if v_source_amount_numeric <= 0 or v_source_amount_numeric > 9223372036854775807 then
      raise exception 'Nominal sumber baris % berada di luar rentang integer database.', v_line_number;
    end if;
    -- Keep the original Maker line/hash as immutable audit evidence, but allow an Admin
    -- to correct the draft amount before saving. The corrected value is still range-checked.
    v_payload_amount_text := coalesce(v_row->>'amount','');
    if v_payload_amount_text !~ '^[0-9]+$'
      or v_payload_amount_text::numeric <= 0
      or v_payload_amount_text::numeric > 9223372036854775807 then
      raise exception 'Nominal draft baris % tidak valid. Gunakan bilangan bulat IDR positif.', v_line_number;
    end if;
    v_amount := v_payload_amount_text::numeric::bigint;

    if v_kind = 'ops_harian'
      and v_raw_line ~* '(^|[·[:space:]])VA($|[·[:space:]])' then
      -- VA can carry an optional account-holder prefix, but that name is not its program destination.
      -- Only bank and VA number are verified; the original full source line remains in the audit batch.
      v_source_match := regexp_match(
        v_raw_line,
        '^[^:]+:[[:space:]]*(?:.*[[:space:]]-[[:space:]])?([A-Za-z][A-Za-z0-9 ]*)[[:space:]]*/[[:space:]]*([0-9]+)[[:space:]]*·'
      );
      if v_source_match is null then
        raise exception 'Bank/nomor Virtual Account pada baris % tidak terbaca.', v_line_number;
      end if;
      v_source_recipient := '';
      v_source_bank := upper(btrim(v_source_match[1]));
      v_source_account_number := replace(btrim(v_source_match[2]), ' ', '');
      v_recipient := '';
      if upper(btrim(v_bank)) <> v_source_bank
        or replace(btrim(v_account_number), ' ', '') <> v_source_account_number then
        raise exception 'Bank/nomor Virtual Account preview baris % berbeda dari teks sumber.', v_line_number;
      end if;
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
    else
      v_source_match := regexp_match(v_raw_line, ' - ([A-Za-z][A-Za-z0-9 ]*) / ([xX]{3,}[[:space:]]+[0-9]{4}|[^[:space:]·]+)');
      if v_source_match is null then
        raise exception 'Nama/bank/nomor rekening sumber pada baris % tidak terbaca.', v_line_number;
      end if;
      v_source_bank := upper(regexp_replace(btrim(v_source_match[1]), '\s+', ' ', 'g'));
      v_source_account_number := regexp_replace(btrim(v_source_match[2]), '\s+', '', 'g');
      v_source_body := btrim(substring(v_raw_line from position(':' in v_raw_line) + 1));
      v_source_prefix := btrim(regexp_replace(v_source_body, ' - [A-Za-z][A-Za-z0-9 ]* / ([xX]{3,}[[:space:]]+[0-9]{4}|[^[:space:]·]+).*$', ''));
      if v_kind = 'lain_lain' then
        v_source_recipient := btrim(regexp_replace(v_source_prefix, '^.* - ', ''));
      elsif v_kind = 'gas' then
        v_source_recipient := btrim(split_part(v_source_prefix, ' / ', 1));
      else
        v_source_recipient := v_source_prefix;
      end if;
      if v_source_recipient = '' then raise exception 'Nama penerima pada sumber baris % kosong.', v_line_number; end if;
    end if;


    if v_ops_harian_arutala and (
      lower(regexp_replace(btrim(v_source_recipient), '\s+', ' ', 'g')) <> 'koperasi arutala'
      or upper(regexp_replace(btrim(v_source_bank), '\s+', ' ', 'g')) <>
         upper(regexp_replace(btrim(v_bank), '\s+', ' ', 'g'))
      or regexp_replace(btrim(v_source_account_number), '\s+', '', 'g') <>
         regexp_replace(btrim(v_account_number), '\s+', '', 'g')
    ) then
      raise exception 'Sumber OPS HARIAN tidak cocok dengan rekening Arutala yang dimapping pada dapur ini.';
    end if;

    if v_kind = 'combined_payroll' then
      v_disposition := 'excluded';
      if lower(regexp_replace(btrim(v_kitchen.name), '\s+', ' ', 'g')) = 'campakamulya' then
        v_exclusion_reason := 'Pencairan gabungan Campakamulya ditujukan ke rekening Akuntan. Baris ini memang tidak masuk database program dan tetap diblokir.';
      else
        v_exclusion_reason := 'Maker menggabungkan beberapa jenis gaji/insentif dalam satu nominal. Baris ini tetap dikecualikan dari database program; teruskan ke Akuntan.';
      end if;
    end if;

    -- A Virtual Account OPS HARIAN is retained as audit only, without a transaction record.
    if v_kind = 'ops_harian'
      and v_requested_disposition = 'excluded'
      and v_raw_line ~* '(^|[·[:space:]])VA($|[·[:space:]])' then
      v_disposition := 'excluded';
      v_exclusion_reason := 'Pembayaran Virtual Account (VA) dikecualikan dari transaksi program dan disimpan hanya untuk audit sumber.';
    elsif v_kind = 'lain_lain' and v_requested_disposition = 'excluded' then
      -- Explicit Admin Block for Lain-lain is allowed even without a matching program mapping.
      -- The immutable source line remains in the audit batch; no SIM-SPPG transaction is created.
      v_disposition := 'excluded';
      v_exclusion_reason := 'Diblokir manual oleh Admin. Baris hanya disimpan untuk audit dan tidak dibuat sebagai transaksi program.';
    end if;

    -- These two OPS HARIAN descriptions are globally audit-only. Match the
    -- immutable source line as well as parsed details so a client cannot clear
    -- the editable detail field or choose another destination to bypass the block.
    IF v_kind = 'ops_harian' AND (
      lower(regexp_replace(coalesce(v_raw_line, '') || ' ' || coalesce(v_details, ''), '\s+', ' ', 'g'))
        LIKE '%gaji pengawas keuangan%'
      OR lower(regexp_replace(coalesce(v_raw_line, '') || ' ' || coalesce(v_details, ''), '\s+', ' ', 'g'))
        LIKE '%gaji pengawas gizi%'
    ) THEN
      v_disposition := 'excluded';
      v_exclusion_reason := CASE
        WHEN lower(regexp_replace(coalesce(v_raw_line, '') || ' ' || coalesce(v_details, ''), '\s+', ' ', 'g'))
          LIKE '%gaji pengawas keuangan%'
          THEN 'Gaji Pengawas Keuangan diblokir dari transaksi SIM-SPPG di semua dapur. Baris hanya disimpan untuk audit.'
        ELSE 'Gaji Pengawas Gizi diblokir dari transaksi SIM-SPPG di semua dapur. Baris hanya disimpan untuk audit.'
      END;
    END IF;


    -- Resolve every operational target from Data Rekening. This is the single source of truth
    -- for import eligibility; mismatches block save rather than being silently excluded.
    v_rule_type := case
      -- An OPS HARIAN VA is an explicit generic OPS destination, not a mapped person/account.
      when v_kind = 'ops_harian'
        and v_raw_line ~* '(^|[·[:space:]])VA($|[·[:space:]])' then null
      when v_kind = 'ops_harian' and v_flow = 'ops_disbursement'
        then 'ops_harian'
      when v_kind = 'sppg_rent' then 'sppg_rent'
      when v_kind = 'relawan_salary' then 'gaji_relawan'
      when v_kind = 'security_salary' then 'gaji_relawan'
      when v_kind = 'accountant_salary' then 'gaji_akuntan'
      when v_kind = 'nutritionist_salary' then 'gaji_ahli_gizi'
      when v_kind = 'pic_school' then 'pic_incentive_school'
      when v_kind = 'pic_posyandu' then 'pic_incentive_posyandu'
      when v_kind = 'combined_pic_incentive' then 'pic_incentive_school'
      when v_kind = 'vehicle_rent' then 'vehicle_rent'
      when v_kind = 'lain_lain' and v_flow = 'ops_disbursement' then 'ops_harian'
      when v_kind = 'lain_lain' and v_flow = 'operational_disbursement' then
        case
          when v_operational_type = 'sppg_rent' then 'sppg_rent'
          when v_operational_type = 'relawan_salary' then 'gaji_relawan'
                when v_operational_type = 'gaji_akuntan' then 'gaji_akuntan'
        when v_operational_type = 'gaji_ahli_gizi' then 'gaji_ahli_gizi'
          when v_operational_type = 'pic_incentive' and upper(v_source_label) = 'INSENTIF PIC POSYANDU' then 'pic_incentive_posyandu'
          when v_operational_type = 'pic_incentive' then 'pic_incentive_school'
          when v_operational_type = 'vehicle_rent' then 'vehicle_rent'
          else null
        end
      else null
    end;

    v_mapping_status := null;
    v_destination_role := null;
    if v_rule_type is not null and v_disposition <> 'excluded' then
      if v_account_number ~* '^x{3,}[0-9]{4}$' then
        select count(*) into v_suffix_match_count
        from public.kitchen_operational_account_rules r
        where r.kitchen_id = p_kitchen_id
          and (
            r.rule_type = v_rule_type
            or (v_kind = 'lain_lain' and v_operational_type = 'pic_incentive'
                and r.rule_type in ('pic_incentive_school', 'pic_incentive_posyandu'))
          )
          and r.is_active
          and (v_kind <> 'lain_lain' or v_flow <> 'ops_disbursement' or lower(coalesce(r.target_role, '')) in ('akuntan', 'aslap'))
          and lower(regexp_replace(btrim(r.owner_name), '\s+', ' ', 'g')) =
              lower(regexp_replace(btrim(v_recipient), '\s+', ' ', 'g'))
          and upper(regexp_replace(btrim(r.bank), '\s+', ' ', 'g')) = v_bank
          and right(regexp_replace(btrim(r.account_number), '[^0-9]', '', 'g'), 4) = right(v_account_number, 4);
        if v_suffix_match_count > 1 then
          if v_kind = 'ops_harian' then
            v_disposition := 'excluded';
            v_exclusion_reason := 'OPS HARIAN tanpa mapping aktif yang cocok: empat digit terakhir nomor rekening tidak unik. Baris hanya disimpan untuk audit.';
          else
            raise exception 'Empat digit terakhir nomor rekening pada baris % tidak unik di Data Rekening. Gunakan identitas rekening yang tidak ambigu.', v_line_number;
          end if;
        end if;
      end if;

      select coalesce(r.mapping_status, 'active'), r.target_role
        into v_mapping_status, v_destination_role
      from public.kitchen_operational_account_rules r
      where r.kitchen_id = p_kitchen_id
        and (
          r.rule_type = v_rule_type
          or (v_kind = 'lain_lain' and v_operational_type = 'pic_incentive'
              and r.rule_type in ('pic_incentive_school', 'pic_incentive_posyandu'))
        )
        and r.is_active
          and (v_kind <> 'lain_lain' or v_flow <> 'ops_disbursement' or lower(coalesce(r.target_role, '')) in ('akuntan', 'aslap'))
        and lower(regexp_replace(btrim(r.owner_name), '\s+', ' ', 'g')) =
            lower(regexp_replace(btrim(v_recipient), '\s+', ' ', 'g'))
        and upper(regexp_replace(btrim(r.bank), '\s+', ' ', 'g')) = v_bank
        and (regexp_replace(btrim(r.account_number), '\s+', '', 'g') = v_account_number or (v_account_number ~* '^x{3,}[0-9]{4}$' and right(regexp_replace(btrim(r.account_number), '[^0-9]', '', 'g'), 4) = right(v_account_number, 4)))
      order by case when coalesce(r.mapping_status, 'active') = 'active' then 0 else 1 end
      limit 1;

      if found then
        if v_mapping_status = 'excluded' then
          v_disposition := 'excluded';
          v_exclusion_reason := 'Mapping Data Rekening ditandai Dikecualikan. Baris tetap tercatat untuk audit, tetapi tidak dibuat sebagai transaksi SIM-SPPG.';
        end if;
      else
        if v_kind = 'ops_harian' then
          v_disposition := 'excluded';
          v_exclusion_reason := 'OPS HARIAN tanpa mapping aktif yang cocok: nama penerima, bank, dan nomor rekening tidak cocok atau mapping belum tersedia. Baris hanya disimpan untuk audit; transaksi SIM-SPPG tidak dibuat.';
        elsif not exists (
          select 1
          from public.kitchen_operational_account_rules r
          where r.kitchen_id = p_kitchen_id
            and (
              r.rule_type = v_rule_type
              or (v_kind = 'lain_lain' and v_operational_type = 'pic_incentive'
                  and r.rule_type in ('pic_incentive_school', 'pic_incentive_posyandu'))
            )
            and r.is_active
          and (v_kind <> 'lain_lain' or v_flow <> 'ops_disbursement' or lower(coalesce(r.target_role, '')) in ('akuntan', 'aslap'))
        ) then
          raise exception 'Mapping % untuk dapur % belum diatur di Data Rekening. Impor diblokir sampai mapping dibuat.',
            v_rule_type, v_kitchen.name;
        else
          raise exception 'Nama penerima, bank, atau nomor rekening pada baris % tidak cocok dengan Data Rekening untuk jenis %. Koreksi mapping atau sumber Maker sebelum menyimpan.',
            v_line_number, v_rule_type;
        end if;
      end if;
    end if;

    if v_disposition <> 'excluded' and v_kind <> 'real_ops'
      and not (
        v_kind = 'ops_harian'
        and v_raw_line ~* '(^|[·[:space:]])VA($|[·[:space:]])'
      )
      and (v_recipient = '' or v_bank = '' or v_account_number = '') then
      raise exception 'Identitas rekening draft pada baris % belum lengkap.', v_line_number;
    end if;
    if v_requested_disposition = 'excluded' and v_disposition <> 'excluded' then
      raise exception 'Baris % tidak memenuhi aturan pengecualian yang diizinkan.', v_line_number;
    end if;
    if v_disposition = 'excluded' then
      if v_amount is not null then
        v_excluded_total := v_excluded_total + v_amount;
      end if;
      v_excluded_count := v_excluded_count + 1;
      insert into public.maker_import_batch_rows (
        batch_id, line_number, raw_line, maker_kind, source_category,
        recipient_name, bank, account_number, amount, details,
        flow_type, category, operational_type, disposition, exclusion_reason,
        manual_verified, account_id
      ) values (
        v_batch_id, v_line_number, v_raw_line, v_kind, v_source_category,
        nullif(v_recipient,''), nullif(v_bank,''), nullif(v_account_number,''),
        v_amount, v_details, v_flow, v_category, v_operational_type,
        'excluded', coalesce(v_exclusion_reason, 'Dikecualikan dari impor atas pemeriksaan Admin.'),
        v_verified, v_account_id
      );
      continue;
    end if;

    if v_amount is null then
      raise exception 'Nominal baris % tidak valid. Format nominal harus bilangan bulat IDR.', v_line_number;
    end if;
    if v_kind = 'lain_lain' and not v_verified then
      raise exception 'Baris Lain-lain nomor % wajib diverifikasi manual.', v_line_number;
    end if;

    -- Prevent a changed whitespace/hash or a repeated row from bypassing the existing duplicate policy.
    if exists (
      select 1 from public.transactions t
      where t.transaction_date = p_transaction_date
        and t.kitchen_id = p_kitchen_id
        and t.flow_type = v_flow
        and t.category is not distinct from v_category
        and t.amount = v_amount
        and (
          (v_flow in ('income','neutral') and t.account_id is not distinct from v_account_id)
          or (v_flow = 'expense' and v_category = 'OPS' and t.account_id is null and t.supplier_id is null)
          or (
            v_flow = 'ops_disbursement'
            and t.account_id is null
            and t.destination_label in ('Akuntan ' || v_kitchen.name, 'Aslap ' || v_kitchen.name, 'PIC Yayasan ' || v_kitchen.name, 'Pihak Luar ' || v_kitchen.name, 'OPS ' || v_kitchen.name)
            and (
              v_kind <> 'ops_harian'
              or v_raw_line !~* '(^|[·[:space:]])VA($|[·[:space:]])'
              or (
                t.destination_label = 'OPS ' || v_kitchen.name
                and t.note is not distinct from coalesce(v_details, 'Ops Harian')
              )
            )
          )
          or (v_flow = 'operational_disbursement' and t.operational_type is not distinct from v_operational_type)
        )
        -- Do not flag a previous row inserted by this same batch as an existing duplicate.
        and not exists (
          select 1
          from public.maker_import_batch_rows previous_row
          where previous_row.batch_id = v_batch_id
            and previous_row.transaction_id = t.id
        )
    ) then
      raise exception 'Transaksi serupa sudah ada di database (baris %). Periksa tanggal, dapur, jenis, rekening, dan nominal.', v_line_number;
    end if;

    if v_kind = 'rab' and (v_flow <> 'income' or v_category <> 'RAB') then
      raise exception 'Klasifikasi RAB pada baris % tidak konsisten.', v_line_number;
    elsif v_kind = 'gas' and (v_flow <> 'neutral' or v_category <> 'GAS') then
      raise exception 'Klasifikasi GAS pada baris % tidak konsisten.', v_line_number;
    elsif v_kind = 'ops_harian' and (
      v_category <> 'OPS'
      or (
        lower(regexp_replace(btrim(coalesce(v_details, '')), '\s+', ' ', 'g')) = 'ops harian'
        and v_flow <> 'ops_disbursement'
        and not (v_flow = 'neutral' and v_ops_harian_arutala)
      )
      or (
        lower(regexp_replace(btrim(coalesce(v_details, '')), '\s+', ' ', 'g')) <> 'ops harian'
        and v_flow <> 'ops_disbursement'
        and not (v_flow = 'neutral' and v_ops_harian_arutala)
      )
    ) then
      raise exception 'Klasifikasi Ops Harian pada baris % tidak konsisten.', v_line_number;
    elsif v_kind = 'sppg_rent' and (v_flow <> 'operational_disbursement' or v_operational_type <> 'sppg_rent') then
      raise exception 'Klasifikasi Sewa SPPG pada baris % tidak konsisten.', v_line_number;
    elsif v_kind in ('relawan_salary','accountant_salary','nutritionist_salary') and (
      v_flow <> 'operational_disbursement' or
      v_operational_type <> case v_kind
        when 'relawan_salary' then 'relawan_salary'
        when 'accountant_salary' then 'gaji_akuntan'
        else 'gaji_ahli_gizi' end
    ) then
      raise exception 'Klasifikasi Gaji Relawan pada baris % tidak konsisten.', v_line_number;
    elsif v_kind = 'security_salary' and (v_flow <> 'operational_disbursement' or v_operational_type <> 'relawan_salary') then
      raise exception 'Klasifikasi Gaji Security pada baris % tidak konsisten.', v_line_number;
    elsif v_kind in ('pic_school','pic_posyandu') and (v_flow <> 'operational_disbursement' or v_operational_type <> 'pic_incentive') then
      raise exception 'Klasifikasi Insentif PIC pada baris % tidak konsisten.', v_line_number;
    elsif v_kind = 'vehicle_rent' and (v_flow <> 'operational_disbursement' or v_operational_type <> 'vehicle_rent') then
      raise exception 'Klasifikasi Sewa Kendaraan pada baris % tidak konsisten.', v_line_number;
    end if;

    if v_flow = 'income' then
      if v_category <> 'RAB' or v_account_id is null or not exists (
        select 1 from public.kitchen_account_rules kar
        join public.accounts a on a.id = kar.account_id
        where kar.kitchen_id = p_kitchen_id and kar.account_id = v_account_id and kar.flow_type = 'income'
          and upper(regexp_replace(btrim(a.bank), '\s+', ' ', 'g')) = v_bank
          and (regexp_replace(btrim(coalesce(a.account_number,'')), '\s+', '', 'g') = v_account_number or (v_account_number ~* '^x{3,}[0-9]{4}$' and right(regexp_replace(btrim(coalesce(a.account_number,'')), '[^0-9]', '', 'g'), 4) = right(v_account_number, 4)))
      ) then
        raise exception 'Rekening RAB baris % tidak cocok dengan mapping bank/nomor rekening di database.', v_line_number;
      end if;
    elsif v_flow = 'neutral' then
      if not (
        (v_kind = 'gas' and v_category = 'GAS')
        or (v_kind = 'lain_lain' and v_category = 'LAIN_LAIN')
        or (v_kind = 'lain_lain' and v_category = 'OPS' and v_ops_harian_arutala)
        or (
          v_kind = 'ops_harian'
          and v_category = 'OPS'
          and (
            lower(regexp_replace(btrim(coalesce(v_details, '')), '\s+', ' ', 'g')) <> 'ops harian'
            or v_ops_harian_arutala
          )
        )
      ) or v_account_id is null or not exists (
        select 1
        from public.kitchen_account_rules kar
        join public.accounts a on a.id = kar.account_id
        left join public.income_suppliers s on s.id = a.supplier_id
        where kar.kitchen_id = p_kitchen_id
          and kar.account_id = v_account_id
          and (
            kar.flow_type = 'neutral'
            or (v_kind = 'lain_lain' and v_category = 'LAIN_LAIN' and kar.flow_type = 'income')
          )
          and upper(regexp_replace(btrim(a.bank), '\s+', ' ', 'g')) = v_bank
          and (
            regexp_replace(btrim(coalesce(a.account_number, '')), '\s+', '', 'g') = v_account_number
            or (
              v_account_number ~* '^x{3,}[0-9]{4}$'
              and right(regexp_replace(btrim(coalesce(a.account_number, '')), '[^0-9]', '', 'g'), 4) = right(v_account_number, 4)
            )
          )
          and (
            (
              v_kind in ('gas', 'lain_lain')
              and (
                v_kind = 'gas'
                or upper(regexp_replace(btrim(a.bank), '\s+', ' ', 'g')) = 'BNI'
              )
              and lower(regexp_replace(btrim(a.name), '\s+', ' ', 'g')) = 'koperasi arutala'
              and (
                lower(regexp_replace(btrim(v_recipient), '\s+', ' ', 'g')) =
                  lower(regexp_replace(btrim(a.name), '\s+', ' ', 'g'))
                or (
                  s.id is not null
                  and nullif(btrim(s.owner_name), '') is not null
                  and lower(regexp_replace(btrim(v_recipient), '\s+', ' ', 'g')) =
                    lower(regexp_replace(
                      btrim(coalesce(nullif(s.business_name, ''), a.name) || ' (' || btrim(s.owner_name) || ')'),
                      '\s+', ' ', 'g'
                    ))
                )
              )
            )
            or (
              v_kind = 'ops_harian'
              and (
            lower(regexp_replace(btrim(coalesce(v_details, '')), '\s+', ' ', 'g')) <> 'ops harian'
            or v_ops_harian_arutala
          )
              and (
                lower(regexp_replace(btrim(v_recipient), '\s+', ' ', 'g')) =
                  lower(regexp_replace(btrim(a.name), '\s+', ' ', 'g'))
                or lower(regexp_replace(btrim(v_recipient), '\s+', ' ', 'g')) =
                  lower(regexp_replace(btrim(coalesce(nullif(s.business_name, ''), a.name)), '\s+', ' ', 'g'))
                or (
                  s.id is not null
                  and nullif(btrim(s.owner_name), '') is not null
                  and lower(regexp_replace(btrim(v_recipient), '\s+', ' ', 'g')) =
                    lower(regexp_replace(btrim(s.owner_name), '\s+', ' ', 'g'))
                )
                or (
                  s.id is not null
                  and nullif(btrim(s.owner_name), '') is not null
                  and lower(regexp_replace(btrim(v_recipient), '\s+', ' ', 'g')) =
                    lower(regexp_replace(
                      btrim(coalesce(nullif(s.business_name, ''), a.name) || ' (' || btrim(s.owner_name) || ')'),
                      '\s+', ' ', 'g'
                    ))
                )
                or (
                  s.id is not null
                  and nullif(btrim(s.owner_name), '') is not null
                  and lower(regexp_replace(btrim(v_recipient), '\s+', ' ', 'g')) =
                    lower(regexp_replace(
                      btrim(a.name || ' (' || btrim(s.owner_name) || ')'),
                      '\s+', ' ', 'g'
                    ))
                )
              )
            )
          )
      ) then
        raise exception 'Rekening netral baris % tidak cocok dengan mapping bank/nomor rekening di database.', v_line_number;
      end if;
    elsif v_flow = 'expense' then
      if v_kind <> 'real_ops'
         or v_category <> 'OPS'
         or v_account_id is not null
         or v_operational_type is not null
         or v_recipient <> ''
         or v_bank <> ''
         or v_account_number <> '' then
        raise exception 'Klasifikasi OPS / Real baris % tidak valid.', v_line_number;
      end if;
    elsif v_flow = 'ops_disbursement' then
      if v_kind not in ('ops_harian', 'lain_lain') or v_category <> 'OPS' then
        raise exception 'Klasifikasi OPS / Pencairan baris % tidak valid.', v_line_number;
      end if;
      if not exists (

        select 1 from public.kitchen_operational_account_rules r
        where r.kitchen_id = p_kitchen_id and r.rule_type = 'ops_harian' and r.is_active and coalesce(r.mapping_status, 'active') = 'active'
          and (v_kind <> 'lain_lain' or v_flow <> 'ops_disbursement' or lower(coalesce(r.target_role, '')) in ('akuntan', 'aslap'))
          and lower(regexp_replace(btrim(r.owner_name), '\s+', ' ', 'g')) = lower(regexp_replace(v_recipient, '\s+', ' ', 'g'))
          and upper(regexp_replace(btrim(r.bank), '\s+', ' ', 'g')) = v_bank
          and (regexp_replace(btrim(r.account_number), '\s+', '', 'g') = v_account_number or (v_account_number ~* '^x{3,}[0-9]{4}$' and right(regexp_replace(btrim(r.account_number), '[^0-9]', '', 'g'), 4) = right(v_account_number, 4)))

      ) then
        if v_kind <> 'ops_harian' or not v_verified then
          raise exception 'Mapping Ops Harian baris % tidak cocok persis dengan database. Rekening di luar mapping harus diverifikasi manual.', v_line_number;
        end if;
      end if;
    elsif v_flow = 'operational_disbursement' then
      if v_category <> 'OPERATIONAL' or v_operational_type not in ('relawan_salary','gaji_akuntan','gaji_ahli_gizi','pic_incentive','vehicle_rent','sppg_rent') then
        raise exception 'Klasifikasi pencairan operasional baris % tidak valid.', v_line_number;
      end if;

      v_rule_type := case
        when v_operational_type = 'sppg_rent' then 'sppg_rent'
        when v_operational_type = 'relawan_salary' then 'gaji_relawan'
        when v_operational_type = 'gaji_akuntan' then 'gaji_akuntan'
        when v_operational_type = 'gaji_ahli_gizi' then 'gaji_ahli_gizi'
        when v_operational_type = 'vehicle_rent' then 'vehicle_rent'
        when v_operational_type = 'pic_incentive' and v_kind = 'pic_posyandu' then 'pic_incentive_posyandu'
        when v_operational_type = 'pic_incentive' then 'pic_incentive_school'
        else null
      end;

      if not exists (
        select 1 from public.kitchen_operational_account_rules r
        where r.kitchen_id = p_kitchen_id and r.is_active and coalesce(r.mapping_status, 'active') = 'active'
          and (
            r.rule_type = v_rule_type
            or (v_kind = 'lain_lain' and v_operational_type = 'pic_incentive' and r.rule_type in ('pic_incentive_school','pic_incentive_posyandu'))
          )
          and lower(regexp_replace(btrim(r.owner_name), '\s+', ' ', 'g')) = lower(regexp_replace(v_recipient, '\s+', ' ', 'g'))
          and upper(regexp_replace(btrim(r.bank), '\s+', ' ', 'g')) = v_bank
          and (regexp_replace(btrim(r.account_number), '\s+', '', 'g') = v_account_number or (v_account_number ~* '^x{3,}[0-9]{4}$' and right(regexp_replace(btrim(r.account_number), '[^0-9]', '', 'g'), 4) = right(v_account_number, 4)))
      ) then
        raise exception 'Mapping rekening operasional baris % tidak cocok persis dengan database.', v_line_number;
      end if;
    else
      raise exception 'Jenis transaksi baris % belum ditentukan atau tidak didukung.', v_line_number;
    end if;

    v_note := case
      when v_flow = 'income' then v_details
      when v_flow = 'neutral' and v_category = 'OPS' then v_details
      when v_flow = 'neutral' then coalesce(v_details, 'Gas')
      when v_flow = 'ops_disbursement' then coalesce(v_details, 'Ops Harian')
      when v_flow = 'operational_disbursement' and v_kind = 'security_salary' then coalesce(v_details, v_source_label)
      when v_flow = 'operational_disbursement' and v_kind = 'vehicle_rent' then coalesce(v_details, v_source_label)
      else null
    end;

    insert into public.transactions (
      transaction_date, kitchen_id, flow_type, category, amount, note,
      account_id, supplier_id, destination_label, operational_type, created_by
    ) values (
      p_transaction_date, p_kitchen_id, v_flow, v_category, v_amount, v_note,
      case when v_flow in ('income','neutral') then v_account_id else null end,
      null, case when v_flow = 'ops_disbursement' then
        case
          when v_kind = 'ops_harian'
            and v_raw_line ~* '(^|[·[:space:]])VA($|[·[:space:]])'
            then 'OPS ' || v_kitchen.name
          else case v_destination_role
          when 'aslap' then 'Aslap ' || v_kitchen.name
          when 'akuntan' then 'Akuntan ' || v_kitchen.name
          when 'pic_yayasan' then 'PIC Yayasan ' || v_kitchen.name
          when 'berkah_mandiri_putra' then 'Berkah Mandiri Putra ' || v_kitchen.name
          when 'supplier' then 'Pihak Luar ' || v_kitchen.name
          when 'other' then 'OPS ' || v_kitchen.name
          else case
            when v_rule_type = 'gaji_ahli_gizi' then 'Pengawas Gizi ' || v_kitchen.name
            else 'Akuntan ' || v_kitchen.name
          end
        end
        end
      else null end,
      case when v_flow = 'operational_disbursement' then v_operational_type else null end,
      v_user_id
    ) returning id into v_transaction_id;

    insert into public.maker_import_batch_rows (
      batch_id, line_number, raw_line, maker_kind, source_category,
      recipient_name, bank, account_number, amount, details,
      flow_type, category, operational_type, disposition, exclusion_reason,
      manual_verified, account_id, transaction_id
    ) values (
      v_batch_id, v_line_number, v_raw_line, v_kind, v_source_category,
      nullif(v_recipient,''), nullif(v_bank,''), nullif(v_account_number,''),
      v_amount, v_details, v_flow, v_category, v_operational_type,
      'imported', null, v_verified,
      case when v_flow in ('income','neutral') then v_account_id else null end,
      v_transaction_id
    );

    v_imported_count := v_imported_count + 1;
    v_imported_total := v_imported_total + v_amount;
  end loop;

  -- A batch containing only excluded rows is kept for audit; it creates no program transactions.

  update public.maker_import_batches
  set imported_count = v_imported_count,
      excluded_count = v_excluded_count,
      imported_total_amount = v_imported_total,
      excluded_total_amount = v_excluded_total
  where id = v_batch_id;

  return jsonb_build_object(
    'duplicate', false,
    'batch_id', v_batch_id,
    'inserted_count', v_imported_count,
    'excluded_count', v_excluded_count,
    'total_amount', v_imported_total,
    'excluded_total_amount', v_excluded_total
  );
end;
$function$


CREATE OR REPLACE FUNCTION public.import_real_transactions(p_source_type text, p_content_hash text, p_transaction_date date, p_source_text text, p_rows jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_supplier_id uuid;
  v_batch_id uuid;
  v_row jsonb;
  v_row_number integer;
  v_source_line_number integer;
  v_kitchen_id uuid;
  v_kitchen_name text;
  v_db_kitchen_name text;
  v_amount bigint;
  v_note text;
  v_raw_line text;
  v_disposition text;
  v_exclusion_reason text;
  v_transaction_id uuid;
  v_imported_count integer := 0;
  v_excluded_count integer := 0;
  v_imported_total bigint := 0;
  v_excluded_total bigint := 0;
  v_source_label text;
  v_row_source_type text;
begin
  if v_user_id is null or not exists (
    select 1 from public.profiles p where p.id = v_user_id and p.role = 'admin'
  ) then
    raise exception using errcode = '42501', message = 'Hanya Admin yang boleh mengimpor RAB / Real.';
  end if;

  if p_source_type is null or p_source_type not in ('cianjur','cidaun') then
    raise exception 'Sumber laporan tidak dikenali.';
  end if;
  if p_content_hash is null or p_content_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'Hash sumber tidak valid.';
  end if;
  if p_transaction_date is null or nullif(btrim(p_source_text),'') is null then
    raise exception 'Tanggal dan teks sumber wajib diisi.';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) is distinct from 'array' then
    raise exception 'Format baris impor tidak valid.';
  end if;
  if jsonb_array_length(p_rows) = 0 then
    raise exception 'Tidak ada baris transaksi untuk disimpan.';
  end if;

  -- Serialize duplicate submissions for a source document.
  perform pg_advisory_xact_lock(hashtext(p_source_type || ':' || p_content_hash)::bigint);

  if exists (
    select 1 from public.real_import_batches b
    where b.source_type = p_source_type and b.content_hash = p_content_hash
  ) then
    raise exception 'Dokumen sumber yang sama sudah pernah diimpor. Batch dibatalkan untuk mencegah input ganda.';
  end if;

  select s.id into v_supplier_id
  from public.suppliers s
  where lower(btrim(s.name)) = 'koperasi arutala' and s.is_active
  order by s.created_at nulls last
  limit 1;

  if v_supplier_id is null then
    raise exception 'Supplier aktif Koperasi Arutala tidak ditemukan.';
  end if;

  v_source_label := case p_source_type when 'cianjur' then 'Belanja Cianjur' else 'Belanja Cidaun' end;

  insert into public.real_import_batches (
    source_type, content_hash, transaction_date, source_text, created_by
  ) values (
    p_source_type, p_content_hash, p_transaction_date,
    p_source_text, v_user_id
  ) returning id into v_batch_id;

  for v_row in select value from jsonb_array_elements(p_rows) as t(value)
  loop
    v_row_number := nullif(v_row->>'line_number','')::integer;
    v_source_line_number := nullif(v_row->>'source_line_number','')::integer;
    v_kitchen_id := nullif(v_row->>'kitchen_id','')::uuid;
    v_kitchen_name := btrim(coalesce(v_row->>'kitchen_name',''));
    v_amount := nullif(v_row->>'amount','')::bigint;
    v_raw_line := coalesce(v_row->>'raw_line','');
    v_disposition := coalesce(v_row->>'disposition','import');
    v_exclusion_reason := nullif(btrim(coalesce(v_row->>'exclusion_reason','')),'');
    v_note := btrim(coalesce(v_row->>'note', v_source_label));
    v_row_source_type := coalesce(v_row->>'source_type', p_source_type);
    if v_row_source_type not in ('cianjur','cidaun') then raise exception 'Sumber baris impor % tidak valid.', coalesce(v_row_number,0); end if;

    if v_row_number is null or v_row_number < 1
      or v_source_line_number is null or v_source_line_number < 1
      or v_kitchen_id is null
      or v_amount is null or v_amount <= 0
      or nullif(v_kitchen_name,'') is null
      or nullif(btrim(v_raw_line),'') is null then
      raise exception 'Identitas dapur, baris sumber, atau nominal tidak valid pada baris impor %.', coalesce(v_row_number,0);
    end if;
    if v_disposition not in ('import','excluded') then
      raise exception 'Status baris impor % tidak valid.', v_row_number;
    end if;

    select k.name into v_db_kitchen_name
    from public.kitchens k
    where k.id = v_kitchen_id and k.is_active;
    if v_db_kitchen_name is null or lower(btrim(v_db_kitchen_name)) <> lower(btrim(v_kitchen_name)) then
      raise exception 'Dapur pada baris % tidak cocok dengan data dapur aktif.', v_row_number;
    end if;

    if exists (
      select 1
      from public.real_import_batch_rows prior
      where prior.batch_id = v_batch_id
        and prior.line_number = v_row_number
    ) then
      raise exception 'Nomor baris impor % terduplikasi.', v_row_number;
    end if;

    if v_disposition = 'import' then
      -- Serialize the same-source transaction identity across different documents.
      -- Cianjur and Cidaun intentionally use separate locks so their purchases can stay separate.
      perform pg_advisory_xact_lock(hashtext(
        'combined:' || p_transaction_date::text || ':' ||
        v_kitchen_id::text || ':' || v_supplier_id::text || ':' || v_amount::text
      )::bigint);

      -- Keep the audit table authoritative if an imported transaction was later
      -- deleted (its transaction_id becomes NULL via ON DELETE SET NULL).
      -- Only same-source imported rows block; the other report source is separate.
      if exists (
        select 1
        from public.real_import_batch_rows prior_row
        join public.real_import_batches prior_batch on prior_batch.id = prior_row.batch_id
        where prior_batch.id <> v_batch_id
          and prior_batch.transaction_date = p_transaction_date
          and prior_row.kitchen_id = v_kitchen_id
          and prior_row.supplier_id = v_supplier_id
          and prior_row.amount = v_amount
          and prior_row.disposition = 'imported'
      ) then
        raise exception 'Duplikat terdeteksi pada baris %: tanggal, dapur, supplier Koperasi Arutala, dan nominal ini sudah ada di audit sumber yang sama.', v_row_number;
      end if;

      -- Refuse matching transactions already present. A matching row audited
      -- only under the other source is intentionally allowed.
      -- explicitly audited as the other source (Cianjur vs Cidaun).
      if exists (
        select 1
        from public.transactions t
        where t.transaction_date = p_transaction_date
          and t.kitchen_id = v_kitchen_id
          and t.flow_type = 'expense'
          and t.category = 'Supplier'
          and t.supplier_id = v_supplier_id
          and t.amount = v_amount

      ) then
        raise exception 'Duplikat terdeteksi pada baris %: tanggal, dapur, supplier Koperasi Arutala, dan nominal sudah ada. Baris ini tidak disimpan.', v_row_number;
      end if;
    end if;

    if v_disposition = 'import' then
      insert into public.transactions (
        transaction_date, kitchen_id, flow_type, category,
        amount, note, supplier_id, created_by
      ) values (
        p_transaction_date, v_kitchen_id, 'expense', 'Supplier',
        v_amount, left(coalesce(nullif(v_note,''),v_source_label), 500),
        v_supplier_id, v_user_id
      ) returning id into v_transaction_id;

      v_imported_count := v_imported_count + 1;
      v_imported_total := v_imported_total + v_amount;
    else
      v_transaction_id := null;
      v_excluded_count := v_excluded_count + 1;
      v_excluded_total := v_excluded_total + v_amount;
    end if;

    insert into public.real_import_batch_rows (
      batch_id, line_number, source_line_number, source_type,
      raw_line, kitchen_id, kitchen_name, supplier_id, amount, note,
      disposition, exclusion_reason, transaction_id
    ) values (
      v_batch_id, v_row_number, v_source_line_number, v_row_source_type,
      v_raw_line, v_kitchen_id, v_db_kitchen_name, v_supplier_id, v_amount,
      left(coalesce(nullif(v_note,''),v_source_label), 500),
      case when v_disposition = 'import' then 'imported' else 'excluded' end,
      case when v_disposition = 'import' then null else coalesce(v_exclusion_reason,'Dikecualikan saat verifikasi Admin.') end,
      v_transaction_id
    );
  end loop;

  update public.real_import_batches
  set imported_count = v_imported_count,
      excluded_count = v_excluded_count,
      imported_total_amount = v_imported_total,
      excluded_total_amount = v_excluded_total
  where id = v_batch_id;

  return jsonb_build_object(
    'batch_id', v_batch_id,
    'inserted_count', v_imported_count,
    'excluded_count', v_excluded_count,
    'total_amount', v_imported_total,
    'excluded_total_amount', v_excluded_total
  );
end;
$function$


CREATE OR REPLACE FUNCTION public.maker_bootstrap_admin(p_display_name text, p_login_identifier text, p_credential_hash text)
 RETURNS jsonb
 LANGUAGE sql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  select maker_private.bootstrap_admin(
    p_display_name,
    p_login_identifier,
    p_credential_hash
  );
$function$


CREATE OR REPLACE FUNCTION public.maker_clear_admin_login_failures()
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  update public.maker_credentials
  set failed_attempts = 0, locked_until = null, credential_updated_at = now()
  where login_identifier = 'admin@internal.com';
$function$


CREATE OR REPLACE FUNCTION public.maker_clear_kitchen_login_failures(p_kitchen_id uuid)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  select maker_private.clear_kitchen_login_failures(p_kitchen_id);
$function$


CREATE OR REPLACE FUNCTION public.maker_clear_login_failures(p_identifier_hash text, p_ip_fingerprint text)
 RETURNS void
 LANGUAGE sql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  select maker_private.clear_login_failures(
    p_identifier_hash,
    p_ip_fingerprint
  );
$function$


CREATE OR REPLACE FUNCTION public.maker_history_change_atomic(p_draft_id uuid, p_actor_user_id uuid, p_expected_version integer, p_event_type text, p_summary text, p_delta jsonb, p_next_snapshot jsonb, p_is_admin boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_draft public.maker_drafts%rowtype;
  v_next_version integer;
  v_previous_kpm text;
  v_next_kpm text;
  v_actor_name text;
begin
  if p_event_type not in ('REVISI','KEKURANGAN','TAMBAHAN') then
    return jsonb_build_object('ok',false,'reason','invalid_event_type');
  end if;

  select * into v_draft
  from public.maker_drafts
  where id=p_draft_id and deleted_at is null
  for update;

  if not found then
    return jsonb_build_object('ok',false,'reason','not_found');
  end if;
  if v_draft.version <> p_expected_version then
    return jsonb_build_object('ok',false,'reason','version_conflict','current_version',v_draft.version);
  end if;
  if not coalesce(p_is_admin,false)
     and now() >= v_draft.created_at + interval '24 hours' then
    return jsonb_build_object('ok',false,'reason','locked');
  end if;

  v_previous_kpm := v_draft.payload #>> '{transaction,kpm}';
  v_next_kpm := p_next_snapshot #>> '{transaction,kpm}';
  v_next_version := v_draft.version + 1;

  insert into public.maker_history (
    kitchen_id,actor_user_id,draft_id,event_type,summary,snapshot
  ) values (
    v_draft.kitchen_id,p_actor_user_id,v_draft.id,p_event_type,
    nullif(left(coalesce(p_summary,''),240),''),
    jsonb_build_object('version',v_next_version,'delta',p_delta,'payload',p_next_snapshot)
  );

  update public.maker_drafts
  set payload=p_next_snapshot,version=v_next_version,last_event_at=now(),updated_at=now()
  where id=v_draft.id
  returning * into v_draft;

  if coalesce(v_next_kpm,'') ~ '^[0-9]{1,9}$'
     and v_next_kpm is distinct from coalesce(v_previous_kpm,'') then
    select coalesce(nullif(trim(display_name),''),'Akuntan') into v_actor_name
    from public.maker_profiles where user_id=p_actor_user_id;

    perform public.maker_kpm_sync_daily(
      v_draft.kitchen_id,v_draft.transaction_date,v_next_kpm::integer,
      p_actor_user_id,coalesce(v_actor_name,'Akuntan'),'RIWAYAT','LATEST'
    );
  end if;

  return jsonb_build_object('ok',true,'history',to_jsonb(v_draft));
end;
$function$


CREATE OR REPLACE FUNCTION public.maker_history_create_atomic(p_kitchen_id uuid, p_actor_user_id uuid, p_title text, p_transaction_date date, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_draft public.maker_drafts%rowtype;
  v_kpm_text text;
  v_actor_name text;
begin
  insert into public.maker_drafts (
    kitchen_id,created_by,title,status,payload,transaction_date,version,last_event_at
  ) values (
    p_kitchen_id,p_actor_user_id,nullif(left(coalesce(p_title,''),160), ''),
    'ready',p_payload,p_transaction_date,1,now()
  )
  returning * into v_draft;

  insert into public.maker_history (
    kitchen_id,actor_user_id,draft_id,event_type,summary,snapshot
  ) values (
    p_kitchen_id,p_actor_user_id,v_draft.id,'NORMAL','Pencairan awal',
    jsonb_build_object('version',1,'payload',p_payload)
  );

  v_kpm_text := p_payload #>> '{transaction,kpm}';
  if coalesce(v_kpm_text,'') ~ '^[0-9]{1,9}$' then
    select coalesce(nullif(trim(display_name),''),'Akuntan') into v_actor_name
    from public.maker_profiles where user_id=p_actor_user_id;

    perform public.maker_kpm_sync_daily(
      p_kitchen_id,p_transaction_date,v_kpm_text::integer,p_actor_user_id,
      coalesce(v_actor_name,'Akuntan'),'PENCAIRAN','INITIAL'
    );
  end if;

  return jsonb_build_object('ok',true,'history',to_jsonb(v_draft));
end;
$function$


CREATE OR REPLACE FUNCTION public.maker_history_import_atomic(p_actor_user_id uuid, p_mode text, p_items jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_actor_role text;
  v_item jsonb;
  v_kitchen_id uuid;
  v_transaction_date date;
  v_title text;
  v_payload jsonb;
  v_draft public.maker_drafts%rowtype;
  v_deleted_at timestamptz := now();
  v_replaced_count integer := 0;
  v_created_count integer := 0;
  v_items_count integer := 0;
  v_unique_count integer := 0;
  v_created jsonb := '[]'::jsonb;
  v_conflicts jsonb := '[]'::jsonb;
begin
  if p_mode not in ('insert', 'replace') then
    raise exception 'Mode import tidak valid';
  end if;

  if jsonb_typeof(p_items) <> 'array' then
    raise exception 'Daftar import harus berupa array';
  end if;

  v_items_count := jsonb_array_length(p_items);
  if v_items_count < 1 or v_items_count > 100 then
    raise exception 'Import harus berisi 1 sampai 100 kelompok dapur/tanggal';
  end if;

  select role into v_actor_role
  from public.maker_profiles
  where user_id = p_actor_user_id and is_active = true;

  if v_actor_role is distinct from 'admin' then
    raise exception 'Hanya admin aktif yang dapat melakukan import Maker';
  end if;

  select count(*) into v_unique_count
  from (
    select (item->>'kitchen_id')::uuid as kitchen_id,
           (item->>'transaction_date')::date as transaction_date
    from jsonb_array_elements(p_items) as item
    group by 1, 2
  ) grouped_items;

  if v_unique_count <> v_items_count then
    raise exception 'Paste berisi kelompok dapur dan tanggal yang duplikat';
  end if;

  -- Validate the entire batch before taking any destructive action.
  for v_item in
    select value
    from jsonb_array_elements(p_items) as entries(value)
    order by value->>'kitchen_id', value->>'transaction_date'
  loop
    v_kitchen_id := (v_item->>'kitchen_id')::uuid;
    v_transaction_date := (v_item->>'transaction_date')::date;
    v_payload := v_item->'payload';
    v_title := left(coalesce(v_item->>'title', ''), 160);

    if jsonb_typeof(v_payload) <> 'object'
       or jsonb_typeof(v_payload->'transaction') <> 'object'
       or jsonb_typeof(v_payload->'transaction'->'rab') <> 'array'
       or jsonb_typeof(v_payload->'transaction'->'gas') <> 'array'
       or jsonb_typeof(v_payload->'transaction'->'operasional') <> 'array'
       or jsonb_typeof(v_payload->'transaction'->'pencairan_harian') <> 'array'
       or jsonb_typeof(v_payload->'transaction'->'lain_lain') <> 'array'
       or jsonb_typeof(v_payload->'transaction'->'arutala_lain_lain') <> 'array' then
      raise exception 'Snapshot transaksi tidak lengkap atau strukturnya tidak valid';
    end if;

    if v_payload->>'kitchenId' is distinct from v_kitchen_id::text
       or v_payload->>'transactionDate' is distinct from v_transaction_date::text
       or v_payload->'transaction'->>'date' is distinct from v_transaction_date::text then
      raise exception 'Identitas dapur atau tanggal snapshot tidak cocok';
    end if;

    if coalesce(btrim(v_payload->>'output'), '') = '' then
      raise exception 'Output snapshot tidak boleh kosong';
    end if;

    if not exists (
      select 1 from public.kitchens
      where id = v_kitchen_id and is_active = true
    ) then
      raise exception 'Dapur tidak ditemukan atau sudah nonaktif';
    end if;
  end loop;

  -- Serialize concurrent imports for the same kitchen/date in a stable order.
  for v_item in
    select value
    from jsonb_array_elements(p_items) as entries(value)
    order by value->>'kitchen_id', value->>'transaction_date'
  loop
    perform pg_advisory_xact_lock(
      hashtextextended((v_item->>'kitchen_id') || ':' || (v_item->>'transaction_date'), 0)
    );
  end loop;

  if p_mode = 'insert' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'kitchen_id', d.kitchen_id,
      'transaction_date', d.transaction_date
    )), '[]'::jsonb)
    into v_conflicts
    from public.maker_drafts d
    join (
      select (value->>'kitchen_id')::uuid as kitchen_id,
             (value->>'transaction_date')::date as transaction_date
      from jsonb_array_elements(p_items) as entries(value)
    ) incoming
      on incoming.kitchen_id = d.kitchen_id
     and incoming.transaction_date = d.transaction_date
    where d.deleted_at is null;

    if jsonb_array_length(v_conflicts) > 0 then
      return jsonb_build_object(
        'ok', false,
        'reason', 'already_exists',
        'conflicts', v_conflicts
      );
    end if;
  else
    update public.maker_drafts d
    set deleted_at = v_deleted_at,
        deleted_by = p_actor_user_id,
        updated_at = v_deleted_at
    where d.deleted_at is null
      and exists (
        select 1
        from jsonb_array_elements(p_items) as entries(value)
        where (entries.value->>'kitchen_id')::uuid = d.kitchen_id
          and (entries.value->>'transaction_date')::date = d.transaction_date
      );
    get diagnostics v_replaced_count = row_count;
  end if;

  -- Insert one clean snapshot and one NORMAL event per imported group.
  for v_item in
    select value
    from jsonb_array_elements(p_items) as entries(value)
    order by value->>'kitchen_id', value->>'transaction_date'
  loop
    v_kitchen_id := (v_item->>'kitchen_id')::uuid;
    v_transaction_date := (v_item->>'transaction_date')::date;
    v_payload := v_item->'payload';
    v_title := left(coalesce(v_item->>'title', ''), 160);

    insert into public.maker_drafts (
      kitchen_id, created_by, title, status, payload, transaction_date,
      version, last_event_at
    ) values (
      v_kitchen_id, p_actor_user_id,
      nullif(v_title, ''), 'ready', v_payload,
      v_transaction_date, 1, v_deleted_at
    )
    returning * into v_draft;

    insert into public.maker_history (
      kitchen_id, actor_user_id, draft_id, event_type, summary, snapshot
    ) values (
      v_kitchen_id, p_actor_user_id, v_draft.id,
      'NORMAL', 'Import snapshot final Maker-Pencairan',
      jsonb_build_object('version', 1, 'payload', v_payload)
    );

    v_created_count := v_created_count + 1;
    v_created := v_created || jsonb_build_array(jsonb_build_object(
      'id', v_draft.id,
      'kitchen_id', v_kitchen_id,
      'transaction_date', v_transaction_date
    ));
  end loop;

  return jsonb_build_object(
    'ok', true,
    'mode', p_mode,
    'created_count', v_created_count,
    'replaced_count', v_replaced_count,
    'created', v_created
  );
end;
$function$


CREATE OR REPLACE FUNCTION public.maker_history_kpm_batch_change_atomic(p_kitchen_id uuid, p_actor_user_id uuid, p_is_admin boolean, p_items jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  item jsonb;
  draft_row public.maker_drafts%rowtype;
  next_payload jsonb;
  next_transaction jsonb;
  next_version integer;
  changed_ids jsonb := '[]'::jsonb;
  item_count integer;
begin
  if jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) < 1
     or jsonb_array_length(p_items) > 100 then
    return jsonb_build_object('ok', false, 'reason', 'invalid_batch');
  end if;

  item_count := jsonb_array_length(p_items);
  if exists (
    select 1 from jsonb_array_elements(p_items) as x(item)
    group by (x.item->>'draft_id') having count(*) > 1
  ) then
    return jsonb_build_object('ok', false, 'reason', 'duplicate_batch_item');
  end if;

  -- Validate and lock every draft before making any changes.
  for item in select value from jsonb_array_elements(p_items)
  loop
    if coalesce(item->>'draft_id','') = ''
       or coalesce(item->>'expected_version','') !~ '^[0-9]+$'
       or coalesce(item->>'kpm','') !~ '^[0-9]{1,9}$' then
      return jsonb_build_object('ok', false, 'reason', 'invalid_batch_item');
    end if;

    select * into draft_row
    from public.maker_drafts
    where id = (item->>'draft_id')::uuid
      and kitchen_id = p_kitchen_id
      and deleted_at is null
    for update;

    if not found then return jsonb_build_object('ok', false, 'reason', 'not_found'); end if;
    if draft_row.version <> (item->>'expected_version')::integer then
      return jsonb_build_object('ok', false, 'reason', 'version_conflict');
    end if;
    if not coalesce(p_is_admin, false)
       and now() >= draft_row.created_at + interval '24 hours' then
      return jsonb_build_object('ok', false, 'reason', 'locked');
    end if;
  end loop;

  -- All rows passed validation; apply every revision in this transaction.
  for item in select value from jsonb_array_elements(p_items)
  loop
    select * into draft_row
    from public.maker_drafts
    where id = (item->>'draft_id')::uuid
      and kitchen_id = p_kitchen_id
      and deleted_at is null;

    next_payload := draft_row.payload;
    next_transaction := coalesce(next_payload->'transaction', '{}'::jsonb);
    next_transaction := jsonb_set(next_transaction, '{kpm}', to_jsonb(item->>'kpm'), true);
    next_payload := jsonb_set(next_payload, '{transaction}', next_transaction, true);
    next_version := draft_row.version + 1;

    insert into public.maker_history (
      kitchen_id, actor_user_id, draft_id, event_type, summary, snapshot
    ) values (
      draft_row.kitchen_id, p_actor_user_id, draft_row.id, 'REVISI',
      'Batch edit jumlah KPM',
      jsonb_build_object(
        'version', next_version,
        'delta', jsonb_build_object('transaction', jsonb_build_object('kpm', item->>'kpm')),
        'payload', next_payload
      )
    );

    update public.maker_drafts
    set payload = next_payload,
        version = next_version,
        last_event_at = now(),
        updated_at = now()
    where id = draft_row.id;

    changed_ids := changed_ids || jsonb_build_array(draft_row.id);
  end loop;

  return jsonb_build_object('ok', true, 'updated_count', item_count, 'draft_ids', changed_ids);
end;
$function$


CREATE OR REPLACE FUNCTION public.maker_kpm_daily_batch_clear(p_actor_user_id uuid, p_actor_name text, p_items jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  item jsonb;
  v_result jsonb;
  v_updated integer := 0;
begin
  if jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>100 then
    return jsonb_build_object('ok',false,'reason','invalid_batch');
  end if;

  for item in select value from jsonb_array_elements(p_items)
  loop
    if coalesce(item->>'kitchen_id','') !~* '^[0-9a-f-]{36}$'
       or coalesce(item->>'kpm_date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
      return jsonb_build_object('ok',false,'reason','invalid_item');
    end if;
    if (item->>'kpm_date')::date::text <> item->>'kpm_date' then
      return jsonb_build_object('ok',false,'reason','invalid_item');
    end if;

    v_result := public.maker_kpm_daily_clear(
      p_actor_user_id,p_actor_name,
      (item->>'kitchen_id')::uuid,(item->>'kpm_date')::date
    );
    if coalesce(v_result->>'ok','false') <> 'true' then
      return jsonb_build_object('ok',false,'reason','invalid_item');
    end if;
    if v_result->>'action' = 'CLEAR' then
      v_updated := v_updated + 1;
    end if;
  end loop;

  return jsonb_build_object('ok',true,'updated_count',v_updated);
end;
$function$


CREATE OR REPLACE FUNCTION public.maker_kpm_daily_batch_save(p_actor_user_id uuid, p_actor_name text, p_items jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  item jsonb;
  v_result jsonb;
  v_updated integer := 0;
  v_ids jsonb := '[]'::jsonb;
begin
  if jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>100 then
    return jsonb_build_object('ok',false,'reason','invalid_batch');
  end if;

  for item in select value from jsonb_array_elements(p_items)
  loop
    if coalesce(item->>'kitchen_id','') !~* '^[0-9a-f-]{36}$'
       or coalesce(item->>'kpm_date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
       or coalesce(item->>'jumlah_kpm','') !~ '^[0-9]{1,9}$' then
      return jsonb_build_object('ok',false,'reason','invalid_item');
    end if;
    if (item->>'kpm_date')::date::text <> item->>'kpm_date' then
      return jsonb_build_object('ok',false,'reason','invalid_item');
    end if;
    v_result := public.maker_kpm_sync_daily(
      (item->>'kitchen_id')::uuid,(item->>'kpm_date')::date,
      (item->>'jumlah_kpm')::integer,p_actor_user_id,p_actor_name,'RIWAYAT','LATEST'
    );
    if coalesce(v_result->>'ok','false') <> 'true' then
      return jsonb_build_object('ok',false,'reason','invalid_item');
    end if;
    if v_result->>'action' <> 'UNCHANGED' then
      v_updated := v_updated + 1;
      v_ids := v_ids || jsonb_build_array(v_result->>'id');
    end if;
  end loop;

  return jsonb_build_object('ok',true,'updated_count',v_updated,'ids',v_ids);
end;
$function$


CREATE OR REPLACE FUNCTION public.maker_kpm_daily_clear(p_actor_user_id uuid, p_actor_name text, p_kitchen_id uuid, p_kpm_date date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_row public.maker_kpm_daily%rowtype;
begin
  if p_actor_user_id is null or p_kitchen_id is null or p_kpm_date is null then
    return jsonb_build_object('ok',false,'reason','invalid_input');
  end if;
  if extract(isodow from p_kpm_date) not between 1 and 5 then
    return jsonb_build_object('ok',true,'action','UNCHANGED');
  end if;

  select * into v_row
  from public.maker_kpm_daily
  where kitchen_id=p_kitchen_id and kpm_date=p_kpm_date
  for update;

  if not found or v_row.is_cleared then
    return jsonb_build_object('ok',true,'action','UNCHANGED');
  end if;

  update public.maker_kpm_daily
  set is_cleared=true,latest_source='RIWAYAT',
      updated_by=p_actor_user_id,updated_at=now(),version=version+1
  where id=v_row.id;

  insert into public.maker_kpm_daily_history (
    kpm_id,kitchen_id,kpm_date,actor_user_id,actor_name,action,
    previous_value,next_value,source_type
  ) values (
    v_row.id,p_kitchen_id,p_kpm_date,p_actor_user_id,
    coalesce(nullif(trim(p_actor_name),''),'Akuntan'),'CLEAR',
    v_row.jumlah_kpm,null,'RIWAYAT'
  );

  return jsonb_build_object('ok',true,'action','CLEAR','id',v_row.id);
end;
$function$


CREATE OR REPLACE FUNCTION public.maker_kpm_sync_daily(p_kitchen_id uuid, p_kpm_date date, p_value integer, p_actor_user_id uuid, p_actor_name text, p_source text, p_mode text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_row public.maker_kpm_daily%rowtype;
  v_result jsonb;
  v_previous integer;
  v_actor_name text;
begin
  if p_kitchen_id is null or p_kpm_date is null or p_value is null
     or p_value < 0 or p_value > 999999999
     or p_source not in ('PENCAIRAN','RIWAYAT')
     or p_mode not in ('INITIAL','LATEST') then
    return jsonb_build_object('ok',false,'reason','invalid_input');
  end if;

  if extract(isodow from p_kpm_date) not between 1 and 5 then
    return jsonb_build_object('ok',true,'skipped','weekend');
  end if;

  v_actor_name := coalesce(nullif(trim(p_actor_name),''),'Akuntan');

  select * into v_row
  from public.maker_kpm_daily
  where kitchen_id=p_kitchen_id and kpm_date=p_kpm_date
  for update;

  if p_mode='INITIAL' then
    if not found then
      insert into public.maker_kpm_daily (
        kitchen_id,kpm_date,jumlah_kpm,initial_value,initial_source,latest_source,
        created_by,updated_by,is_cleared
      ) values (
        p_kitchen_id,p_kpm_date,p_value,p_value,'PENCAIRAN','PENCAIRAN',
        p_actor_user_id,p_actor_user_id,false
      )
      returning * into v_row;

      insert into public.maker_kpm_daily_history (
        kpm_id,kitchen_id,kpm_date,actor_user_id,actor_name,action,
        previous_value,next_value,source_type
      ) values (
        v_row.id,p_kitchen_id,p_kpm_date,p_actor_user_id,v_actor_name,'INPUT',
        null,p_value,'PENCAIRAN'
      );
      return jsonb_build_object('ok',true,'action','INPUT','id',v_row.id);
    end if;

    if v_row.is_cleared then
      update public.maker_kpm_daily
      set jumlah_kpm=p_value,initial_value=p_value,initial_source='PENCAIRAN',
          latest_source='PENCAIRAN',is_cleared=false,
          updated_by=p_actor_user_id,updated_at=now(),version=version+1
      where id=v_row.id
      returning * into v_row;

      insert into public.maker_kpm_daily_history (
        kpm_id,kitchen_id,kpm_date,actor_user_id,actor_name,action,
        previous_value,next_value,source_type
      ) values (
        v_row.id,p_kitchen_id,p_kpm_date,p_actor_user_id,v_actor_name,'INPUT',
        null,p_value,'PENCAIRAN'
      );
      return jsonb_build_object('ok',true,'action','INPUT','id',v_row.id);
    end if;

    if v_row.initial_value is null then
      update public.maker_kpm_daily
      set initial_value=p_value,initial_source='PENCAIRAN'
      where id=v_row.id
      returning * into v_row;

      insert into public.maker_kpm_daily_history (
        kpm_id,kitchen_id,kpm_date,actor_user_id,actor_name,action,
        previous_value,next_value,source_type
      ) values (
        v_row.id,p_kitchen_id,p_kpm_date,p_actor_user_id,v_actor_name,'DATA_AWAL',
        null,p_value,'PENCAIRAN'
      );
      return jsonb_build_object('ok',true,'action','DATA_AWAL','id',v_row.id);
    end if;

    return jsonb_build_object('ok',true,'action','UNCHANGED','id',v_row.id);
  end if;

  if not found then
    insert into public.maker_kpm_daily (
      kitchen_id,kpm_date,jumlah_kpm,initial_value,initial_source,latest_source,
      created_by,updated_by,is_cleared
    ) values (
      p_kitchen_id,p_kpm_date,p_value,null,null,'RIWAYAT',
      p_actor_user_id,p_actor_user_id,false
    )
    returning * into v_row;

    insert into public.maker_kpm_daily_history (
      kpm_id,kitchen_id,kpm_date,actor_user_id,actor_name,action,
      previous_value,next_value,source_type
    ) values (
      v_row.id,p_kitchen_id,p_kpm_date,p_actor_user_id,v_actor_name,'INPUT',
      null,p_value,'RIWAYAT'
    );
    return jsonb_build_object('ok',true,'action','INPUT','id',v_row.id);
  end if;

  if v_row.is_cleared then
    update public.maker_kpm_daily
    set jumlah_kpm=p_value,is_cleared=false,latest_source='RIWAYAT',
        updated_by=p_actor_user_id,updated_at=now(),version=version+1
    where id=v_row.id
    returning * into v_row;

    insert into public.maker_kpm_daily_history (
      kpm_id,kitchen_id,kpm_date,actor_user_id,actor_name,action,
      previous_value,next_value,source_type
    ) values (
      v_row.id,p_kitchen_id,p_kpm_date,p_actor_user_id,v_actor_name,'INPUT',
      null,p_value,'RIWAYAT'
    );
    return jsonb_build_object('ok',true,'action','INPUT','id',v_row.id);
  end if;

  v_previous := v_row.jumlah_kpm;
  if v_previous is distinct from p_value then
    update public.maker_kpm_daily
    set jumlah_kpm=p_value,latest_source='RIWAYAT',
        updated_by=p_actor_user_id,updated_at=now(),version=version+1
    where id=v_row.id
    returning * into v_row;

    insert into public.maker_kpm_daily_history (
      kpm_id,kitchen_id,kpm_date,actor_user_id,actor_name,action,
      previous_value,next_value,source_type
    ) values (
      v_row.id,p_kitchen_id,p_kpm_date,p_actor_user_id,v_actor_name,'REVISI',
      v_previous,p_value,'RIWAYAT'
    );
    return jsonb_build_object('ok',true,'action','REVISI','id',v_row.id);
  end if;

  return jsonb_build_object('ok',true,'action','UNCHANGED','id',v_row.id);
end;
$function$


CREATE OR REPLACE FUNCTION public.maker_ops_real_frequent_amounts(p_kitchen_id uuid, p_min_frequency integer DEFAULT 5)
 RETURNS TABLE(amount bigint, frequency bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select
    t.amount,
    count(*)::bigint as frequency
  from public.transactions as t
  where t.kitchen_id = p_kitchen_id
    and t.flow_type = 'ops_disbursement_real'
    and t.category = 'OPS'
  group by t.amount
  having count(*) >= greatest(coalesce(p_min_frequency, 5), 5)
  order by count(*) desc, t.amount desc
  limit 10;
$function$


CREATE OR REPLACE FUNCTION public.maker_register_admin_login_failure()
 RETURNS TABLE(is_locked boolean, attempts integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  v_attempts integer;
  v_locked_until timestamptz;
begin
  update public.maker_credentials
  set
    failed_attempts = case
      when locked_until is not null and locked_until <= now() then 1
      else failed_attempts + 1
    end,
    locked_until = case
      when (case
        when locked_until is not null and locked_until <= now() then 1
        else failed_attempts + 1
      end) >= 5 then now() + interval '15 minutes'
      else null
    end,
    credential_updated_at = now()
  where login_identifier = 'admin@internal.com'
  returning failed_attempts, locked_until into v_attempts, v_locked_until;

  if not found then
    raise exception 'Admin credential is not configured';
  end if;

  return query select coalesce(v_locked_until > now(), false), v_attempts;
end;
$function$


CREATE OR REPLACE FUNCTION public.maker_register_kitchen_login_failure(p_kitchen_id uuid)
 RETURNS TABLE(is_locked boolean, attempts integer)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  select * from maker_private.register_kitchen_login_failure(p_kitchen_id);
$function$


CREATE OR REPLACE FUNCTION public.maker_register_login_failure(p_identifier_hash text, p_ip_fingerprint text)
 RETURNS TABLE(is_locked boolean, attempts integer, retry_after timestamp with time zone)
 LANGUAGE sql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  select * from maker_private.register_login_failure(
    p_identifier_hash,
    p_ip_fingerprint
  );
$function$


CREATE OR REPLACE FUNCTION public.revise_maker_audit_amount(p_row_id uuid, p_revised_amount bigint, p_revision_note text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_role text;
  v_username text;
  v_original_amount bigint;
  v_current_revision bigint;
  v_disposition text;
  v_transaction_id uuid;
  v_previous_amount bigint;
  v_note text := btrim(coalesce(p_revision_note, ''));
  v_now timestamptz := now();
begin
  if v_user_id is null then
    raise exception 'Sesi login tidak valid.';
  end if;

  select p.role, p.username
    into v_role, v_username
  from public.profiles p
  where p.id = v_user_id;

  if v_role is distinct from 'admin' then
    raise exception 'Hanya Admin yang dapat merevisi nominal Audit Maker.';
  end if;

  if p_row_id is null then
    raise exception 'Baris Audit tidak valid.';
  end if;

  if p_revised_amount is null or p_revised_amount <= 0 then
    raise exception 'Nominal revisi harus lebih besar dari 0.';
  end if;

  if length(v_note) < 3 or length(v_note) > 500 then
    raise exception 'Catatan revisi wajib diisi (3–500 karakter).';
  end if;

  select r.amount, r.revised_amount, r.disposition, r.transaction_id
    into v_original_amount, v_current_revision, v_disposition, v_transaction_id
  from public.maker_import_batch_rows r
  where r.id = p_row_id
  for update;

  if not found then
    raise exception 'Data Audit Maker tidak ditemukan.';
  end if;

  if v_disposition <> 'excluded' or v_transaction_id is not null then
    raise exception 'Hanya baris berstatus Audit yang dapat direvisi melalui fitur ini.';
  end if;

  if v_original_amount is null or v_original_amount <= 0 then
    raise exception 'Nominal asli Maker tidak valid.';
  end if;

  v_previous_amount := coalesce(v_current_revision, v_original_amount);
  if p_revised_amount = v_previous_amount then
    raise exception 'Nominal revisi sama dengan nominal yang sedang berlaku.';
  end if;

  insert into public.maker_import_audit_revisions (
    maker_import_batch_row_id, original_amount, previous_amount,
    revised_amount, revision_note, actor_id, actor_username, actor_role,
    created_at
  ) values (
    p_row_id, v_original_amount, v_previous_amount,
    p_revised_amount, v_note, v_user_id,
    coalesce(nullif(btrim(v_username), ''), 'Admin'), 'admin', v_now
  );

  update public.maker_import_batch_rows
  set revised_amount = p_revised_amount,
      revised_by = v_user_id,
      revised_at = v_now,
      revision_note = v_note
  where id = p_row_id;

  return jsonb_build_object(
    'row_id', p_row_id,
    'original_amount', v_original_amount,
    'previous_amount', v_previous_amount,
    'revised_amount', p_revised_amount,
    'revised_at', v_now,
    'revised_by', coalesce(nullif(btrim(v_username), ''), 'Admin')
  );
end;
$function$


CREATE OR REPLACE FUNCTION public.save_koperasi_ops_real_transactions(p_content_hash text, p_transaction_date date, p_source_text text, p_rows jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare
 v_user_id uuid:=auth.uid();
 v_role text;
 v_batch_id uuid;
 v_row jsonb;
 v_line_number integer;
 v_kitchen_id uuid;
 v_kitchen_name text;
 v_db_kitchen_name text;
 v_source_type text;
 v_note text;
 v_amount bigint;
 v_transaction_id uuid;
 v_inserted_count integer:=0;
 v_total_amount bigint:=0;
 v_seen_keys text[]:=array[]::text[];
 v_row_key text;
 v_is_special boolean;
begin
 select p.role into v_role from public.profiles p where p.id=v_user_id;
 if v_user_id is null or v_role is distinct from 'koperasi' then
  raise exception using errcode='42501',message='Akses hanya untuk akun Koperasi.';
 end if;

 if p_content_hash is null or p_content_hash !~ '^[a-f0-9]{64}$'
  or p_transaction_date is null or nullif(btrim(p_source_text),'') is null
  or p_rows is null or jsonb_typeof(p_rows) is distinct from 'array'
  or jsonb_array_length(p_rows)=0 then
  raise exception 'Tanggal, identitas batch, dan daftar nominal OPS / Real wajib valid.';
 end if;

 perform pg_advisory_xact_lock(hashtext('koperasi_ops_real:'||v_user_id::text||':'||
  p_transaction_date::text||':'||p_content_hash)::bigint);

 if exists(select 1 from public.real_import_batches b
  where b.source_type='koperasi_ops_real' and b.content_hash=p_content_hash) then
  raise exception 'Pengiriman data OPS / Real yang sama sudah pernah disimpan.';
 end if;

 insert into public.real_import_batches(source_type,content_hash,transaction_date,source_text,created_by)
 values('koperasi_ops_real',p_content_hash,p_transaction_date,p_source_text,v_user_id)
 returning id into v_batch_id;

 for v_row in select value from jsonb_array_elements(p_rows) as t(value) loop
  v_line_number:=nullif(v_row->>'line_number','')::integer;
  v_kitchen_id:=nullif(v_row->>'kitchen_id','')::uuid;
  v_kitchen_name:=btrim(coalesce(v_row->>'kitchen_name',''));
  v_source_type:=coalesce(nullif(v_row->>'source_type',''),'umum');
  v_amount:=nullif(v_row->>'amount','')::bigint;

  if v_line_number is null or v_line_number<1 or v_kitchen_id is null
   or v_kitchen_name='' or v_amount is null or v_amount<=0
   or v_source_type not in ('umum','cianjur','cidaun') then
   raise exception 'Dapur, asal koperasi, atau nominal OPS / Real pada baris % tidak valid.',coalesce(v_line_number,0);
  end if;

  select k.name into v_db_kitchen_name from public.kitchens k
  where k.id=v_kitchen_id and k.is_active;

  if v_db_kitchen_name is null or lower(btrim(v_db_kitchen_name))<>lower(btrim(v_kitchen_name)) then
   raise exception 'Dapur pada baris % tidak cocok dengan data dapur aktif.',v_line_number;
  end if;

  v_is_special:=lower(btrim(v_db_kitchen_name)) in ('cisepat','kertajadi');

  if v_is_special and v_source_type='umum' then
   raise exception 'Asal Arutala wajib dipilih untuk dapur %.',v_db_kitchen_name;
  end if;
  if not v_is_special and v_source_type<>'umum' then
   raise exception 'Asal khusus hanya berlaku untuk Cisepat dan Kertajadi.';
  end if;

  v_row_key:=v_kitchen_id::text||':'||v_source_type;
  if v_row_key=any(v_seen_keys) then
   raise exception 'Asal koperasi yang sama muncul lebih dari sekali untuk dapur %.',v_db_kitchen_name;
  end if;
  v_seen_keys:=array_append(v_seen_keys,v_row_key);

  v_note:=case
   when v_source_type='cianjur' then 'Arutala Cianjur'
   when v_source_type='cidaun' then 'Arutala Cidaun'
   else ''
  end;

  -- Existing transactions from an earlier batch still block duplicate entry.
  -- Rows already inserted by this same batch are allowed for the other source.
  if exists(select 1 from public.transactions t
   where t.transaction_date=p_transaction_date and t.kitchen_id=v_kitchen_id
    and t.flow_type='expense' and t.category='OPS'
    and t.real_import_batch_id is distinct from v_batch_id) then
   raise exception 'OPS / Real untuk dapur % sudah tercatat pada tanggal ini. Periksa transaksi yang ada agar laporan tidak terhitung dua kali.',v_db_kitchen_name;
  end if;

  insert into public.transactions(transaction_date,kitchen_id,flow_type,category,account_id,supplier_id,
    amount,note,created_by,real_import_batch_id,real_import_line_number)
  values(p_transaction_date,v_kitchen_id,'expense','OPS',null,null,v_amount,v_note,
    v_user_id,v_batch_id,v_line_number) returning id into v_transaction_id;

  insert into public.koperasi_ops_real_batch_rows(batch_id,line_number,kitchen_id,kitchen_name,amount,note,disposition,transaction_id)
  values(v_batch_id,v_line_number,v_kitchen_id,v_db_kitchen_name,v_amount,v_note,'imported',v_transaction_id);

  v_inserted_count:=v_inserted_count+1;
  v_total_amount:=v_total_amount+v_amount;
 end loop;

 update public.real_import_batches set imported_count=v_inserted_count,imported_total_amount=v_total_amount
 where id=v_batch_id;

 return jsonb_build_object('batch_id',v_batch_id,'inserted_count',v_inserted_count,'total_amount',v_total_amount);
end;
$function$


CREATE OR REPLACE FUNCTION public.save_koperasi_real_transactions(p_content_hash text, p_transaction_date date, p_source_text text, p_rows jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare
  v_user_id uuid := auth.uid(); v_role text; v_supplier_id uuid; v_batch_id uuid;
  v_row jsonb; v_line_number integer; v_kitchen_id uuid; v_kitchen_name text;
  v_db_kitchen_name text; v_source_type text; v_amount bigint; v_note text;
  v_transaction_id uuid; v_inserted_count integer := 0; v_total_amount bigint := 0;
begin
  select p.role into v_role from public.profiles p where p.id = v_user_id;
  if v_user_id is null or v_role <> 'koperasi' then
    raise exception using errcode = '42501', message = 'Akses hanya untuk akun Koperasi.';
  end if;
  if p_content_hash is null or p_content_hash !~ '^[a-f0-9]{64}$'
    or p_transaction_date is null or nullif(btrim(p_source_text), '') is null
    or p_rows is null or jsonb_typeof(p_rows) is distinct from 'array'
    or jsonb_array_length(p_rows) = 0 then
    raise exception 'Tanggal, identitas batch, dan daftar nominal wajib valid.';
  end if;
  perform pg_advisory_xact_lock(hashtext('koperasi:' || p_transaction_date::text || ':' || p_content_hash)::bigint);
  if exists (select 1 from public.real_import_batches b where b.source_type = 'koperasi' and b.content_hash = p_content_hash) then
    raise exception 'Pengiriman data yang sama sudah pernah disimpan.';
  end if;
  select s.id into v_supplier_id from public.suppliers s
  where lower(btrim(s.name)) = 'koperasi arutala' and s.is_active
  order by s.created_at nulls last limit 1;
  if v_supplier_id is null then raise exception 'Supplier aktif Koperasi Arutala tidak ditemukan.'; end if;
  insert into public.real_import_batches (source_type, content_hash, transaction_date, source_text, created_by)
  values ('koperasi', p_content_hash, p_transaction_date, p_source_text, v_user_id) returning id into v_batch_id;
  for v_row in select value from jsonb_array_elements(p_rows) as t(value) loop
    v_line_number := nullif(v_row->>'line_number', '')::integer;
    v_kitchen_id := nullif(v_row->>'kitchen_id', '')::uuid;
    v_kitchen_name := btrim(coalesce(v_row->>'kitchen_name', ''));
    v_amount := nullif(v_row->>'amount', '')::bigint;
    v_source_type := coalesce(v_row->>'source_type', 'umum');
    if v_line_number is null or v_line_number < 1 or v_kitchen_id is null
      or v_amount is null or v_amount <= 0 or v_source_type not in ('umum', 'cianjur', 'cidaun') then
      raise exception 'Dapur, sumber, atau nominal pada baris % tidak valid.', coalesce(v_line_number, 0);
    end if;
    select k.name into v_db_kitchen_name from public.kitchens k where k.id = v_kitchen_id and k.is_active;
    if v_db_kitchen_name is null or lower(btrim(v_db_kitchen_name)) <> lower(btrim(v_kitchen_name)) then
      raise exception 'Dapur pada baris % tidak cocok dengan data dapur aktif.', v_line_number;
    end if;
    if lower(btrim(v_db_kitchen_name)) in ('cisepat', 'kertajadi') and v_source_type = 'umum' then
      raise exception 'Asal Arutala wajib dipilih untuk dapur %.', v_db_kitchen_name;
    end if;
    if lower(btrim(v_db_kitchen_name)) not in ('cisepat', 'kertajadi') and v_source_type <> 'umum' then
      raise exception 'Asal khusus hanya berlaku untuk Cisepat dan Kertajadi.';
    end if;
    v_note := case when v_source_type = 'cidaun' then 'Arutala Cidaun' else 'Arutala Cianjur' end;
    if exists (
      select 1 from public.real_import_batch_rows prior_row
      join public.real_import_batches prior_batch on prior_batch.id = prior_row.batch_id
      where prior_batch.transaction_date = p_transaction_date and prior_row.kitchen_id = v_kitchen_id
        and prior_row.supplier_id = v_supplier_id and prior_row.amount = v_amount
        and prior_row.source_type = v_source_type and prior_row.disposition = 'imported'
    ) then raise exception 'Duplikat: tanggal, dapur, asal koperasi, dan nominal yang sama sudah tercatat.'; end if;
    if exists (
      select 1 from public.transactions t
      where t.transaction_date = p_transaction_date and t.kitchen_id = v_kitchen_id
        and t.flow_type = 'expense' and t.category = 'Supplier' and t.supplier_id = v_supplier_id
        and t.amount = v_amount and coalesce(t.note, '') = v_note
    ) then raise exception 'Transaksi dengan tanggal, dapur, asal koperasi, dan nominal yang sama sudah ada.'; end if;
    insert into public.transactions (
      transaction_date, kitchen_id, flow_type, category, amount, note,
      supplier_id, created_by, real_import_batch_id, real_import_line_number
    ) values (
      p_transaction_date, v_kitchen_id, 'expense', 'Supplier', v_amount, v_note,
      v_supplier_id, v_user_id, v_batch_id, v_line_number
    ) returning id into v_transaction_id;
    insert into public.real_import_batch_rows (
      batch_id, line_number, source_line_number, source_type, raw_line,
      kitchen_id, kitchen_name, supplier_id, amount, note, disposition, transaction_id
    ) values (
      v_batch_id, v_line_number, v_line_number, v_source_type,
      v_db_kitchen_name || ' | ' || v_note || ' | ' || v_amount,
      v_kitchen_id, v_db_kitchen_name, v_supplier_id, v_amount, v_note, 'imported', v_transaction_id
    );
    v_inserted_count := v_inserted_count + 1; v_total_amount := v_total_amount + v_amount;
  end loop;
  update public.real_import_batches set imported_count = v_inserted_count,
    imported_total_amount = v_total_amount where id = v_batch_id;
  return jsonb_build_object('batch_id', v_batch_id, 'inserted_count', v_inserted_count, 'total_amount', v_total_amount);
end;
$function$


CREATE OR REPLACE FUNCTION public.set_kitchen_balance_entry_revision()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_action text;
  v_reason text;
  v_actor_id uuid;
  v_actor_name text;
begin
  if tg_op = 'INSERT' then
    v_action := 'created';
    v_reason := 'Pencatatan awal';
    v_actor_id := coalesce(auth.uid(), new.created_by);
    select p.username into v_actor_name from public.profiles p where p.id = v_actor_id;
    insert into public.kitchen_balance_entry_revisions (
      entry_id, kitchen_id, action, before_data, after_data, change_reason, actor_id, actor_name
    ) values (
      new.id, new.kitchen_id, v_action, null, to_jsonb(new), v_reason,
      v_actor_id, coalesce(nullif(btrim(v_actor_name), ''), 'Admin')
    );
    return new;
  end if;

  v_action := case
    when old.status <> 'cancelled' and new.status = 'cancelled' then 'cancelled'
    else 'updated'
  end;
  v_reason := btrim(coalesce(new.last_change_reason, 'Perubahan saldo'));
  v_actor_id := coalesce(auth.uid(), new.updated_by, new.created_by);
  select p.username into v_actor_name from public.profiles p where p.id = v_actor_id;

  insert into public.kitchen_balance_entry_revisions (
    entry_id, kitchen_id, action, before_data, after_data, change_reason, actor_id, actor_name
  ) values (
    new.id, new.kitchen_id, v_action, to_jsonb(old), to_jsonb(new), v_reason,
    v_actor_id, coalesce(nullif(btrim(v_actor_name), ''), 'Admin')
  );
  return new;
end;
$function$


CREATE OR REPLACE FUNCTION public.set_master_audit_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.created_at IS NULL THEN
      NEW.created_at := now();
    END IF;
    IF NEW.created_by IS NULL THEN
      NEW.created_by := auth.uid();
    END IF;
    IF NEW.updated_at IS NULL THEN
      NEW.updated_at := now();
    END IF;
    IF NEW.updated_by IS NULL THEN
      NEW.updated_by := auth.uid();
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.updated_at := now();
    NEW.updated_by := auth.uid();
  END IF;
  RETURN NEW;
END;
$function$


CREATE OR REPLACE FUNCTION public.sim_sppg_kpm_daily(p_kitchen_id uuid DEFAULT NULL::uuid, p_date_from date DEFAULT NULL::date, p_date_to date DEFAULT NULL::date)
 RETURNS TABLE(kitchen_id uuid, kitchen_name text, transaction_date date, jumlah_kpm bigint, updated_at timestamp with time zone)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'private'
AS $function$ select * from private.sim_sppg_kpm_daily(p_kitchen_id,p_date_from,p_date_to); $function$


CREATE OR REPLACE FUNCTION public.sim_sppg_kpm_latest()
 RETURNS TABLE(kitchen_id uuid, kitchen_name text, kpm_date date, jumlah_kpm bigint, updated_at timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare v_role text;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 select p.role into v_role from public.profiles p where p.id=auth.uid();
 if v_role is null or v_role not in ('admin','operator') then raise exception 'Insufficient role' using errcode='42501'; end if;
 return query
 select distinct on (k.id) k.id,k.name::text,r.kpm_date,r.jumlah_kpm::bigint,r.updated_at
 from public.kitchens k left join public.maker_kpm_daily r on r.kitchen_id=k.id
 where k.is_active=true order by k.id,r.kpm_date desc nulls last;
end; $function$


CREATE OR REPLACE FUNCTION public.touch_sim_sppg_kpm_version()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  update public.sim_sppg_kpm_version
  set updated_at = clock_timestamp()
  where id = 1;
end;
$function$


CREATE OR REPLACE FUNCTION public.track_sim_sppg_kpm_daily_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
  perform public.touch_sim_sppg_kpm_version();
  return null;
end;
$function$


CREATE OR REPLACE FUNCTION public.track_sim_sppg_kpm_draft_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  old_visible boolean := false;
  new_visible boolean := false;
begin
  if tg_op = 'INSERT' then
    new_visible := new.deleted_at is null
      and new.status = 'ready'
      and new.transaction_date is not null;

    if new_visible then
      perform public.touch_sim_sppg_kpm_version();
    end if;

    return new;
  elsif tg_op = 'DELETE' then
    old_visible := old.deleted_at is null
      and old.status = 'ready'
      and old.transaction_date is not null;

    if old_visible then
      perform public.touch_sim_sppg_kpm_version();
    end if;

    return old;
  end if;

  old_visible := old.deleted_at is null
    and old.status = 'ready'
    and old.transaction_date is not null;
  new_visible := new.deleted_at is null
    and new.status = 'ready'
    and new.transaction_date is not null;

  if (old_visible or new_visible)
    and (
      old.kitchen_id is distinct from new.kitchen_id
      or old.transaction_date is distinct from new.transaction_date
      or old.status is distinct from new.status
      or old.deleted_at is distinct from new.deleted_at
      or old.payload #>> '{transaction,kpm}' is distinct from new.payload #>> '{transaction,kpm}'
    )
  then
    perform public.touch_sim_sppg_kpm_version();
  end if;

  return new;
end;
$function$


CREATE OR REPLACE FUNCTION public.update_koperasi_ops_real_transaction(p_transaction_id uuid, p_amount bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare
 v_user_id uuid:=auth.uid();
 v_role text;
 v_batch_id uuid;
 v_line_number integer;
 v_transaction_date date;
 v_kitchen_id uuid;
 v_kitchen_name text;
 v_note text;
begin
 select p.role into v_role from public.profiles p where p.id=v_user_id;
 if v_user_id is null or v_role is distinct from 'koperasi' then
  raise exception using errcode='42501',message='Akses hanya untuk akun Koperasi.';
 end if;
 if p_transaction_id is null or p_amount is null or p_amount<=0 then
  raise exception 'ID transaksi dan nominal OPS / Real positif wajib diisi.';
 end if;

 select t.real_import_batch_id,t.real_import_line_number,t.transaction_date,t.kitchen_id,
  r.kitchen_name,r.note
 into v_batch_id,v_line_number,v_transaction_date,v_kitchen_id,v_kitchen_name,v_note
 from public.transactions t
 join public.real_import_batches b on b.id=t.real_import_batch_id
 join public.koperasi_ops_real_batch_rows r on r.transaction_id=t.id and r.batch_id=b.id
 where t.id=p_transaction_id and t.created_by=v_user_id and t.flow_type='expense' and t.category='OPS'
  and b.source_type='koperasi_ops_real' and b.created_by=v_user_id and r.disposition='imported'
 for update of t,b,r;

 if v_batch_id is null then
  raise exception using errcode='42501',message='Transaksi OPS / Real ini bukan milik akun Koperasi Anda.';
 end if;

 if exists(select 1 from public.transactions t where t.id<>p_transaction_id
  and t.transaction_date=v_transaction_date and t.kitchen_id=v_kitchen_id
  and t.flow_type='expense' and t.category='OPS'
  and t.real_import_batch_id is distinct from v_batch_id) then
  raise exception 'Ada transaksi OPS / Real lain untuk dapur % pada tanggal tersebut. Periksa agar tidak terjadi pencatatan ganda.',v_kitchen_name;
 end if;

 update public.transactions set amount=p_amount,note=v_note where id=p_transaction_id;
 update public.koperasi_ops_real_batch_rows set amount=p_amount
 where transaction_id=p_transaction_id and batch_id=v_batch_id
  and line_number=v_line_number and disposition='imported';

 update public.real_import_batches b set imported_total_amount=coalesce((
  select sum(r.amount) from public.koperasi_ops_real_batch_rows r
  where r.batch_id=v_batch_id and r.disposition='imported'
 ),0) where b.id=v_batch_id;

 return jsonb_build_object('updated',true,'transaction_id',p_transaction_id,'batch_id',v_batch_id);
end;
$function$


CREATE OR REPLACE FUNCTION public.update_koperasi_real_transaction(p_transaction_id uuid, p_amount bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
declare
  v_user_id uuid := auth.uid(); v_role text; v_batch_id uuid; v_line_number integer;
  v_note text; v_kitchen_name text;
begin
  select p.role into v_role from public.profiles p where p.id = v_user_id;
  if v_user_id is null or v_role <> 'koperasi' then
    raise exception using errcode = '42501', message = 'Akses hanya untuk akun Koperasi.';
  end if;
  if p_transaction_id is null or p_amount is null or p_amount <= 0 then
    raise exception 'ID transaksi dan nominal positif wajib diisi.';
  end if;
  select t.real_import_batch_id, t.real_import_line_number, r.note, r.kitchen_name
    into v_batch_id, v_line_number, v_note, v_kitchen_name
  from public.transactions t
  join public.real_import_batches b on b.id = t.real_import_batch_id
  join public.real_import_batch_rows r on r.transaction_id = t.id and r.batch_id = b.id
  where t.id = p_transaction_id and t.created_by = v_user_id
    and t.flow_type = 'expense' and t.category = 'Supplier'
    and b.source_type = 'koperasi' and b.created_by = v_user_id and r.disposition = 'imported';
  if v_batch_id is null then
    raise exception using errcode = '42501', message = 'Transaksi ini bukan transaksi Belanja Harian aktif milik akun Koperasi Anda.';
  end if;
  if exists (
    select 1 from public.real_import_batch_rows r
    join public.real_import_batches b on b.id = r.batch_id
    where b.transaction_date = (select transaction_date from public.transactions where id = p_transaction_id)
      and r.kitchen_id = (select kitchen_id from public.transactions where id = p_transaction_id)
      and r.supplier_id = (select supplier_id from public.transactions where id = p_transaction_id)
      and r.note = v_note and r.amount = p_amount and r.disposition = 'imported'
      and r.transaction_id <> p_transaction_id
  ) then raise exception 'Nominal yang sama untuk dapur dan asal koperasi ini sudah tercatat pada tanggal tersebut.'; end if;
  update public.transactions set amount = p_amount where id = p_transaction_id;
  update public.real_import_batch_rows set amount = p_amount,
    raw_line = v_kitchen_name || ' | ' || v_note || ' | ' || p_amount
  where transaction_id = p_transaction_id and batch_id = v_batch_id and line_number = v_line_number;
  update public.real_import_batches b set imported_total_amount = coalesce((
    select sum(r.amount) from public.real_import_batch_rows r
    where r.batch_id = v_batch_id and r.disposition = 'imported'
  ), 0) where b.id = v_batch_id;
  return jsonb_build_object('updated', true, 'transaction_id', p_transaction_id);
end;
$function$


CREATE OR REPLACE FUNCTION public.update_updated_at_column()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
    new.updated_at = now();
    return new;
end;
$function$


CREATE OR REPLACE FUNCTION public.validate_cihaur_operational_policy()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  kitchen_name text;
BEGIN
  IF new.flow_type IS DISTINCT FROM 'operational_disbursement'
     OR new.operational_type IS NULL THEN
    RETURN new;
  END IF;

  -- Do not block edits to unrelated fields on any legacy transaction.
  IF TG_OP = 'UPDATE' THEN
    IF new.flow_type IS NOT DISTINCT FROM old.flow_type
       AND new.kitchen_id IS NOT DISTINCT FROM old.kitchen_id
       AND new.transaction_date IS NOT DISTINCT FROM old.transaction_date
       AND new.operational_type IS NOT DISTINCT FROM old.operational_type THEN
      RETURN new;
    END IF;
  END IF;

  IF new.operational_type NOT IN (
    'relawan_salary',
    'pic_incentive'
  ) THEN
    RETURN new;
  END IF;

  SELECT name
  INTO kitchen_name
  FROM public.kitchens
  WHERE id = new.kitchen_id;

  IF lower(trim(coalesce(kitchen_name, ''))) = 'cihaur'
     AND new.transaction_date < DATE '2026-10-12' THEN
    RAISE EXCEPTION
      'Gaji Relawan dan Insentif PIC untuk Cihaur baru tersedia mulai 12 Oktober 2026';
  END IF;

  RETURN new;
END;
$function$


CREATE OR REPLACE FUNCTION public.validate_kitchen_account_rule_flow()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare kitchen_name text; account_name_value text; account_bank_value text; account_number_value text;
begin
  if new.flow_type = 'neutral' then
    select name into kitchen_name from public.kitchens where id = new.kitchen_id;
    if kitchen_name is null then raise exception 'Dapur mapping tidak ditemukan'; end if;
    if lower(trim(kitchen_name)) in ('sukaraja', 'cihaur') then
      select a.name, a.bank, regexp_replace(a.account_number, '\s', '', 'g')
      into account_name_value, account_bank_value, account_number_value
      from public.accounts a where a.id = new.account_id;
      if lower(trim(coalesce(account_name_value, ''))) <> 'koperasi arutala'
        or upper(trim(coalesce(account_bank_value, ''))) <> 'BRI'
        or coalesce(account_number_value, '') <> '010501010432568' then
        raise exception 'Mapping Neutral untuk dapur % harus menggunakan rekening Koperasi Arutala BRI', kitchen_name;
      end if;
    end if;
  end if;
  return new;
end;
$function$


CREATE OR REPLACE FUNCTION public.validate_kitchen_balance_entry()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_opening_date date;
begin
  if tg_op = 'UPDATE' then
    if old.kitchen_id <> new.kitchen_id then
      raise exception 'Dapur pada mutasi saldo tidak dapat diubah.';
    end if;
    if old.entry_type = 'opening_balance' and new.entry_date <> old.entry_date then
      raise exception 'Tanggal saldo awal tidak dapat diubah.';
    end if;
    if old.entry_type = 'opening_balance' and new.entry_type <> 'opening_balance' then
      raise exception 'Jenis saldo awal tidak dapat diubah.';
    end if;
    if old.entry_type = 'opening_balance' and new.status = 'cancelled' then
      raise exception 'Saldo awal tidak dapat dibatalkan. Koreksi nominalnya melalui Edit.';
    end if;
    if length(btrim(coalesce(new.last_change_reason, ''))) < 3 then
      raise exception 'Alasan perubahan wajib diisi minimal 3 karakter.';
    end if;
    new.updated_at := now();
    new.updated_by := auth.uid();
  end if;

  if new.entry_type = 'reconciliation' then
    if new.reconciliation_actual_balance < 0 or new.reconciliation_expected_balance < 0 then
      raise exception 'Saldo rekonsiliasi tidak boleh negatif.';
    end if;
    if new.amount <> new.reconciliation_actual_balance - new.reconciliation_expected_balance then
      raise exception 'Nilai penyesuaian harus sama dengan selisih saldo aktual dan saldo sistem.';
    end if;
  end if;

  if new.entry_type <> 'opening_balance' then
    select e.entry_date
      into v_opening_date
    from public.kitchen_balance_entries e
    where e.kitchen_id = new.kitchen_id
      and e.entry_type = 'opening_balance'
      and e.status = 'posted'
      and (tg_op <> 'UPDATE' or e.id <> new.id)
    order by e.entry_date
    limit 1;

    if v_opening_date is null then
      raise exception 'Saldo awal dapur harus dicatat terlebih dahulu.';
    end if;
    if new.entry_date < v_opening_date then
      raise exception 'Tanggal mutasi tidak boleh sebelum tanggal saldo awal.';
    end if;
  end if;

  return new;
end;
$function$


CREATE OR REPLACE FUNCTION public.validate_maker_import_source_amount()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_parts text[];
  v_amount_text text;
  v_amount_numeric numeric;
begin
  v_parts := string_to_array(coalesce(new.raw_line, ''), '·');
  if cardinality(v_parts) < 2 then
    raise exception 'Baris sumber % tidak memiliki pemisah nominal Maker.', new.line_number;
  end if;

  v_amount_text := btrim(v_parts[cardinality(v_parts)]);
  v_amount_text := regexp_replace(v_amount_text, '^Rp\s*', '', 'i');
  v_amount_text := regexp_replace(v_amount_text, '\s+', '', 'g');

  if v_amount_text !~ '^([0-9]+|[0-9]{1,3}(\.[0-9]{3})+)$' then
    raise exception 'Nominal pada teks sumber Maker baris % tidak valid.', new.line_number;
  end if;

  v_amount_numeric := replace(v_amount_text, '.', '')::numeric;
  if v_amount_numeric <= 0
    or v_amount_numeric > 9223372036854775807
    or new.amount is null
    or new.amount::numeric <> v_amount_numeric
  then
    raise exception 'Nominal payload berbeda dari nominal teks Maker pada baris %.', new.line_number;
  end if;

  return new;
end;
$function$


CREATE OR REPLACE FUNCTION public.validate_transaction_flow()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  kitchen_name text;
begin
  if new.flow_type = 'income' then
    if new.category <> 'RAB'
       or new.account_id is null
       or new.supplier_id is not null
       or nullif(trim(coalesce(new.destination_label, '')), '') is not null then
      raise exception 'Flow Pencairan / RAB tidak valid';
    end if;

  elsif new.flow_type = 'expense' then
    if new.category = 'Supplier' then
      if new.account_id is not null
         or new.supplier_id is null
         or nullif(trim(coalesce(new.destination_label, '')), '') is not null then
        raise exception 'Flow Real / RAB tidak valid';
      end if;
    elsif new.category = 'OPS' then
      if new.account_id is not null
         or new.supplier_id is not null
         or nullif(trim(coalesce(new.destination_label, '')), '') is not null then
        raise exception 'Flow OPS / Arutala Real tidak valid';
      end if;
    else
      raise exception 'Kategori flow expense tidak valid';
    end if;

  elsif new.flow_type = 'neutral' then
    if new.category not in ('GAS', 'LAIN_LAIN', 'OPS')
       or new.account_id is null
       or new.supplier_id is not null
       or nullif(trim(coalesce(new.destination_label, '')), '') is not null then
      raise exception 'Flow neutral tidak valid';
    end if;

    select name
    into kitchen_name
    from public.kitchens
    where id = new.kitchen_id;

    if kitchen_name is null then
      raise exception 'Dapur transaksi tidak ditemukan';
    end if;

    if new.category in ('GAS', 'OPS') and not exists (
      select 1
      from public.kitchen_account_rules kar
      where kar.kitchen_id = new.kitchen_id
        and kar.account_id = new.account_id
        and kar.flow_type = 'neutral'
    ) then
      raise exception 'Transaksi netral harus memakai rekening yang dimapping netral untuk dapur ini';
    end if;

    if new.category = 'LAIN_LAIN' and not exists (
      select 1
      from public.kitchen_account_rules kar
      join public.accounts a on a.id = kar.account_id
      where kar.kitchen_id = new.kitchen_id
        and kar.account_id = new.account_id
        and kar.flow_type in ('income', 'neutral')
        and upper(regexp_replace(btrim(a.bank), '\s+', ' ', 'g')) = 'BNI'
        and lower(regexp_replace(btrim(a.name), '\s+', ' ', 'g')) = 'koperasi arutala'
    ) then
      raise exception 'Lain-lain hanya boleh masuk ke rekening Koperasi Arutala BNI, Akuntan, atau Aslap';
    end if;

  elsif new.flow_type = 'ops_disbursement' then
    if new.category <> 'OPS'
       or new.account_id is not null
       or new.supplier_id is not null
       or nullif(trim(coalesce(new.destination_label, '')), '') is null then
      raise exception 'Flow OPS / Pencairan tidak valid';
    end if;

  elsif new.flow_type = 'ops_disbursement_real' then
    if new.category <> 'OPS'
       or new.account_id is not null
       or new.supplier_id is not null
       or nullif(trim(coalesce(new.destination_label, '')), '') is not null
       or new.operational_type is not null then
      raise exception 'Flow OPS / Pencairan Real tidak valid';
    end if;

  elsif new.flow_type = 'operational_disbursement' then
    if new.category <> 'OPERATIONAL'
       or new.operational_type is null
       or new.account_id is not null
       or new.supplier_id is not null
       or nullif(trim(coalesce(new.destination_label, '')), '') is not null
       or (
         new.note is not null
         and not (
           new.operational_type = 'relawan_salary'
           and new.note ~* '^GAJI SECURITY [0-9]+ HARI \([0-9]{1,2}(-[0-9]{1,2})? [A-Za-z]{3} [0-9]{4}(-[0-9]{1,2} [A-Za-z]{3} [0-9]{4})?\)$'
         )
         and new.operational_type is distinct from 'vehicle_rent'
       ) then
      raise exception 'Flow Pencairan Operasional tidak valid';
    end if;

  else
    raise exception 'Flow transaksi tidak dikenali';
  end if;

  return new;
end;
$function$


CREATE POLICY "accounts accountant income read assigned kitchen" ON public.accounts AS PERMISSIVE FOR SELECT TO authenticated USING (((account_category = 'supplier'::text) AND (EXISTS ( SELECT 1
   FROM kitchen_account_rules kar
  WHERE ((kar.account_id = accounts.id) AND (kar.flow_type = 'income'::text) AND maker_private.can_read_income_account(kar.account_id, kar.kitchen_id))))));
CREATE POLICY "accounts admin delete" ON public.accounts AS PERMISSIVE FOR DELETE TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "accounts admin update" ON public.accounts AS PERMISSIVE FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "accounts admin write" ON public.accounts AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "accounts select" ON public.accounts AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = ANY (ARRAY['admin'::text, 'operator'::text, 'viewer'::text]))))));
CREATE POLICY "bank_transactions delete" ON public.bank_transactions AS PERMISSIVE FOR DELETE TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = ANY (ARRAY['admin'::text, 'operator'::text]))))));
CREATE POLICY "bank_transactions insert" ON public.bank_transactions AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = ANY (ARRAY['admin'::text, 'operator'::text]))))));
CREATE POLICY "bank_transactions select" ON public.bank_transactions AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = ANY (ARRAY['admin'::text, 'operator'::text, 'viewer'::text]))))));
CREATE POLICY "bank_transactions update" ON public.bank_transactions AS PERMISSIVE FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = ANY (ARRAY['admin'::text, 'operator'::text])))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = ANY (ARRAY['admin'::text, 'operator'::text]))))));
CREATE POLICY "income suppliers accountant read assigned kitchen" ON public.income_suppliers AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM (accounts a
     JOIN kitchen_account_rules kar ON ((kar.account_id = a.id)))
  WHERE ((a.supplier_id = income_suppliers.id) AND (a.account_category = 'supplier'::text) AND (kar.flow_type = 'income'::text) AND maker_private.can_read_income_account(kar.account_id, kar.kitchen_id)))));
CREATE POLICY "income_suppliers admin delete" ON public.income_suppliers AS PERMISSIVE FOR DELETE TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "income_suppliers admin insert" ON public.income_suppliers AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "income_suppliers admin update" ON public.income_suppliers AS PERMISSIVE FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "income_suppliers select" ON public.income_suppliers AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = ANY (ARRAY['admin'::text, 'operator'::text, 'viewer'::text]))))));
CREATE POLICY "kitchen account rules accountant read assigned income" ON public.kitchen_account_rules AS PERMISSIVE FOR SELECT TO authenticated USING (((flow_type = 'income'::text) AND maker_private.can_read_income_account(account_id, kitchen_id)));
CREATE POLICY "kitchen balance entries admin insert" ON public.kitchen_balance_entries AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((created_by = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text))))));
CREATE POLICY "kitchen balance entries admin select" ON public.kitchen_balance_entries AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "kitchen balance entries admin update" ON public.kitchen_balance_entries AS PERMISSIVE FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "kitchen balance entry revisions admin select" ON public.kitchen_balance_entry_revisions AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "kitchen_account_rules admin delete" ON public.kitchen_account_rules AS PERMISSIVE FOR DELETE TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "kitchen_account_rules admin insert" ON public.kitchen_account_rules AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "kitchen_account_rules admin update" ON public.kitchen_account_rules AS PERMISSIVE FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "kitchen_account_rules select" ON public.kitchen_account_rules AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = ANY (ARRAY['admin'::text, 'operator'::text]))))));
CREATE POLICY "kitchen_supplier_rules admin delete" ON public.kitchen_supplier_rules AS PERMISSIVE FOR DELETE TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "kitchen_supplier_rules admin insert" ON public.kitchen_supplier_rules AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "kitchen_supplier_rules admin update" ON public.kitchen_supplier_rules AS PERMISSIVE FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "kitchen_supplier_rules select" ON public.kitchen_supplier_rules AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = ANY (ARRAY['admin'::text, 'operator'::text]))))));
CREATE POLICY "kitchen_vehicles admin operator delete" ON public.kitchen_vehicles AS PERMISSIVE FOR DELETE TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = ANY (ARRAY['admin'::text, 'operator'::text]))))));
CREATE POLICY "kitchen_vehicles admin operator insert" ON public.kitchen_vehicles AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = ANY (ARRAY['admin'::text, 'operator'::text]))))));
CREATE POLICY "kitchen_vehicles admin operator update" ON public.kitchen_vehicles AS PERMISSIVE FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = ANY (ARRAY['admin'::text, 'operator'::text])))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = ANY (ARRAY['admin'::text, 'operator'::text]))))));
CREATE POLICY "kitchen_vehicles select" ON public.kitchen_vehicles AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = ANY (ARRAY['admin'::text, 'operator'::text]))))));
CREATE POLICY "kitchens admin delete" ON public.kitchens AS PERMISSIVE FOR DELETE TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "kitchens admin insert" ON public.kitchens AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "kitchens admin update" ON public.kitchens AS PERMISSIVE FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "kitchens koperasi select" ON public.kitchens AS PERMISSIVE FOR SELECT TO authenticated USING ((is_active AND (EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'koperasi'::text))))));
CREATE POLICY "kitchens select" ON public.kitchens AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = ANY (ARRAY['admin'::text, 'operator'::text]))))));
CREATE POLICY "maker import audit revisions admin select" ON public.maker_import_audit_revisions AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "maker import batches admin select" ON public.maker_import_batches AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "maker import rows admin select" ON public.maker_import_batch_rows AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "operational account rules admin delete" ON public.kitchen_operational_account_rules AS PERMISSIVE FOR DELETE TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "operational account rules admin insert" ON public.kitchen_operational_account_rules AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "operational account rules admin select" ON public.kitchen_operational_account_rules AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "operational account rules admin update" ON public.kitchen_operational_account_rules AS PERMISSIVE FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "profiles select own" ON public.profiles AS PERMISSIVE FOR SELECT TO authenticated USING ((id = ( SELECT auth.uid() AS uid)));
CREATE POLICY "suppliers admin delete" ON public.suppliers AS PERMISSIVE FOR DELETE TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "suppliers admin insert" ON public.suppliers AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "suppliers admin update" ON public.suppliers AS PERMISSIVE FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "suppliers koperasi select" ON public.suppliers AS PERMISSIVE FOR SELECT TO authenticated USING (((lower(btrim(name)) = 'koperasi arutala'::text) AND is_active AND (EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'koperasi'::text))))));
CREATE POLICY "suppliers select" ON public.suppliers AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = ANY (ARRAY['admin'::text, 'operator'::text]))))));
CREATE POLICY "transactions admin delete" ON public.transactions AS PERMISSIVE FOR DELETE TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "transactions admin insert" ON public.transactions AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "transactions admin update" ON public.transactions AS PERMISSIVE FOR UPDATE TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'admin'::text)))));
CREATE POLICY "transactions operator delete ops disbursement real" ON public.transactions AS PERMISSIVE FOR DELETE TO authenticated USING (((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'operator'::text)))) AND (flow_type = 'ops_disbursement_real'::text) AND (category = 'OPS'::text) AND (kitchen_id IS NOT NULL) AND (account_id IS NULL) AND (supplier_id IS NULL) AND (destination_label IS NULL) AND (operational_type IS NULL)));
CREATE POLICY "transactions operator insert ops disbursement real" ON public.transactions AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'operator'::text)))) AND (flow_type = 'ops_disbursement_real'::text) AND (category = 'OPS'::text) AND (kitchen_id IS NOT NULL) AND (account_id IS NULL) AND (supplier_id IS NULL) AND (destination_label IS NULL) AND (operational_type IS NULL) AND (created_by = ( SELECT auth.uid() AS uid))));
CREATE POLICY "transactions operator update ops disbursement real" ON public.transactions AS PERMISSIVE FOR UPDATE TO authenticated USING (((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'operator'::text)))) AND (flow_type = 'ops_disbursement_real'::text) AND (category = 'OPS'::text) AND (kitchen_id IS NOT NULL) AND (account_id IS NULL) AND (supplier_id IS NULL) AND (destination_label IS NULL) AND (operational_type IS NULL))) WITH CHECK (((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = 'operator'::text)))) AND (flow_type = 'ops_disbursement_real'::text) AND (category = 'OPS'::text) AND (kitchen_id IS NOT NULL) AND (account_id IS NULL) AND (supplier_id IS NULL) AND (destination_label IS NULL) AND (operational_type IS NULL)));
CREATE POLICY "transactions select" ON public.transactions AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND ((p.role = ANY (ARRAY['admin'::text, 'operator'::text, 'viewer'::text])) OR ((p.role = 'koperasi'::text) AND (transactions.created_by = ( SELECT auth.uid() AS uid)) AND (transactions.real_import_batch_id IS NOT NULL) AND (EXISTS ( SELECT 1
           FROM real_import_batches b
          WHERE ((b.id = transactions.real_import_batch_id) AND (b.created_by = ( SELECT auth.uid() AS uid)) AND (b.source_type = ANY (ARRAY['koperasi'::text, 'koperasi_ops_real'::text])))))))))));
CREATE POLICY kitchen_salary_allocations_admin_all ON public.kitchen_salary_allocations AS PERMISSIVE FOR ALL TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (profiles.role = 'admin'::text))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = ( SELECT auth.uid() AS uid)) AND (profiles.role = 'admin'::text)))));
CREATE POLICY koperasi_ops_real_rows_select ON public.koperasi_ops_real_batch_rows AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND ((p.role = 'admin'::text) OR ((p.role = 'koperasi'::text) AND (EXISTS ( SELECT 1
           FROM real_import_batches b
          WHERE ((b.id = koperasi_ops_real_batch_rows.batch_id) AND (b.source_type = 'koperasi_ops_real'::text) AND (b.created_by = ( SELECT auth.uid() AS uid)))))))))));
CREATE POLICY maker_master_data_version_read ON public.maker_master_data_version AS PERMISSIVE FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY real_import_batches_select ON public.real_import_batches AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND ((p.role = 'admin'::text) OR ((p.role = 'koperasi'::text) AND (real_import_batches.created_by = ( SELECT auth.uid() AS uid)) AND (real_import_batches.source_type = ANY (ARRAY['koperasi'::text, 'koperasi_ops_real'::text]))))))));
CREATE POLICY real_import_rows_select ON public.real_import_batch_rows AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND ((p.role = 'admin'::text) OR ((p.role = 'koperasi'::text) AND (EXISTS ( SELECT 1
           FROM real_import_batches b
          WHERE ((b.id = real_import_batch_rows.batch_id) AND (b.source_type = 'koperasi'::text) AND (b.created_by = ( SELECT auth.uid() AS uid)))))))))));
CREATE POLICY sim_sppg_kpm_version_read ON public.sim_sppg_kpm_version AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = ( SELECT auth.uid() AS uid)) AND (p.role = ANY (ARRAY['admin'::text, 'operator'::text, 'viewer'::text]))))));
CREATE TRIGGER accounts_set_master_audit_fields BEFORE INSERT OR UPDATE ON accounts FOR EACH ROW EXECUTE FUNCTION set_master_audit_fields();
CREATE TRIGGER bump_maker_master_data_version AFTER INSERT OR DELETE OR UPDATE ON accounts FOR EACH STATEMENT EXECUTE FUNCTION bump_maker_master_data_version();
CREATE TRIGGER bump_maker_master_data_version AFTER INSERT OR DELETE OR UPDATE ON income_suppliers FOR EACH STATEMENT EXECUTE FUNCTION bump_maker_master_data_version();
CREATE TRIGGER bump_maker_master_data_version AFTER INSERT OR DELETE OR UPDATE ON kitchen_account_rules FOR EACH STATEMENT EXECUTE FUNCTION bump_maker_master_data_version();
CREATE TRIGGER bump_maker_master_data_version AFTER INSERT OR DELETE OR UPDATE ON kitchen_operational_account_rules FOR EACH STATEMENT EXECUTE FUNCTION bump_maker_master_data_version();
CREATE TRIGGER bump_maker_master_data_version AFTER INSERT OR DELETE OR UPDATE ON kitchen_supplier_rules FOR EACH STATEMENT EXECUTE FUNCTION bump_maker_master_data_version();
CREATE TRIGGER bump_maker_master_data_version AFTER INSERT OR DELETE OR UPDATE ON kitchens FOR EACH STATEMENT EXECUTE FUNCTION bump_maker_master_data_version();
CREATE TRIGGER bump_maker_master_data_version AFTER INSERT OR DELETE OR UPDATE ON suppliers FOR EACH STATEMENT EXECUTE FUNCTION bump_maker_master_data_version();
CREATE TRIGGER income_suppliers_set_master_audit_fields BEFORE INSERT OR UPDATE ON income_suppliers FOR EACH ROW EXECUTE FUNCTION set_master_audit_fields();
CREATE TRIGGER kitchen_account_rules_validate_flow BEFORE INSERT OR UPDATE ON kitchen_account_rules FOR EACH ROW EXECUTE FUNCTION validate_kitchen_account_rule_flow();
CREATE TRIGGER kitchen_balance_entry_revision AFTER INSERT OR UPDATE ON kitchen_balance_entries FOR EACH ROW EXECUTE FUNCTION set_kitchen_balance_entry_revision();
CREATE TRIGGER kitchen_balance_entry_validate BEFORE INSERT OR UPDATE ON kitchen_balance_entries FOR EACH ROW EXECUTE FUNCTION validate_kitchen_balance_entry();
CREATE TRIGGER kitchen_vehicles_set_master_audit_fields BEFORE INSERT OR UPDATE ON kitchen_vehicles FOR EACH ROW EXECUTE FUNCTION set_master_audit_fields();
CREATE TRIGGER kitchens_ensure_shared_vehicle_rent_mapping AFTER INSERT ON kitchens FOR EACH ROW EXECUTE FUNCTION ensure_shared_vehicle_rent_mapping();
CREATE TRIGGER kitchens_set_master_audit_fields BEFORE INSERT OR UPDATE ON kitchens FOR EACH ROW EXECUTE FUNCTION set_master_audit_fields();
CREATE TRIGGER maker_history_capture_actor_name BEFORE INSERT ON maker_history FOR EACH ROW EXECUTE FUNCTION private.capture_maker_history_actor_name();
CREATE TRIGGER maker_history_snapshot_actor_name BEFORE INSERT ON maker_history FOR EACH ROW EXECUTE FUNCTION private.snapshot_maker_history_actor_name();
CREATE TRIGGER maker_import_batch_rows_validate_source_amount BEFORE INSERT OR UPDATE OF raw_line, amount ON maker_import_batch_rows FOR EACH ROW EXECUTE FUNCTION validate_maker_import_source_amount();
CREATE TRIGGER track_sim_sppg_kpm_daily_change AFTER INSERT OR DELETE OR UPDATE ON maker_kpm_daily FOR EACH STATEMENT EXECUTE FUNCTION track_sim_sppg_kpm_daily_change();
CREATE TRIGGER track_sim_sppg_kpm_draft_change AFTER INSERT OR DELETE OR UPDATE ON maker_drafts FOR EACH ROW EXECUTE FUNCTION track_sim_sppg_kpm_draft_change();
CREATE TRIGGER transactions_ops_real_audit BEFORE INSERT OR DELETE OR UPDATE ON transactions FOR EACH ROW EXECUTE FUNCTION private.capture_ops_real_audit();
CREATE TRIGGER transactions_validate_cihaur_operational_policy BEFORE INSERT OR UPDATE ON transactions FOR EACH ROW EXECUTE FUNCTION validate_cihaur_operational_policy();
CREATE TRIGGER transactions_validate_flow BEFORE INSERT OR UPDATE ON transactions FOR EACH ROW EXECUTE FUNCTION validate_transaction_flow();
CREATE TRIGGER trg_bank_transactions_updated_at BEFORE UPDATE ON bank_transactions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bank_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.income_suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kitchen_account_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kitchen_balance_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kitchen_balance_entry_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kitchen_operational_account_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kitchen_salary_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kitchen_supplier_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kitchen_vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kitchens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.koperasi_ops_real_batch_rows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maker_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maker_bootstrap_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maker_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maker_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maker_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maker_import_audit_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maker_import_batch_rows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maker_import_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maker_kitchen_login_locks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maker_kpm_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maker_kpm_daily_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maker_login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maker_master_data_version ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maker_ops_real ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maker_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maker_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maker_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ops_real_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.real_import_batch_rows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.real_import_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sim_sppg_kpm_version ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
