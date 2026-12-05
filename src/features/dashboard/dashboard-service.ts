import type { SupabaseClient } from '@supabase/supabase-js'

import { supabase } from '@/lib/supabase'

export type DashboardFlow =
  | 'income'
  | 'expense'
  | 'gas'
  | 'ops_disbursement'
  | 'ops_disbursement_real'
  | 'operational_disbursement'
  | 'neutral'
  | 'ops_real'

export type DashboardFilters = {
  startDate: string
  endDate: string
  kitchenId: string
  flowType: DashboardFlow | ''
  supplierFilter: string
}

export type DashboardSummary = {
  income: number
  expense: number
  gas: number
  opsReal: number
  operational: number
  operationalDisbursement: number
  opsDisbursementReal: number
  opsDisbursementRemaining: number
  sppgRent: number
}

export type DashboardKitchen = {
  id: string
  name: string
  id_sppg: string | null
}

export type DashboardTransactionAccount = {
  id: string
  name: string
  bank: string
  account_number: string
  income_suppliers:
    | {
        business_name: string | null
        owner_name: string | null
      }
    | {
        business_name: string | null
        owner_name: string | null
      }[]
    | null
}

export type DashboardOperationalAccountMapping = {
  owner_name: string
  bank: string
  account_number: string
}

export type DashboardTransactionSupplier = {
  id: string
  name: string | null
}

export type DashboardTransaction = {
  id: string
  transaction_date: string
  flow_type: DashboardFlow
  category: string | null
  amount: number
  note: string | null
  kitchen_id: string | null
  account_id: string | null
  supplier_id: string | null
  destination_label: string | null
  operational_type:
    | 'relawan_salary'
    | 'pic_incentive'
    | 'school_pic_incentive'
    | 'kader_incentive'
    | 'vehicle_rent'
    | 'sppg_rent'
    | null
  created_at: string
  version: number
  source_system: 'sim' | 'maker'
  source_record_id: string | null
  source_created_by: string | null
  source_created_role: string | null
  edited_by: string | null
  edited_role: string | null
  edited_source: 'sim' | 'maker' | null
  edited_at: string | null
  operational_account_mapping?: DashboardOperationalAccountMapping | null
  accounts:
    | DashboardTransactionAccount
    | DashboardTransactionAccount[]
    | null
  suppliers:
    | DashboardTransactionSupplier
    | DashboardTransactionSupplier[]
    | null
}

export type DashboardTransactionPage = {
  data: DashboardTransaction[]
  total: number
}

const SUPPLIER_NAMES = [
  'Koperasi Arutala',
  'Sukalarang',
  'Aris',
  'Babinsa'
] as const

function hasAccountSupplierFilter(filters: DashboardFilters): boolean {
  return Boolean(filters.supplierFilter) &&
    (!filters.flowType || filters.flowType === 'income')
}

export async function getDashboardSummary(
  filters: DashboardFilters,
  client: SupabaseClient = supabase
): Promise<DashboardSummary> {
  // Summary groups are paired: RAB, OPS Arutala, and OPS Pencairan.
  // The SQL RPC distinguishes RAB Real (expense/Supplier) from
  // OPS Arutala Real (expense/OPS) through these flow-type markers.
  const flowTypes = !filters.flowType
    ? null
    : filters.flowType === 'income' || filters.flowType === 'expense'
      ? ['income', 'expense']
      : filters.flowType === 'gas' || filters.flowType === 'ops_real'
        ? ['gas', 'ops_real']
        : filters.flowType === 'ops_disbursement' || filters.flowType === 'ops_disbursement_real'
          ? ['ops_disbursement', 'ops_disbursement_real']
          : [filters.flowType]

  const { data, error } = await client.rpc('get_dashboard_summary', {
    start_date: filters.startDate,
    end_date: filters.endDate,
    kitchen_uuid: filters.kitchenId || null,
    flow_types: flowTypes,
    supplier_filter: filters.supplierFilter || null
  })

  if (error) throw error

  const shouldLoadOpsDisbursementTotals =
    !hasAccountSupplierFilter(filters) &&
    (!filters.flowType ||
      filters.flowType === 'ops_disbursement' ||
      filters.flowType === 'ops_disbursement_real')
  const opsDisbursementTotals = shouldLoadOpsDisbursementTotals
    ? await getOpsDisbursementTotals(filters, client)
    : { disbursement: 0, real: 0 }

  const shouldLoadSppgRentTotal =
    (!filters.flowType && !hasAccountSupplierFilter(filters)) ||
    (filters.flowType === 'operational_disbursement' &&
      (!filters.supplierFilter || filters.supplierFilter === 'sppg_rent'))
  const sppgRentTotal = shouldLoadSppgRentTotal
    ? await getDashboardSppgRentTotal(filters, client)
    : 0

  const row = data?.[0] as
    | {
        income?: number
        expense?: number
        gas?: number
        ops_real?: number
        operational?: number
        operational_disbursement?: number
        sppg_rent?: number
      }
    | undefined

  return {
    income: Number(row?.income ?? 0),
    expense: Number(row?.expense ?? 0),
    gas: Number(row?.gas ?? 0),
    opsReal: Number(row?.ops_real ?? 0),
    operational: Number(row?.operational ?? 0),
    operationalDisbursement: Number(
      row?.operational_disbursement ?? 0
    ),
    opsDisbursementReal: opsDisbursementTotals.real,
    opsDisbursementRemaining: opsDisbursementTotals.disbursement - opsDisbursementTotals.real,
    sppgRent: sppgRentTotal
  }
}

async function getDashboardSppgRentTotal(
  filters: DashboardFilters,
  client: SupabaseClient
): Promise<number> {
  let query = client
    .from('transactions')
    .select('amount')
    .eq('flow_type', 'operational_disbursement')
    .eq('operational_type', 'sppg_rent')
    .gte('transaction_date', filters.startDate)
    .lte('transaction_date', filters.endDate)

  if (filters.kitchenId) query = query.eq('kitchen_id', filters.kitchenId)

  const { data, error } = await query
  if (error) throw error

  return (data ?? []).reduce(
    (total, row) => total + (Number(row.amount) || 0),
    0
  )
}

async function getOpsDisbursementTotals(
  filters: DashboardFilters,
  client: SupabaseClient
): Promise<{ disbursement: number; real: number }> {
  let query = client
    .from('transactions')
    .select('flow_type, amount')
    .gte('transaction_date', filters.startDate)
    .lte('transaction_date', filters.endDate)
    .in('flow_type', ['ops_disbursement', 'ops_disbursement_real'])

  if (filters.kitchenId) query = query.eq('kitchen_id', filters.kitchenId)

  const { data, error } = await query
  if (error) throw error

  return (data ?? []).reduce(
    (totals, row) => {
      if (row.flow_type === 'ops_disbursement') totals.disbursement += Number(row.amount) || 0
      if (row.flow_type === 'ops_disbursement_real') totals.real += Number(row.amount) || 0
      return totals
    },
    { disbursement: 0, real: 0 }
  )
}

export async function getDashboardRABBalance(
  filters: DashboardFilters,
  client: SupabaseClient = supabase
): Promise<number> {
  if (hasAccountSupplierFilter(filters)) return 0

  const { data, error } = await client.rpc('get_dashboard_summary', {
    start_date: filters.startDate,
    end_date: filters.endDate,
    kitchen_uuid: filters.kitchenId || null,
    flow_types: null,
    supplier_filter: null
  })

  if (error) throw error

  const row = data?.[0] as
    | {
        income?: number
        expense?: number
      }
    | undefined

  return Number(row?.income ?? 0) - Number(row?.expense ?? 0)
}

export async function getDashboardOPSBalance(
  filters: DashboardFilters,
  client: SupabaseClient = supabase
): Promise<number> {
  if (hasAccountSupplierFilter(filters)) return 0

  const { data, error } = await client.rpc('get_dashboard_summary', {
    start_date: filters.startDate,
    end_date: filters.endDate,
    kitchen_uuid: filters.kitchenId || null,
    flow_types: null,
    supplier_filter: null
  })
  if (error) throw error
  const row = data?.[0] as { gas?: number; ops_real?: number } | undefined
  return Number(row?.gas ?? 0) - Number(row?.ops_real ?? 0)
}

export async function getActiveKitchens(
  client: SupabaseClient = supabase
): Promise<DashboardKitchen[]> {
  const { data, error } = await client
    .from('kitchens')
    .select('id,name,id_sppg')
    .eq('is_active', true)
    .order('name')

  if (error) throw error

  return (data ?? []) as DashboardKitchen[]
}

async function getSupplierIdByName(
  supplierName: string,
  client: SupabaseClient
): Promise<string | null> {
  const { data, error } = await client
    .from('suppliers')
    .select('id')
    .eq('name', supplierName)
    .maybeSingle()

  if (error) throw error

  return data?.id ?? null
}

async function getSelectedKitchenName(
  kitchenId: string,
  client: SupabaseClient
): Promise<string | null> {
  const { data, error } = await client
    .from('kitchens')
    .select('name')
    .eq('id', kitchenId)
    .maybeSingle()

  if (error) throw error

  return data?.name ?? null
}

export async function getSupplierOptions(
  filters: Pick<DashboardFilters, 'kitchenId' | 'flowType'>,
  client: SupabaseClient = supabase
): Promise<{ value: string; label: string }[]> {
  if (filters.flowType === 'ops_real') {
    return []
  }

  if (filters.flowType === 'ops_disbursement_real') {
    return []
  }

  if (filters.flowType === 'ops_disbursement') {
    const kitchenQuery = client
      .from('kitchens')
      .select('id,name')
      .eq('is_active', true)
      .order('name')

    if (filters.kitchenId) {
      kitchenQuery.eq('id', filters.kitchenId)
    }

    const { data, error } = await kitchenQuery

    if (error) throw error

    return (data ?? []).map((kitchen) => ({
      value: `Akuntan ${kitchen.name}`,
      label: `Akuntan ${kitchen.name}`
    }))
  }

  if (filters.flowType === 'gas') {
    let query = client
      .from('kitchen_account_rules')
      .select(
        `
        account_id,
        accounts!inner(
          id,
          name,
          bank,
          account_number
        )
        `
      )
      .eq('flow_type', 'neutral')
      .eq('accounts.name', 'KOPERASI ARUTALA')

    if (filters.kitchenId) {
      query = query.eq('kitchen_id', filters.kitchenId)
    }

    const { data, error } = await query

    if (error) throw error

    const options = new Map<string, { value: string; label: string }>()

    for (const row of data ?? []) {
      const account = Array.isArray(row.accounts)
        ? row.accounts[0]
        : row.accounts

      if (!account) continue
      if (account.name?.trim().toLowerCase() !== 'koperasi arutala') continue

      options.set(account.id, {
        value: account.id,
        label: `${account.name} (${account.bank}${account.account_number ? ` - ${account.account_number}` : ''})`
      })
    }

    return [...options.values()].sort((a, b) =>
      a.label.localeCompare(b.label, 'id')
    )
  }

  if (filters.flowType === 'operational_disbursement') {
    return [
      { value: 'relawan_salary', label: 'Gaji Relawan' },
      { value: 'pic_incentive', label: 'Insentif PIC' },
      { value: 'sppg_rent', label: 'Insentif Fasilitas SPPG' }
    ]
  }

  if (filters.flowType === 'expense') {
    const kitchenName = filters.kitchenId
      ? await getSelectedKitchenName(filters.kitchenId, client)
      : null

    const isSukaraja = kitchenName?.includes('Sukaraja') ?? false
    const names =
      isSukaraja || !filters.kitchenId ? SUPPLIER_NAMES : ['Koperasi Arutala']

    return names.map((name) => ({ value: name, label: name }))
  }

  const query = client
    .from('kitchen_account_rules')
    .select(
      `
      kitchen_id,
      flow_type,
      accounts!inner(
        id,
        name,
        bank,
        account_category,
        income_suppliers!inner(
          business_name,
          owner_name
        )
      )
      `
    )
    .in('flow_type', ['income', 'gas', 'neutral', 'ops_disbursement'])

  if (filters.kitchenId) {
    query.eq('kitchen_id', filters.kitchenId)
  }

  const { data, error } = await query

  if (error) throw error

  const accounts = new Map<string, { name: string; bank: string }>()

  for (const row of data ?? []) {
    const account = Array.isArray(row.accounts) ? row.accounts[0] : row.accounts

    if (!account || account.account_category !== 'supplier') continue

    const supplier = Array.isArray(account.income_suppliers)
      ? account.income_suppliers[0]
      : account.income_suppliers

    if (!supplier) continue

    accounts.set(account.id, {
      name: account.name,
      bank: account.bank
    })
  }

  return [...accounts.entries()]
    .map(([value, account]) => ({
      value,
      label: `${account.name} - ${account.bank}`
    }))
    .sort((a, b) => a.label.localeCompare(b.label))
}

export async function getDashboardTransactionPage(
  filters: DashboardFilters,
  page: number,
  pageSize: number,
  client: SupabaseClient = supabase,
  includeCount = true,
  includeOperationalDisbursements = true
): Promise<DashboardTransactionPage> {
  const safePage = Math.max(1, Math.floor(page))
  const safePageSize = Math.max(1, Math.floor(pageSize))
  const from = (safePage - 1) * safePageSize
  const to = from + safePageSize - 1

  let query = client
    .from('transactions')
    .select(
      `
        id,
        transaction_date,
        flow_type,
        category,
        amount,
        note,
        kitchen_id,
        account_id,
        supplier_id,
        destination_label,
        operational_type,
        created_at,
        version,
        source_system,
        source_record_id,
        source_created_by,
        source_created_role,
        edited_by,
        edited_role,
        edited_source,
        edited_at,
        accounts(
          id,
          name,
          bank,
          account_number,
          income_suppliers(
            business_name,
            owner_name
          )
        ),
        suppliers(
          id,
          name
        )
      `,
      includeCount ? { count: 'exact' } : {}
    )
    .gte('transaction_date', filters.startDate)
    .lte('transaction_date', filters.endDate)
    .order('transaction_date', { ascending: false })
    .order('created_at', { ascending: false })
    // Stable unique tie-breaker: batches commonly share the same created_at.
    .order('id', { ascending: true })
    .range(from, to)

  if (filters.kitchenId) {
    query = query.eq('kitchen_id', filters.kitchenId)
  }

  if (!includeOperationalDisbursements && filters.flowType !== 'operational_disbursement') {
    query = query.neq('flow_type', 'operational_disbursement')
  }

  if (filters.flowType) {
    if (filters.flowType === 'ops_real') {
      query = query.eq('flow_type', 'expense').eq('category', 'OPS')
    } else if (filters.flowType === 'ops_disbursement_real') {
      query = query.eq('flow_type', 'ops_disbursement_real')
    } else if (filters.flowType === 'gas') {
      let mappedAccountsQuery = client
        .from('kitchen_account_rules')
        .select('account_id, accounts!inner(name)')
        .eq('flow_type', 'neutral')
        .eq('accounts.name', 'KOPERASI ARUTALA')

      if (filters.kitchenId) {
        mappedAccountsQuery = mappedAccountsQuery.eq('kitchen_id', filters.kitchenId)
      }

      const { data: mappedAccounts, error: mappedAccountsError } = await mappedAccountsQuery
      if (mappedAccountsError) throw mappedAccountsError

      const arutalaAccountIds = [...new Set(
        (mappedAccounts ?? []).map((rule) => rule.account_id).filter(Boolean)
      )]
      query = arutalaAccountIds.length
        ? query.eq('flow_type', 'neutral').in('account_id', arutalaAccountIds)
        : query.eq('flow_type', 'neutral').eq('account_id', '__no_arutala_account__')
    } else if (filters.flowType === 'expense') {
      query = query.eq('flow_type', 'expense').eq('category', 'Supplier')
    } else {
      query = query.eq('flow_type', filters.flowType)
    }
  }

  if (filters.supplierFilter) {
    if (filters.flowType === 'expense') {
      const supplierId = await getSupplierIdByName(
        filters.supplierFilter,
        client
      )

      if (!supplierId) {
        return { data: [], total: 0 }
      }

      query = query.eq('supplier_id', supplierId)
    } else if (filters.flowType === 'income') {
      query = query.eq('account_id', filters.supplierFilter)
    } else if (filters.flowType === 'gas') {
      query = query.eq('account_id', filters.supplierFilter)
    } else if (filters.flowType === 'ops_disbursement') {
      query = query.eq('destination_label', filters.supplierFilter)
    } else if (filters.flowType === 'operational_disbursement') {
      query = query.eq('operational_type', filters.supplierFilter)
    } else {
      query = query
        .in('flow_type', ['income', 'gas', 'neutral'])
        .eq('account_id', filters.supplierFilter)
    }
  }

  const { data, error, count } = await query

  if (error) throw error

  const transactions = (data ?? []) as DashboardTransaction[]
  const kitchenIds = [...new Set(
    transactions
      .map((transaction) => transaction.kitchen_id)
      .filter((kitchenId): kitchenId is string => Boolean(kitchenId))
  )]

  if (kitchenIds.length === 0 || transactions.every(
    (transaction) => transaction.flow_type !== 'operational_disbursement'
  )) {
    return { data: transactions, total: count ?? 0 }
  }

  const [kitchenRuleResult, vehicleRuleResult] = await Promise.all([
    client
      .from('kitchen_operational_account_rules')
      .select('kitchen_id,rule_type,owner_name,bank,account_number')
      .in('kitchen_id', kitchenIds)
      .in('rule_type', [
        'gaji_relawan',
        'pic_incentive_school',
        'pic_incentive_posyandu',
        'vehicle_rent',
        'sppg_rent'
      ]),
    client
      .from('kitchen_operational_account_rules')
      .select('kitchen_id,rule_type,owner_name,bank,account_number')
      .eq('rule_type', 'vehicle_rent')
  ])

  if (kitchenRuleResult.error) throw kitchenRuleResult.error
  if (vehicleRuleResult.error) throw vehicleRuleResult.error

  type OperationalRuleRow = {
    kitchen_id: string
    rule_type: string
    owner_name: string
    bank: string
    account_number: string
  }

  const rulesByKitchenAndType = new Map<string, OperationalRuleRow>()
  for (const rule of (kitchenRuleResult.data ?? []) as OperationalRuleRow[]) {
    rulesByKitchenAndType.set(`${rule.kitchen_id}:${rule.rule_type}`, rule)
  }

  const sharedVehicleRule = ((vehicleRuleResult.data ?? []) as OperationalRuleRow[])
    .find((rule) => rule.owner_name?.trim() && rule.bank?.trim() && rule.account_number?.trim())

  function findOperationalMapping(transaction: DashboardTransaction) {
    const kitchenId = transaction.kitchen_id
    if (!kitchenId) return null

    const getRule = (ruleType: string) =>
      rulesByKitchenAndType.get(`${kitchenId}:${ruleType}`) ?? null
    const type = transaction.operational_type

    const candidates = type === 'relawan_salary'
      ? [getRule('gaji_relawan')]
      : type === 'school_pic_incentive'
        ? [getRule('pic_incentive_school'), getRule('pic_incentive_posyandu')]
        : type === 'kader_incentive'
          ? [getRule('pic_incentive_posyandu'), getRule('pic_incentive_school')]
          : type === 'pic_incentive'
            ? [getRule('pic_incentive_school'), getRule('pic_incentive_posyandu')]
            : type === 'sppg_rent'
              ? [getRule('sppg_rent')]
              : type === 'vehicle_rent'
                ? [getRule('vehicle_rent'), sharedVehicleRule]
                : []

    const mapping = candidates.find((rule) => rule?.owner_name?.trim() && rule.bank?.trim() && rule.account_number?.trim())
    if (!mapping) return null

    return {
      owner_name: mapping.owner_name.trim(),
      bank: mapping.bank.trim(),
      account_number: mapping.account_number.trim()
    }
  }

  return {
    data: transactions.map((transaction) => ({
      ...transaction,
      operational_account_mapping:
        transaction.flow_type === 'operational_disbursement'
          ? findOperationalMapping(transaction)
          : null
    })),
    total: count ?? 0
  }
}

export async function getDailyStatus(
  selectedDate: string,
  client: SupabaseClient = supabase
): Promise<{
  withPencairan: number
  empty: number
  rows: {
    kitchenId: string
    kitchen: string
    status: 'has_pencairan' | 'empty'
    income: boolean
    transactionCount: number
    auditOnlyTransactionCount: number
    expense: boolean
    opsReal: boolean
    gas: boolean
    gasAvailable: boolean
    operational: boolean
    opsDisbursementAvailable: boolean
    opsDisbursementReal: boolean
    opsDisbursementRealAvailable: boolean
    opsHarianAvailable: boolean
    sppgRentAvailable: boolean
    sppgRent: boolean
    relawanSalaryAvailable: boolean
    picIncentiveAvailable: boolean
    relawanSalary: boolean
    picIncentive: boolean
  }[]
}> {
  const [
    { data: dailyStatusRows, error: statusError },
    { data: incomeRows, error: incomeError },
    { data: opsDisbursementRealRows, error: opsDisbursementRealError },
    { data: operationalRows, error: operationalError },
    { data: mappingRows, error: mappingError },
    { data: gasMappingRows, error: gasMappingError },
    { data: makerBatches, error: makerBatchesError }
  ] = await Promise.all([
    client.rpc('get_dashboard_daily_status', {
      p_selected_date: selectedDate
    }),
    client
      .from('transactions')
      .select('kitchen_id')
      .eq('transaction_date', selectedDate)
      .in('flow_type', [
        'income',
        'gas',
        'neutral',
        'ops_disbursement',
        'operational_disbursement'
      ]),
    client
      .from('transactions')
      .select('kitchen_id')
      .eq('transaction_date', selectedDate)
      .eq('flow_type', 'ops_disbursement_real'),
    client
      .from('transactions')
      .select('kitchen_id, operational_type')
      .eq('transaction_date', selectedDate)
      .eq('flow_type', 'operational_disbursement')
      .in('operational_type', [
        'relawan_salary',
        'pic_incentive',
        'school_pic_incentive',
        'kader_incentive',
        'vehicle_rent',
        'sppg_rent'
      ]),
    client.rpc('get_dashboard_operational_mapping_types'),
    client
      .from('kitchen_account_rules')
      .select('kitchen_id, accounts!inner(name)')
      .eq('flow_type', 'neutral')
      .eq('accounts.name', 'KOPERASI ARUTALA'),
    client.from('maker_import_batches').select('id, kitchen_id').eq('transaction_date', selectedDate)
  ])

  if (statusError) throw statusError
  if (incomeError) throw incomeError
  if (opsDisbursementRealError) throw opsDisbursementRealError
  if (operationalError) throw operationalError
  if (mappingError) throw mappingError
  if (gasMappingError) throw gasMappingError
  if (makerBatchesError) throw makerBatchesError

  const makerBatchKitchenById = new Map(
    (makerBatches ?? []).map((batch) => [batch.id, batch.kitchen_id])
  )
  const makerBatchIds = [...makerBatchKitchenById.keys()]
  const makerAuditResult = makerBatchIds.length
    ? await client
        .from('maker_import_batch_rows')
        .select('batch_id')
        .in('batch_id', makerBatchIds)
        .in('disposition', ['imported', 'excluded'])
        .is('transaction_id', null)
    : { data: [], error: null }
  if (makerAuditResult.error) throw makerAuditResult.error

  type DashboardDailyStatusRpcRow = {
    kitchen_id: string
    kitchen_name: string | null
    income: boolean | null
    expense: boolean | null
    ops_real: boolean | null
    gas: boolean | null
    operational: boolean | null
  }

  type DashboardOperationalMappingRow = {
    kitchen_id: string
    rule_type: string
  }
  type DashboardGasMappingRow = {
    kitchen_id: string
  }

  const typedData = (dailyStatusRows ?? []) as DashboardDailyStatusRpcRow[]
  const typedMappingRows = (mappingRows ?? []) as DashboardOperationalMappingRow[]
  const gasMappingKitchenIds = new Set(
    ((gasMappingRows ?? []) as DashboardGasMappingRow[]).map((row) => row.kitchen_id)
  )
  const disbursementTransactionCountByKitchen = new Map<string, number>()
  const opsDisbursementRealByKitchen = new Set<string>()
  const auditOnlyTransactionCountByKitchen = new Map<string, number>()
  const operationalTypesByKitchen = new Map<string, Set<string>>()
  const mappingTypesByKitchen = new Map<string, Set<string>>()

  for (const row of incomeRows ?? []) {
    if (!row.kitchen_id) continue

    disbursementTransactionCountByKitchen.set(
      row.kitchen_id,
      (disbursementTransactionCountByKitchen.get(row.kitchen_id) ?? 0) + 1
    )
  }

  for (const row of opsDisbursementRealRows ?? []) {
    if (row.kitchen_id) opsDisbursementRealByKitchen.add(row.kitchen_id)
  }

  for (const row of makerAuditResult.data ?? []) {
    const kitchenId = makerBatchKitchenById.get(row.batch_id)
    if (kitchenId) auditOnlyTransactionCountByKitchen.set(kitchenId, (auditOnlyTransactionCountByKitchen.get(kitchenId) ?? 0) + 1)
  }
  for (const row of operationalRows ?? []) {
    if (!row.kitchen_id || !row.operational_type) continue

    const operationalTypes =
      operationalTypesByKitchen.get(row.kitchen_id) ?? new Set<string>()
    operationalTypes.add(row.operational_type)
    operationalTypesByKitchen.set(row.kitchen_id, operationalTypes)
  }

  for (const row of typedMappingRows) {
    if (!row.kitchen_id || !row.rule_type) continue

    const mappingTypes =
      mappingTypesByKitchen.get(row.kitchen_id) ?? new Set<string>()
    mappingTypes.add(row.rule_type)
    mappingTypesByKitchen.set(row.kitchen_id, mappingTypes)
  }

  let withPencairan = 0
  let empty = 0

  const rows = typedData.map((row) => {
    const gasAvailable = gasMappingKitchenIds.has(row.kitchen_id)

    const gas = Boolean(row.gas)
    const income = Boolean(row.income)
    const transactionCount =
      disbursementTransactionCountByKitchen.get(row.kitchen_id) ?? 0
    const auditOnlyTransactionCount =
      auditOnlyTransactionCountByKitchen.get(row.kitchen_id) ?? 0
    const expense = Boolean(row.expense)
    const opsReal = Boolean(row.ops_real)

    const activeMappings = mappingTypesByKitchen.get(row.kitchen_id) ?? new Set<string>()
    const opsHarianAvailable = activeMappings.has('ops_harian')
    const sppgRentAvailable = activeMappings.has('sppg_rent')
    const relawanSalaryAvailable = activeMappings.has('gaji_relawan')
    const picIncentiveAvailable =
      activeMappings.has('pic_incentive_school') ||
      activeMappings.has('pic_incentive_posyandu')

    const recordedOperationalTypes = operationalTypesByKitchen.get(row.kitchen_id)
    const operational = Boolean(row.operational)
    const opsDisbursementAvailable = opsHarianAvailable || operational
    const opsDisbursementReal = opsDisbursementRealByKitchen.has(row.kitchen_id)
    const opsDisbursementRealAvailable = opsHarianAvailable || opsDisbursementReal
    const sppgRent = Boolean(recordedOperationalTypes?.has('sppg_rent'))
    const relawanSalary = Boolean(recordedOperationalTypes?.has('relawan_salary'))
    const picIncentive = (
      recordedOperationalTypes?.has('pic_incentive') ||
      recordedOperationalTypes?.has('school_pic_incentive') ||
      recordedOperationalTypes?.has('kader_incentive')
    ) === true

    // Status indicators are based on transactions recorded for the selected date.
    const hasPencairan = income
    const status: 'has_pencairan' | 'empty' = hasPencairan
      ? 'has_pencairan'
      : 'empty'

    if (hasPencairan) withPencairan += 1
    else empty += 1

    return {
      kitchenId: row.kitchen_id,
      kitchen: row.kitchen_name ?? 'Dapur tidak diketahui',
      status,
      income,
      transactionCount,
      auditOnlyTransactionCount,
      expense,
      opsReal,
      gas,
      gasAvailable,
      operational,
      opsDisbursementAvailable,
      opsDisbursementReal,
      opsDisbursementRealAvailable,
      opsHarianAvailable,
      sppgRentAvailable,
      sppgRent,
      relawanSalaryAvailable,
      picIncentiveAvailable,
      relawanSalary,
      picIncentive,
    }
  })

  return { withPencairan, empty, rows }
}
