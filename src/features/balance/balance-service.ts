import { supabase } from '@/lib/supabase'

export type BalanceEntryType =
  | 'opening_balance'
  | 'top_up'
  | 'withdrawal'
  | 'reconciliation'

export type BalanceSourceType =
  | 'manual'
  | 'dashboard'
  | 'maker_import'
  | 'maker_audit'

export type BalanceLedgerEvent = {
  event_id: string
  entry_id: string | null
  kitchen_id: string
  event_date: string
  event_at: string
  event_type: string
  description: string
  note: string | null
  amount: number | string
  signed_amount: number | string
  status: 'posted' | 'cancelled'
  source_type: BalanceSourceType
  source_label: string
  editable: boolean
  actor_id: string | null
  source_flow_type: string | null
  source_category: string | null
  expected_balance: number | string | null
  actual_balance: number | string | null
  reconciliation_source: 'admin_checked' | 'kitchen_reported' | null
  balance_basis: 'opening_balance' | 'remaining_balance' | null
  balance_as_of_date: string | null
  balance_input_amount: number | string | null
  event_order: number
  running_balance: number | string
}

export type BalanceKitchen = {
  id: string
  name: string
}

export type BalanceEntryPayload = {
  kitchen_id: string
  entry_type: BalanceEntryType
  entry_date: string
  amount: number
  description: string
  note: string | null
  status: 'posted' | 'cancelled'
  reconciliation_expected_balance: number | null
  reconciliation_actual_balance: number | null
  reconciliation_source: 'admin_checked' | 'kitchen_reported' | null
  balance_basis: 'opening_balance' | 'remaining_balance'
  last_change_reason?: string | null
}

export type BalanceEntryRevision = {
  id: string
  action: 'created' | 'updated' | 'cancelled'
  before_data: Record<string, unknown> | null
  after_data: Record<string, unknown>
  change_reason: string
  actor_id: string | null
  actor_name: string
  occurred_at: string
}

export async function getBalanceKitchens(): Promise<BalanceKitchen[]> {
  const { data, error } = await supabase
    .from('kitchens')
    .select('id,name')
    .eq('is_active', true)
    .order('name')

  if (error) throw error
  return (data ?? []) as BalanceKitchen[]
}

export async function getBalanceLedger(
  kitchenIds: string[],
  throughDate: string
): Promise<BalanceLedgerEvent[]> {
  if (kitchenIds.length === 0) return []
  const { data, error } = await supabase
    .from('kitchen_balance_ledger')
    .select(
      'event_id,entry_id,kitchen_id,event_date,event_at,event_type,description,note,amount,signed_amount,status,source_type,source_label,editable,actor_id,source_flow_type,source_category,expected_balance,actual_balance,reconciliation_source,event_order,running_balance,balance_basis,balance_as_of_date,balance_input_amount'
    )
    .in('kitchen_id', kitchenIds)
    .lte('event_date', throughDate)
    .order('event_date', { ascending: true })
    .order('event_at', { ascending: true })
    .order('event_order', { ascending: true })
    .order('event_id', { ascending: true })

  if (error) throw error
  return (data ?? []) as BalanceLedgerEvent[]
}

export async function saveBalanceEntry(
  payload: BalanceEntryPayload,
  userId: string,
  entryId?: string
): Promise<void> {
  if (entryId) {
    const { error } = await supabase
      .from('kitchen_balance_entries')
      .update({
        ...payload,
        updated_by: userId
      })
      .eq('id', entryId)

    if (error) throw error
    return
  }

  const { error } = await supabase
    .from('kitchen_balance_entries')
    .insert({
      ...payload,
      created_by: userId
    })

  if (error) throw error
}

export async function cancelBalanceEntry(
  entryId: string,
  reason: string
): Promise<void> {
  const { error } = await supabase
    .from('kitchen_balance_entries')
    .update({
      status: 'cancelled',
      last_change_reason: reason
    })
    .eq('id', entryId)

  if (error) throw error
}

export async function getBalanceEntryRevisions(
  entryId: string
): Promise<BalanceEntryRevision[]> {
  const { data, error } = await supabase
    .from('kitchen_balance_entry_revisions')
    .select('id,action,before_data,after_data,change_reason,actor_id,actor_name,occurred_at')
    .eq('entry_id', entryId)
    .order('occurred_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as BalanceEntryRevision[]
}
