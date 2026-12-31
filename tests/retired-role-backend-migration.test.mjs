import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const migrationUrl = new URL(
  '../supabase/migrations/20261231233623_retire_legacy_profile_roles.sql',
  import.meta.url
)
const sql = readFileSync(migrationUrl, 'utf8')
const normalizedSql = sql.replace(/\s+/g, ' ').toLowerCase()

test('profile role constraint contains only the four active application roles', () => {
  assert.ok(
    normalizedSql.includes(
      "array['admin', 'operator', 'koperasi', 'accountant']::text[]"
    )
  )
  assert.doesNotMatch(normalizedSql, /\bviewer\b|\bguest\b/)
})

test('shared read policies are limited to Admin and Operator', () => {
  const policyTables = [
    ['accounts select', 'public\\.accounts'],
    ['bank_transactions select', 'public\\.bank_transactions'],
    ['income_suppliers select', 'public\\.income_suppliers'],
    ['sim_sppg_kpm_version_read', 'public\\.sim_sppg_kpm_version']
  ]

  for (const [policy, table] of policyTables) {
    assert.match(
      normalizedSql,
      new RegExp(
        'create policy "' + policy + '" on ' + table +
        ' for select to authenticated using \\( exists \\( select 1 ' +
        'from public\\.profiles p where p\\.id = \\(select auth\\.uid\\(\\)\\) ' +
        "and p\\.role in \\('admin', 'operator'\\) \\) \\);"
      )
    )
  }

  const droppedPolicies = [...sql.matchAll(/drop policy if exists "([^"]+)"/gi)]
    .map((match) => match[1])
    .sort()

  assert.deepEqual(droppedPolicies, [
    'accounts select',
    'bank_transactions select',
    'income_suppliers select',
    'sim_sppg_kpm_version_read',
    'transactions select'
  ].sort())
})

test('Koperasi transaction reads remain restricted to the caller-owned import batch', () => {
  assert.match(
    normalizedSql,
    /p\.role = 'koperasi'.*?transactions\.created_by = \(select auth\.uid\(\)\).*?transactions\.real_import_batch_id is not null.*?b\.created_by = \(select auth\.uid\(\)\).*?b\.source_type in \('koperasi', 'koperasi_ops_real'\)/
  )
  assert.ok(normalizedSql.includes('create policy "transactions select"'))
})

test('KPM RPC permits only Admin and Operator and retains its data filters', () => {
  assert.ok(
    normalizedSql.includes(
      "if v_role is null or v_role not in ('admin', 'operator') then"
    )
  )
  assert.ok(normalizedSql.includes("security definer set search_path to 'public'"))
  assert.ok(normalizedSql.includes('extract(isodow from d) between 1 and 5'))
  assert.ok(normalizedSql.includes('r.is_cleared = false'))
  assert.ok(normalizedSql.includes(
    'revoke all on function private.sim_sppg_kpm_daily(uuid, date, date) from public, anon'
  ))
  assert.ok(normalizedSql.includes(
    'grant execute on function private.sim_sppg_kpm_daily(uuid, date, date) to authenticated'
  ))
})
