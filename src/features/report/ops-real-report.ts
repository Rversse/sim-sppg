import { supabase } from '@/lib/supabase'

export type OpsRealReportRow = {
  id: string
  transaction_date: string
  kitchen_id: string
  kitchen_name: string
  note: string | null
  amount: number
}

export type OpsRealKitchenOption = {
  id: string
  name: string
}

export type OpsRealReport = {
  rows: OpsRealReportRow[]
  kitchenTotals: Array<{ kitchenId: string; kitchenName: string; total: number }>
  grandTotal: number
}

export async function getOpsRealKitchens(): Promise<OpsRealKitchenOption[]> {
  const { data, error } = await supabase
    .from('kitchens')
    .select('id, name')
    .order('name', { ascending: true })

  if (error) throw error
  return (data ?? []) as OpsRealKitchenOption[]
}

export async function getOpsRealReport(filters: {
  startDate: string
  endDate: string
  kitchenId: string
}): Promise<OpsRealReport> {
  const pageSize = 1000
  const rows: OpsRealReportRow[] = []

  for (let from = 0; ; from += pageSize) {
    let query = supabase
      .from('transactions')
      .select('id, transaction_date, kitchen_id, note, amount, kitchens(name)')
      .eq('flow_type', 'ops_disbursement_real')
      .eq('category', 'OPS')
      .gte('transaction_date', filters.startDate)
      .lte('transaction_date', filters.endDate)
      .order('transaction_date', { ascending: true })
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1)

    if (filters.kitchenId) {
      query = query.eq('kitchen_id', filters.kitchenId)
    }

    const { data, error } = await query
    if (error) throw error

    const page = (data ?? []) as unknown as Array<{
      id: string
      transaction_date: string
      kitchen_id: string | null
      note: string | null
      amount: number | string | null
      kitchens: { name: string } | { name: string }[] | null
    }>

    rows.push(...page.flatMap((item) => {
      if (!item.kitchen_id) return []
      const kitchen = Array.isArray(item.kitchens) ? item.kitchens[0] : item.kitchens
      return [{
        id: item.id,
        transaction_date: item.transaction_date,
        kitchen_id: item.kitchen_id,
        kitchen_name: kitchen?.name ?? 'Dapur tidak diketahui',
        note: item.note,
        amount: Number(item.amount ?? 0) || 0
      }]
    }))

    if (page.length < pageSize) break
  }

  const totals = new Map<string, { kitchenId: string; kitchenName: string; total: number }>()
  for (const row of rows) {
    const current = totals.get(row.kitchen_id) ?? {
      kitchenId: row.kitchen_id,
      kitchenName: row.kitchen_name,
      total: 0
    }
    current.total += row.amount
    totals.set(row.kitchen_id, current)
  }

  const kitchenTotals = [...totals.values()].sort(
    (a, b) => a.kitchenName.localeCompare(b.kitchenName, 'id')
  )

  return {
    rows,
    kitchenTotals,
    grandTotal: rows.reduce((total, row) => total + row.amount, 0)
  }
}
