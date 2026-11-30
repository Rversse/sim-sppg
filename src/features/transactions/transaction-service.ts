import type { SupabaseClient } from '@supabase/supabase-js'

import { supabase } from '@/lib/supabase'
import { getExpenseDuplicateFilters } from './transaction-duplicate-filter'

export type TransactionFlow =
  | 'income'
  | 'expense'
  | 'gas'
  | 'ops_disbursement'
  | 'ops_disbursement_real'
  | 'operational_disbursement'
  | 'neutral'

export type TransactionFilters = {
  startDate: string
  endDate: string
  kitchenId?: string
  flowType?: TransactionFlow | ''
}

export type TransactionPayload = {
  transaction_date: string
  kitchen_id: string | null
  amount: number
  note: string | null
  flow_type: TransactionFlow
  category:
    | 'RAB'
    | 'Supplier'
    | 'KPWS'
    | 'OPS'
    | 'GAS'
    | 'OPERATIONAL'
  operational_type:
    | 'relawan_salary'
    | 'gaji_security'
    | 'pic_incentive'
    | 'vehicle_rent'
    | 'sppg_rent'
    | null
  account_id: string | null
  supplier_id: string | null
  destination_label: string | null
  created_by?: string | null
  source_created_role?: string | null
  edited_by?: string | null
  edited_role?: string | null
  edited_source?: 'sim' | 'maker' | null
}

export type TransactionRecord = {
  id: string
  transaction_date: string
  kitchen_id: string | null
  flow_type: TransactionFlow
  category: string | null
  amount: number
  note: string | null
  account_id: string | null
  supplier_id: string | null
  destination_label: string | null
  operational_type:
    | 'relawan_salary'
    | 'gaji_security'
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
  maker_import_batch_id: string | null
  maker_import_line_number: number | null
  real_import_batch_id: string | null
  real_import_line_number: number | null
  kitchens: {
    name: string
  } | null
  suppliers: {
    name: string
  } | null
  accounts: {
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
  } | null
}

export async function getTransactions(
  filters: TransactionFilters,
  client: SupabaseClient = supabase
): Promise<TransactionRecord[]> {
  let query = client
    .from('transactions')
    .select(
      `
      id,
      transaction_date,
      kitchen_id,
      flow_type,
      category,
      amount,
      note,
      account_id,
      supplier_id,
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
      maker_import_batch_id,
      maker_import_line_number,
      real_import_batch_id,
      real_import_line_number,
      destination_label,
      operational_type,
      kitchens(name),
      suppliers!transactions_supplier_id_fkey(
        name
      ),
      accounts(
        id,
        name,
        bank,
        account_number,
        income_suppliers!accounts_supplier_id_fkey(
          business_name,
          owner_name
        )
      )
    `
    )
    .gte('transaction_date', filters.startDate)
    .lte('transaction_date', filters.endDate)

  if (filters.kitchenId) {
    query = query.eq('kitchen_id', filters.kitchenId)
  }

  if (filters.flowType) {
    query =
      filters.flowType === 'gas'
        ? query.in('flow_type', ['gas', 'neutral'])
        : query.eq('flow_type', filters.flowType)
  }

  const { data, error } = await query
    .order('created_at', { ascending: false })
    .order('maker_import_batch_id', { ascending: true, nullsFirst: false })
    .order('maker_import_line_number', { ascending: true, nullsFirst: false })
    .order('real_import_batch_id', { ascending: true, nullsFirst: false })
    .order('real_import_line_number', { ascending: true, nullsFirst: false })
    .order('id', { ascending: true })

  if (error) {
    throw error
  }

  return (data ?? []) as unknown as TransactionRecord[]
}

export function buildTransactionPayload(
  flow: TransactionFlow,
  input: {
    transactionDate: string
    kitchenId: string
    amount: number
    note?: string | null
    accountId?: string | null
    supplierId?: string | null
    destinationLabel?: string | null
    operationalType?:
      | 'relawan_salary'
      | 'pic_incentive'
      | 'vehicle_rent'
      | 'sppg_rent'
      | null
  }
): TransactionPayload {
  const base = {
    transaction_date: input.transactionDate,
    kitchen_id: input.kitchenId,
    amount: input.amount,
    note: input.note?.trim() || null
  }

  switch (flow) {
    case 'income':
      return {
        ...base,
        flow_type: 'income',
        category: 'RAB',
        account_id: input.accountId || null,
        supplier_id: null,
        destination_label: null,
        operational_type: null
      }

    case 'expense':
      return {
        ...base,
        flow_type: 'expense',
        category: 'Supplier',
        account_id: null,
        supplier_id: input.supplierId || null,
        destination_label: null,
        operational_type: null
      }

    case 'gas':
      return {
        ...base,
        flow_type: 'neutral',
        category: 'GAS',
        account_id: input.accountId || null,
        supplier_id: null,
        destination_label: null,
        operational_type: null
      }

    case 'neutral':
      return {
        ...base,
        flow_type: 'gas',
        category: 'GAS',
        account_id: input.accountId || null,
        supplier_id: null,
        destination_label: null,
        operational_type: null
      }

    case 'ops_disbursement_real':
      return {
        ...base,
        flow_type: 'ops_disbursement_real',
        category: 'OPS',
        account_id: null,
        supplier_id: null,
        destination_label: null,
        operational_type: null
      }

    case 'ops_disbursement':
      return {
        ...base,
        flow_type: 'ops_disbursement',
        category: 'OPS',
        account_id: null,
        supplier_id: null,
        destination_label: input.destinationLabel?.trim() || null,
        operational_type: null
      }

    case 'operational_disbursement':
      return {
        ...base,
        flow_type: 'operational_disbursement',
        category: 'OPERATIONAL',
        operational_type: input.operationalType ?? null,
        account_id: null,
        supplier_id: null,
        destination_label: null,
        note: null
      }
  }
}

export function validateTransactionPayload(
  payload: TransactionPayload
): string | null {
  if (!payload.transaction_date) {
    return 'Tanggal wajib diisi'
  }

  if (!payload.kitchen_id && payload.flow_type !== 'income') {
    return 'Pilih dapur'
  }

  if (!Number.isFinite(payload.amount) || payload.amount <= 0) {
    return 'Nominal harus lebih dari 0'
  }

  if (
    (payload.flow_type === 'income' || payload.flow_type === 'gas') &&
    !payload.account_id
  ) {
    return 'Rekening wajib dipilih'
  }

  if (
    payload.flow_type === 'ops_disbursement' &&
    !payload.destination_label
  ) {
    return 'Tujuan operasional wajib diisi'
  }

  if (
    payload.flow_type === 'ops_disbursement_real' &&
    (payload.category !== 'OPS' || payload.account_id || payload.supplier_id || payload.destination_label || payload.operational_type)
  ) {
    return 'OPS - Pencairan Real tidak menggunakan rekening, supplier, atau tujuan'
  }

  if (
    payload.flow_type === 'operational_disbursement' &&
    !payload.operational_type
  ) {
    return 'Jenis pencairan operasional wajib dipilih'
  }

  if (payload.flow_type === 'expense' && payload.category === 'Supplier' && !payload.supplier_id) {
    return 'Supplier wajib dipilih'
  }

  if (payload.flow_type === 'expense' && payload.category === 'OPS' &&
    (payload.supplier_id || payload.account_id)) {
    return 'OPS - Real tidak menggunakan rekening atau supplier'
  }

  return null
}

export async function hasDuplicateTransaction(
  payload: TransactionPayload,
  client: SupabaseClient = supabase,
  excludeId?: string
): Promise<boolean> {
  const isOpsReal = payload.flow_type === 'ops_disbursement_real'
  let query = client
    .from('transactions')
    .select(isOpsReal ? 'id,note' : 'id', isOpsReal ? undefined : {
      count: 'exact',
      head: true
    })
    .eq('transaction_date', payload.transaction_date)
    .eq('flow_type', payload.flow_type)
    .eq('amount', payload.amount)

  if (payload.kitchen_id) {
    query = query.eq('kitchen_id', payload.kitchen_id)
  } else {
    query = query.is('kitchen_id', null)
  }

  if (excludeId) query = query.neq('id', excludeId)

  if (payload.flow_type === 'expense') {
    for (const filter of getExpenseDuplicateFilters(payload.category, payload.supplier_id)) {
      query = filter.operator === 'is'
        ? query.is(filter.column, null)
        : query.eq(filter.column, filter.value)
    }
  }

  if (payload.flow_type === 'operational_disbursement') {
    query = query.eq('operational_type', payload.operational_type)
  }

  if (isOpsReal) {
    query = query.is('account_id', null).is('supplier_id', null)
  }

  if (payload.flow_type === 'income' || payload.flow_type === 'gas') {
    query = query.eq('account_id', payload.account_id)
  } else if (payload.flow_type === 'ops_disbursement') {
    query = query.is('account_id', null).eq('destination_label', payload.destination_label)
  }

  const { data, count, error } = await query
  if (error) throw error

  if (isOpsReal) {
    const normalize = (value: string | null | undefined) => (value ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('id-ID')
    return (data ?? []).some((row) => normalize((row as { note?: string | null }).note) === normalize(payload.note))
  }

  return (count ?? 0) > 0
}

export async function createTransaction(
  payload: TransactionPayload,
  client: SupabaseClient = supabase,
  options: { allowDuplicate?: boolean } = {}
) {
  const validationError = validateTransactionPayload(payload)

  if (validationError) {
    throw new Error(validationError)
  }

  const duplicate = await hasDuplicateTransaction(payload, client)

  if (duplicate && !options.allowDuplicate) {
    return { duplicate: true }
  }

  return {
    duplicate,
    ...(await insertTransaction(payload, client))
  }
}

async function insertTransaction(
  payload: TransactionPayload,
  client: SupabaseClient
) {
  const { data, error } = await client
    .from('transactions')
    .insert(payload)
    .select()
    .single()

  if (error) {
    throw error
  }

  return { data }
}

export async function updateTransaction(
  id: string,
  payload: TransactionPayload,
  client: SupabaseClient = supabase,
  expectedVersion?: number
) {
  if (!id) {
    throw new Error('ID transaksi tidak ditemukan')
  }

  const validationError = validateTransactionPayload(payload)

  if (validationError) {
    throw new Error(validationError)
  }

  const duplicate = await hasDuplicateTransaction(payload, client, id)

  if (duplicate) {
    throw new Error('Transaksi dengan data yang sama sudah ada')
  }

  let update = client
    .from('transactions')
    .update(payload)
    .eq('id', id)

  if (expectedVersion !== undefined) update = update.eq('version', expectedVersion)

  const { data, error } = await update.select().maybeSingle()
  if (error) throw error
  if (!data) throw new Error('Transaksi berubah di aplikasi lain. Muat ulang sebelum menyimpan lagi.')
  return data
}

export async function deleteTransaction(
  id: string,
  client: SupabaseClient = supabase,
  actor?: { id: string; role: string; version?: number }
) {
  if (!id) {
    throw new Error('ID transaksi tidak ditemukan')
  }

  if (actor) {
    let mark = client.from('transactions')
      .update({
        edited_by: actor.id,
        edited_role: actor.role,
        edited_source: 'sim'
      })
      .eq('id', id)
    if (actor.version !== undefined) mark = mark.eq('version', actor.version)
    const { data: marked, error: markError } = await mark.select('version').maybeSingle()
    if (markError) throw markError
    if (!marked) throw new Error('Transaksi berubah di aplikasi lain. Muat ulang sebelum menghapus.')
    const { data: deleted, error } = await client.from('transactions')
      .delete()
      .eq('id', id)
      .eq('version', marked.version)
      .select('id')
      .maybeSingle()
    if (error) throw error
    if (!deleted) throw new Error('Transaksi berubah di aplikasi lain. Muat ulang sebelum menghapus.')
    return
  }

  const { error } = await client.from('transactions').delete().eq('id', id)
  if (error) throw error
}
