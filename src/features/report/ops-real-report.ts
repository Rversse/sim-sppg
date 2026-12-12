import { supabase } from '@/lib/supabase'

export type OpsRealReportRow = {
  id: string
  transaction_date: string
  kitchen_id: string
  kitchen_name: string
  note: string | null
  amount: number
  opsBgnAmount: number
  difference: number
}

export type OpsRealKitchenOption = {
  id: string
  name: string
}

export type OpsRealReconciliationKitchen = { kitchenId: string; kitchenName: string; pencairanDates: number; pencairanRealDates: number; dates: Array<{ date: string; hasPencairan: boolean; hasPencairanReal: boolean }> }

export type OpsRealReport = {
  reconciliation: OpsRealReconciliationKitchen[]
  rows: OpsRealReportRow[]
  kitchenTotals: Array<{ kitchenId: string; kitchenName: string; total: number }>
  grandTotal: number
  opsBgnTotal: number
  sisaOpsPencairan: number
  kitchenDifferenceTotals: Array<{ kitchenId: string; kitchenName: string; total: number }>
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
        amount: Number(item.amount ?? 0) || 0,
        opsBgnAmount: 0,
        difference: 0
      }]
    }))

    if (page.length < pageSize) break
  }

  const opsBgnByDateKitchen = new Map<string, number>()
  const opsBgnDatePresence = new Set<string>()
  const opsBgnByKitchen = new Map<string, number>()
  const kitchenNames = new Map<string, string>()
  let opsBgnTotal = 0
  for (let from = 0; ; from += pageSize) {
    let query = supabase
      .from('transactions')
      .select('transaction_date, kitchen_id, amount, kitchens(name)')
      .eq('flow_type', 'ops_disbursement')
      .gte('transaction_date', filters.startDate)
      .lte('transaction_date', filters.endDate)
      .range(from, from + pageSize - 1)

    if (filters.kitchenId) query = query.eq('kitchen_id', filters.kitchenId)

    const { data, error } = await query
    if (error) throw error

    const page = (data ?? []) as Array<{
      transaction_date: string
      kitchen_id: string | null
      amount: number | string | null
      kitchens: { name: string } | { name: string }[] | null
    }>
    for (const item of page) {
      if (!item.kitchen_id) continue
      const amount = Number(item.amount ?? 0) || 0
      const key = `${item.transaction_date}|${item.kitchen_id}`
      const kitchen = Array.isArray(item.kitchens) ? item.kitchens[0] : item.kitchens
      if (kitchen?.name) kitchenNames.set(item.kitchen_id, kitchen.name)
      opsBgnDatePresence.add(key)
      opsBgnByDateKitchen.set(key, (opsBgnByDateKitchen.get(key) ?? 0) + amount)
      opsBgnByKitchen.set(item.kitchen_id, (opsBgnByKitchen.get(item.kitchen_id) ?? 0) + amount)
      opsBgnTotal += amount
    }
    if (page.length < pageSize) break
  }

  for (const row of rows) {
    const key = `${row.transaction_date}|${row.kitchen_id}`
    row.opsBgnAmount = opsBgnByDateKitchen.get(key) ?? 0
    row.difference = row.opsBgnAmount - row.amount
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

  const opsRealByKitchen = new Map<string, number>()
  for (const row of rows) {
    kitchenNames.set(row.kitchen_id, row.kitchen_name)
    opsRealByKitchen.set(row.kitchen_id, (opsRealByKitchen.get(row.kitchen_id) ?? 0) + row.amount)
  }

  const kitchenDifferenceTotals = [...kitchenNames.entries()]
    .map(([kitchenId, kitchenName]) => ({
      kitchenId,
      kitchenName,
      total: (opsBgnByKitchen.get(kitchenId) ?? 0) - (opsRealByKitchen.get(kitchenId) ?? 0)
    }))
    .sort((a, b) => a.kitchenName.localeCompare(b.kitchenName, 'id'))

  const opsRealDatePresence = new Set(rows.map((row) => `${row.transaction_date}|${row.kitchen_id}`))
  const reconciliationByKitchen = new Map<string, OpsRealReconciliationKitchen>()
  for (const key of new Set([...opsBgnDatePresence, ...opsRealDatePresence])) {
    const [date, kitchenId] = key.split('|')
    const kitchenName = kitchenNames.get(kitchenId) ?? 'Dapur tidak diketahui'
    const item = reconciliationByKitchen.get(kitchenId) ?? { kitchenId, kitchenName, pencairanDates: 0, pencairanRealDates: 0, dates: [] }
    const hasPencairan = opsBgnDatePresence.has(key)
    const hasPencairanReal = opsRealDatePresence.has(key)
    if (hasPencairan) item.pencairanDates += 1
    if (hasPencairanReal) item.pencairanRealDates += 1
    item.dates.push({ date, hasPencairan, hasPencairanReal })
    reconciliationByKitchen.set(kitchenId, item)
  }
  const reconciliation = [...reconciliationByKitchen.values()]
    .map((item) => ({ ...item, dates: item.dates.sort((a, b) => a.date.localeCompare(b.date)) }))
    .sort((a, b) => a.kitchenName.localeCompare(b.kitchenName, 'id'))

  const kitchenTotals = [...totals.values()].sort(
    (a, b) => a.kitchenName.localeCompare(b.kitchenName, 'id')
  )

  return {
    rows,
    reconciliation,
    kitchenTotals,
    grandTotal: rows.reduce((total, row) => total + row.amount, 0),
    opsBgnTotal,
    sisaOpsPencairan: opsBgnTotal - rows.reduce((total, row) => total + row.amount, 0),
    kitchenDifferenceTotals
  }
}
