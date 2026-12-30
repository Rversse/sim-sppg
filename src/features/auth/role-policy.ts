import type { UserRole } from './auth-types'

export type Permission =
  | 'dashboard.view'
  | 'dashboard.transaction.create'
  | 'dashboard.ops-disbursement-real.manage'
  | 'kitchen.view'
  | 'kitchen.manage'
  | 'disbursement-accounts.view'
  | 'vehicle.view'
  | 'vehicle.manage'
  | 'supplier.view'
  | 'supplier.manage'
  | 'bank.view'
  | 'bank.transaction.create'
  | 'bank.export'
  | 'reports.view'
  | 'salary-calculation.view'
  | 'maker-import.view'
  | 'maker-pencairan.view'
  | 'real-import.view'
  | 'kpm-history.view'

const permissions: Record<Permission, readonly UserRole[]> = {
  'dashboard.view': ['admin', 'operator'],
  'dashboard.transaction.create': ['admin'],
  'dashboard.ops-disbursement-real.manage': ['admin', 'operator'],
  'kitchen.view': ['admin', 'operator'],
  'kitchen.manage': ['admin'],
  'disbursement-accounts.view': ['admin'],
  'vehicle.view': ['admin', 'operator'],
  'vehicle.manage': ['admin', 'operator'],
  'supplier.view': ['admin', 'operator'],
  'supplier.manage': ['admin'],
  'bank.view': ['admin', 'operator', 'viewer'],
  'bank.transaction.create': ['admin', 'operator'],
  'bank.export': ['admin', 'operator'],
  'reports.view': ['admin'],
  'salary-calculation.view': ['admin'],
  'maker-import.view': ['admin'],
  'maker-pencairan.view': ['admin', 'accountant'],
  'real-import.view': ['koperasi'],
  'kpm-history.view': ['admin', 'operator', 'viewer']
}

export function canManageDashboardTransaction(
  role: UserRole | null | undefined,
  flowType: string | null | undefined
): boolean {
  return role === 'admin' || (
    role === 'operator' &&
    canAccess(role, 'dashboard.ops-disbursement-real.manage') &&
    flowType === 'ops_disbursement_real'
  )
}

export function canAccess(
  role: UserRole | null | undefined,
  permission: Permission
): boolean {
  return Boolean(role && permissions[permission].includes(role))
}
