import test from 'node:test'
import assert from 'node:assert/strict'
import { canAccess, canManageDashboardTransaction } from '../src/features/auth/role-policy.ts'

test('Retired Viewer role has no application permissions', () => {
  const appPermissions = [
    'dashboard.view',
    'dashboard.transaction.create',
    'dashboard.ops-disbursement-real.manage',
    'kitchen.view',
    'kitchen.manage',
    'disbursement-accounts.view',
    'vehicle.view',
    'vehicle.manage',
    'supplier.view',
    'supplier.manage',
    'bank.view',
    'bank.transaction.create',
    'bank.export',
    'reports.view',
    'salary-calculation.view',
    'maker-import.view',
    'maker-pencairan.view',
    'real-import.view',
    'kpm-history.view'
  ]

  for (const permission of appPermissions) {
    assert.equal(
      canAccess('viewer', permission),
      false,
      `Retired Viewer role must not access ${permission}`
    )
  }
})

test('Admin and Operator can access dashboard; Koperasi is limited to Real Import', () => {
  assert.equal(canAccess('admin', 'dashboard.view'), true)
  assert.equal(canAccess('operator', 'dashboard.view'), true)
  assert.equal(canAccess('operator', 'dashboard.ops-disbursement-real.manage'), true)
  assert.equal(canAccess('admin', 'dashboard.ops-disbursement-real.manage'), true)
  assert.equal(canAccess('koperasi', 'dashboard.ops-disbursement-real.manage'), false)
  assert.equal(canAccess('koperasi', 'dashboard.view'), false)
  assert.equal(canAccess('koperasi', 'real-import.view'), true)
  assert.equal(canAccess('koperasi', 'bank.view'), false)
})

test('Operator keeps existing Bank Transaction CRUD permission unchanged', () => {
  assert.equal(canAccess('operator', 'bank.transaction.create'), true)
  assert.equal(canAccess('operator', 'bank.export'), true)
})

test('Operator Dashboard CRUD is limited to OPS - Pencairan Real', () => {
  assert.equal(canManageDashboardTransaction('admin', 'income'), true)
  assert.equal(canManageDashboardTransaction('operator', 'ops_disbursement_real'), true)
  for (const flow of ['income', 'expense', 'ops_real', 'gas', 'ops_disbursement', 'operational_disbursement']) {
    assert.equal(canManageDashboardTransaction('operator', flow), false, `Operator cannot manage ${flow}`)
  }
  assert.equal(canManageDashboardTransaction('koperasi', 'ops_disbursement_real'), false)
})



test('Maker-Pencairan is exclusive to Admin and Akuntan', () => {
  assert.equal(canAccess('admin', 'maker-pencairan.view'), true)
  assert.equal(canAccess('accountant', 'maker-pencairan.view'), true)
  assert.equal(canAccess('operator', 'maker-pencairan.view'), false)
  assert.equal(canAccess('koperasi', 'maker-pencairan.view'), false)
})

test('Akuntan can access only the Maker-Pencairan module', () => {
  const allPermissions = [
    'dashboard.view',
    'dashboard.transaction.create',
    'dashboard.ops-disbursement-real.manage',
    'kitchen.view',
    'kitchen.manage',
    'disbursement-accounts.view',
    'vehicle.view',
    'vehicle.manage',
    'supplier.view',
    'supplier.manage',
    'bank.view',
    'bank.transaction.create',
    'bank.export',
    'reports.view',
    'salary-calculation.view',
    'maker-import.view',
    'maker-pencairan.view',
    'real-import.view',
    'kpm-history.view'
  ]

  for (const permission of allPermissions) {
    assert.equal(
      canAccess('accountant', permission),
      permission === 'maker-pencairan.view',
      `Akuntan access policy mismatch for ${permission}`
    )
  }
})

test('Operator and Koperasi cannot access Maker-Pencairan', () => {
  assert.equal(canAccess('operator', 'maker-pencairan.view'), false)
  assert.equal(canAccess('koperasi', 'maker-pencairan.view'), false)
  assert.equal(canAccess('operator', 'real-import.view'), false)
  assert.equal(canAccess('koperasi', 'real-import.view'), true)
})

test('Guest is not an active application role and has no bank permissions', () => {
  assert.equal(canAccess('guest', 'bank.view'), false)
  assert.equal(canAccess('guest', 'bank.transaction.create'), false)
  assert.equal(canAccess('guest', 'bank.export'), false)
})
