-- OPS HARIAN rows without one exact active mapping are audit-only.
-- A missing or mismatched destination must not abort the entire Maker batch.
-- Other Maker kinds retain their existing strict mapping validation.

DO $migration$
DECLARE
  v_definition text;
  v_old_ambiguous text;
  v_new_ambiguous text;
  v_old_unmatched text;
  v_new_unmatched text;
BEGIN
  v_definition := pg_get_functiondef(
    'public.import_maker_transactions(text,uuid,date,text,jsonb)'::regprocedure
  );

  IF position('OPS HARIAN tanpa mapping aktif yang cocok' in v_definition) > 0 THEN
    RAISE EXCEPTION 'OPS HARIAN audit-only mapping rule is already installed.';
  END IF;

  v_old_ambiguous := $old$
        if v_suffix_match_count > 1 then
          raise exception 'Empat digit terakhir nomor rekening pada baris % tidak unik di Data Rekening. Gunakan identitas rekening yang tidak ambigu.', v_line_number;
        end if;
$old$;

  v_new_ambiguous := $new$
        if v_suffix_match_count > 1 then
          if v_kind = 'ops_harian' then
            v_disposition := 'excluded';
            v_exclusion_reason := 'OPS HARIAN tanpa mapping aktif yang cocok: empat digit terakhir nomor rekening tidak unik. Baris hanya disimpan untuk audit.';
          else
            raise exception 'Empat digit terakhir nomor rekening pada baris % tidak unik di Data Rekening. Gunakan identitas rekening yang tidak ambigu.', v_line_number;
          end if;
        end if;
$new$;

  v_old_unmatched := $old$
      else
        if not exists (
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
$old$;

  v_new_unmatched := $new$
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
$new$;

  IF position(v_old_ambiguous in v_definition) = 0 THEN
    RAISE EXCEPTION 'OPS HARIAN masked-account ambiguity block was not found; migration aborted.';
  END IF;

  IF position(v_old_unmatched in v_definition) = 0 THEN
    RAISE EXCEPTION 'Operational mapping mismatch block was not found; migration aborted.';
  END IF;

  IF length(v_definition) - length(replace(v_definition, v_old_ambiguous, '')) <> length(v_old_ambiguous) THEN
    RAISE EXCEPTION 'OPS HARIAN masked-account ambiguity block is ambiguous; migration aborted.';
  END IF;

  IF length(v_definition) - length(replace(v_definition, v_old_unmatched, '')) <> length(v_old_unmatched) THEN
    RAISE EXCEPTION 'Operational mapping mismatch block is ambiguous; migration aborted.';
  END IF;

  v_definition := replace(v_definition, v_old_ambiguous, v_new_ambiguous);
  v_definition := replace(v_definition, v_old_unmatched, v_new_unmatched);

  EXECUTE v_definition;
END;
$migration$;

NOTIFY pgrst, 'reload schema';
