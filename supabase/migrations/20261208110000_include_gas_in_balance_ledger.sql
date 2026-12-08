-- Include GAS transactions and every unlinked Maker audit row in balance deductions.
-- Unrecognized audit types are aggregated into one hidden daily event.
create or replace view public.kitchen_balance_ledger
with (security_invoker = true)
as
 WITH transaction_source_rows AS (
         SELECT t.kitchen_id,
            t.transaction_date AS event_date,
                CASE
                    WHEN t.flow_type = 'income'::text AND t.category = 'RAB'::text THEN 'rab_payout'::text
                    WHEN t.flow_type = 'neutral'::text AND t.category = 'GAS'::text THEN 'gas'::text
                    WHEN t.flow_type = 'neutral'::text AND t.category = 'OPS'::text AND lower(regexp_replace(btrim(COALESCE(a.name, ''::text)), '\s+'::text, ' '::text, 'g'::text)) = 'koperasi arutala'::text THEN 'ops_arutala'::text
                    WHEN t.flow_type = 'ops_disbursement'::text AND t.category = 'OPS'::text THEN 'ops_pencairan'::text
                    WHEN t.flow_type = 'operational_disbursement'::text AND t.operational_type = 'sppg_rent'::text THEN 'sppg_incentive'::text
                    WHEN t.flow_type = 'operational_disbursement'::text AND t.operational_type = 'pic_incentive'::text THEN 'pic_incentive'::text
                    WHEN t.flow_type = 'operational_disbursement'::text AND t.operational_type = 'relawan_salary'::text THEN 'relawan_salary'::text
                    ELSE NULL::text
                END AS group_key,
            t.amount,
            t.flow_type AS source_flow_type
           FROM transactions t
             LEFT JOIN accounts a ON a.id = t.account_id
          WHERE t.kitchen_id IS NOT NULL AND (t.flow_type = 'income'::text AND t.category = 'RAB'::text OR t.flow_type = 'neutral'::text AND t.category = 'GAS'::text OR t.flow_type = 'neutral'::text AND t.category = 'OPS'::text AND lower(regexp_replace(btrim(COALESCE(a.name, ''::text)), '\s+'::text, ' '::text, 'g'::text)) = 'koperasi arutala'::text OR t.flow_type = 'ops_disbursement'::text AND t.category = 'OPS'::text OR t.flow_type = 'operational_disbursement'::text AND (t.operational_type = ANY (ARRAY['sppg_rent'::text, 'pic_incentive'::text, 'relawan_salary'::text])))
        ), audit_source_rows AS (
         SELECT b.kitchen_id,
            b.transaction_date AS event_date,
                COALESCE(CASE
                    WHEN r.flow_type = 'income'::text AND r.category = 'RAB'::text OR r.maker_kind = 'rab'::text THEN 'rab_payout'::text
                    WHEN r.flow_type = 'neutral'::text AND r.category = 'GAS'::text OR r.maker_kind = 'gas'::text THEN 'gas'::text
                    WHEN r.flow_type = 'neutral'::text AND r.category = 'OPS'::text AND lower(regexp_replace(btrim(COALESCE(a.name, ''::text)), '\\s+'::text, ' '::text, 'g'::text)) = 'koperasi arutala'::text THEN 'ops_arutala'::text
                    WHEN r.flow_type = 'ops_disbursement'::text AND r.category = 'OPS'::text OR r.maker_kind = 'ops_harian'::text THEN 'ops_pencairan'::text
                    WHEN r.flow_type = 'operational_disbursement'::text AND r.operational_type = 'sppg_rent'::text OR r.maker_kind = 'sppg_rent'::text THEN 'sppg_incentive'::text
                    WHEN r.flow_type = 'operational_disbursement'::text AND r.operational_type = 'pic_incentive'::text OR (r.maker_kind = ANY (ARRAY['pic_school'::text, 'pic_posyandu'::text, 'combined_pic_incentive'::text])) THEN 'pic_incentive'::text
                    WHEN r.flow_type = 'operational_disbursement'::text AND r.operational_type = 'relawan_salary'::text OR (r.maker_kind = ANY (ARRAY['relawan_salary'::text, 'security_salary'::text])) THEN 'relawan_salary'::text
                    ELSE NULL::text
                END, 'audit_hidden'::text) AS group_key,
            COALESCE(r.revised_amount, r.amount) AS amount,
            r.flow_type AS source_flow_type
           FROM maker_import_batch_rows r
             JOIN maker_import_batches b ON b.id = r.batch_id
             LEFT JOIN accounts a ON a.id = r.account_id
          WHERE r.transaction_id IS NULL AND COALESCE(r.revised_amount, r.amount) > 0
        ), all_automatic_rows AS (
         SELECT transaction_source_rows.kitchen_id,
            transaction_source_rows.event_date,
            transaction_source_rows.group_key,
            transaction_source_rows.amount,
            transaction_source_rows.source_flow_type
           FROM transaction_source_rows
          WHERE transaction_source_rows.group_key IS NOT NULL
        UNION ALL
         SELECT audit_source_rows.kitchen_id,
            audit_source_rows.event_date,
            audit_source_rows.group_key,
            audit_source_rows.amount,
            audit_source_rows.source_flow_type
           FROM audit_source_rows
          WHERE audit_source_rows.group_key IS NOT NULL
        ), daily_automatic_events AS (
         SELECT (((('auto:'::text || r.kitchen_id::text) || ':'::text) || r.event_date::text) || ':'::text) || r.group_key AS event_id,
            NULL::uuid AS entry_id,
            r.kitchen_id,
            r.event_date,
            (r.event_date::timestamp without time zone AT TIME ZONE 'Asia/Jakarta'::text) AS event_at,
                CASE
                    WHEN r.group_key = 'rab_payout'::text THEN 'auto_rab_payout'::text
                    WHEN r.group_key = 'gas'::text THEN 'auto_gas'::text
                    WHEN r.group_key = 'ops_arutala'::text THEN 'auto_ops_arutala'::text
                    WHEN r.group_key = 'ops_pencairan'::text THEN 'auto_ops_pencairan'::text
                    WHEN r.group_key = 'sppg_incentive'::text THEN 'auto_sppg_incentive'::text
                    WHEN r.group_key = 'pic_incentive'::text THEN 'auto_pic_incentive'::text
                    WHEN r.group_key = 'relawan_salary'::text THEN 'auto_relawan_salary'::text
                    WHEN r.group_key = 'audit_hidden'::text THEN 'auto_audit_hidden'::text
                    ELSE 'auto_audit_hidden'::text
                END AS event_type,
            'Akumulasi transaksi harian'::text AS description,
            NULL::text AS note,
            sum(r.amount)::bigint AS amount,
            - sum(r.amount)::bigint AS signed_amount,
            'posted'::text AS status,
            'dashboard'::text AS source_type,
            'Otomatis · Dashboard / Import / Audit'::text AS source_label,
            false AS editable,
            NULL::uuid AS actor_id,
                CASE
                    WHEN r.group_key = 'ops_arutala'::text THEN 'neutral'::text
                    WHEN r.group_key = 'gas'::text THEN 'neutral'::text
                    WHEN r.group_key = 'ops_pencairan'::text THEN 'ops_disbursement'::text
                    WHEN r.group_key = 'audit_hidden'::text THEN NULL::text
                    ELSE 'operational_disbursement'::text
                END AS source_flow_type,
                CASE
                    WHEN r.group_key = 'rab_payout'::text THEN 'RAB'::text
                    WHEN r.group_key = ANY (ARRAY['ops_arutala'::text, 'ops_pencairan'::text]) THEN 'OPS'::text
                    WHEN r.group_key = 'gas'::text THEN 'GAS'::text
                    WHEN r.group_key = 'audit_hidden'::text THEN 'AUDIT'::text
                    ELSE 'OPERATIONAL'::text
                END AS source_category,
            NULL::bigint AS expected_balance,
            NULL::bigint AS actual_balance,
            NULL::text AS reconciliation_source,
            NULL::text AS balance_basis,
            NULL::date AS balance_as_of_date,
            NULL::bigint AS balance_input_amount,
                CASE
                    WHEN r.group_key = 'rab_payout'::text THEN 10
                    WHEN r.group_key = 'ops_arutala'::text THEN 20
                    WHEN r.group_key = 'gas'::text THEN 25
                    WHEN r.group_key = 'ops_pencairan'::text THEN 30
                    WHEN r.group_key = 'sppg_incentive'::text THEN 50
                    WHEN r.group_key = 'pic_incentive'::text THEN 60
                    WHEN r.group_key = 'audit_hidden'::text THEN 40
                    ELSE 60
                END AS event_order
           FROM all_automatic_rows r
          GROUP BY r.kitchen_id, r.event_date, r.group_key
        ), opening_dates AS (
         SELECT e_1.kitchen_id,
            e_1.entry_date AS balance_as_of_date,
            e_1.balance_basis,
            e_1.entry_date AS opening_date
           FROM kitchen_balance_entries e_1
          WHERE e_1.entry_type = 'opening_balance'::text AND e_1.status = 'posted'::text
        ), manual_events AS (
         SELECT 'manual:'::text || e_1.id::text AS event_id,
            e_1.id AS entry_id,
            e_1.kitchen_id,
                CASE
                    WHEN e_1.entry_type = 'opening_balance'::text THEN o.opening_date
                    ELSE e_1.entry_date
                END AS event_date,
                CASE
                    WHEN e_1.entry_type = 'opening_balance'::text THEN (o.opening_date::timestamp without time zone AT TIME ZONE 'Asia/Jakarta'::text)
                    ELSE e_1.created_at
                END AS event_at,
            e_1.entry_type AS event_type,
            e_1.description,
            e_1.note,
                CASE
                    WHEN e_1.entry_type = 'opening_balance'::text AND e_1.balance_basis = 'remaining_balance'::text THEN e_1.amount::numeric + COALESCE(( SELECT sum(- d.signed_amount) AS sum
                       FROM daily_automatic_events d
                      WHERE d.kitchen_id = e_1.kitchen_id AND d.event_date = e_1.entry_date AND d.signed_amount < 0), 0::numeric)
                    ELSE abs(e_1.amount)::numeric
                END::bigint AS amount,
                CASE
                    WHEN e_1.entry_type = 'opening_balance'::text AND e_1.balance_basis = 'remaining_balance'::text THEN e_1.amount::numeric + COALESCE(( SELECT sum(- d.signed_amount) AS sum
                       FROM daily_automatic_events d
                      WHERE d.kitchen_id = e_1.kitchen_id AND d.event_date = e_1.entry_date AND d.signed_amount < 0), 0::numeric)
                    ELSE e_1.amount::numeric
                END::bigint AS signed_amount,
            e_1.status,
            'manual'::text AS source_type,
                CASE
                    WHEN e_1.entry_type = 'opening_balance'::text AND e_1.balance_basis = 'remaining_balance'::text THEN 'Saldo Sisa (dihitung)'::text
                    WHEN e_1.entry_type = 'opening_balance'::text THEN 'Saldo Awal'::text
                    WHEN e_1.entry_type = 'top_up'::text THEN 'Top-up Manual'::text
                    WHEN e_1.entry_type = 'withdrawal'::text THEN 'Penarikan Manual'::text
                    ELSE 'Rekonsiliasi Saldo'::text
                END AS source_label,
            true AS editable,
            COALESCE(e_1.updated_by, e_1.created_by) AS actor_id,
            NULL::text AS source_flow_type,
            NULL::text AS source_category,
            e_1.reconciliation_expected_balance AS expected_balance,
            e_1.reconciliation_actual_balance AS actual_balance,
            e_1.reconciliation_source,
            e_1.balance_basis,
                CASE
                    WHEN e_1.entry_type = 'opening_balance'::text THEN e_1.entry_date
                    ELSE NULL::date
                END AS balance_as_of_date,
            e_1.amount AS balance_input_amount,
                CASE
                    WHEN e_1.entry_type = 'opening_balance'::text THEN 0
                    ELSE 1
                END AS event_order
           FROM kitchen_balance_entries e_1
             LEFT JOIN opening_dates o ON o.kitchen_id = e_1.kitchen_id
        ), all_events AS (
         SELECT manual_events.event_id,
            manual_events.entry_id,
            manual_events.kitchen_id,
            manual_events.event_date,
            manual_events.event_at,
            manual_events.event_type,
            manual_events.description,
            manual_events.note,
            manual_events.amount,
            manual_events.signed_amount,
            manual_events.status,
            manual_events.source_type,
            manual_events.source_label,
            manual_events.editable,
            manual_events.actor_id,
            manual_events.source_flow_type,
            manual_events.source_category,
            manual_events.expected_balance,
            manual_events.actual_balance,
            manual_events.reconciliation_source,
            manual_events.balance_basis,
            manual_events.balance_as_of_date,
            manual_events.balance_input_amount,
            manual_events.event_order
           FROM manual_events
        UNION ALL
         SELECT daily_automatic_events.event_id,
            daily_automatic_events.entry_id,
            daily_automatic_events.kitchen_id,
            daily_automatic_events.event_date,
            daily_automatic_events.event_at,
            daily_automatic_events.event_type,
            daily_automatic_events.description,
            daily_automatic_events.note,
            daily_automatic_events.amount,
            daily_automatic_events.signed_amount,
            daily_automatic_events.status,
            daily_automatic_events.source_type,
            daily_automatic_events.source_label,
            daily_automatic_events.editable,
            daily_automatic_events.actor_id,
            daily_automatic_events.source_flow_type,
            daily_automatic_events.source_category,
            daily_automatic_events.expected_balance,
            daily_automatic_events.actual_balance,
            daily_automatic_events.reconciliation_source,
            daily_automatic_events.balance_basis,
            daily_automatic_events.balance_as_of_date,
            daily_automatic_events.balance_input_amount,
            daily_automatic_events.event_order
           FROM daily_automatic_events
        ), eligible_events AS (
         SELECT e_1.event_id,
            e_1.entry_id,
            e_1.kitchen_id,
            e_1.event_date,
            e_1.event_at,
            e_1.event_type,
            e_1.description,
            e_1.note,
            e_1.amount,
            e_1.signed_amount,
            e_1.status,
            e_1.source_type,
            e_1.source_label,
            e_1.editable,
            e_1.actor_id,
            e_1.source_flow_type,
            e_1.source_category,
            e_1.expected_balance,
            e_1.actual_balance,
            e_1.reconciliation_source,
            e_1.balance_basis,
            e_1.balance_as_of_date,
            e_1.balance_input_amount,
            e_1.event_order
           FROM all_events e_1
             JOIN opening_dates o ON o.kitchen_id = e_1.kitchen_id
          WHERE e_1.event_date >= o.opening_date
        )
 SELECT event_id,
    entry_id,
    kitchen_id,
    event_date,
    event_at,
    event_type,
    description,
    note,
    amount,
    signed_amount,
    status,
    source_type,
    source_label,
    editable,
    actor_id,
    source_flow_type,
    source_category,
    expected_balance,
    actual_balance,
    reconciliation_source,
    sum(
        CASE
            WHEN status = 'posted'::text THEN signed_amount
            ELSE 0::bigint
        END) OVER (PARTITION BY kitchen_id ORDER BY event_date, event_at, event_order, event_id ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running_balance,
    event_order,
    balance_basis,
    balance_as_of_date,
    balance_input_amount
   FROM eligible_events e;;

grant select on public.kitchen_balance_ledger to authenticated;
notify pgrst, 'reload schema';
