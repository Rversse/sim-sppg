import { supabase } from '@/lib/supabase'

export type OpsRealReportRow = {
  id: string
  transaction_date: string
  kitchen_id: string
  kitchen_name: string
  pencairanNote: string | null
  note: string | null
  amount: number
  opsBgnAmount: number
  difference: number
  realTransactionCount: number
  pencairanTransactionCount: number
  status: 'both' | 'missing-real' | 'missing-pencairan'
}

export type OpsRealKitchenOption = {
  id: string
  name: string
}

export type OpsRealReconciliationKitchen = {
  kitchenId: string
  kitchenName: string
  pencairanDates: number
  pencairanRealDates: number
  dates: Array<{
    date: string
    hasPencairan: boolean
    hasPencairanReal: boolean
  }>
}

export type OpsRealKitchenTotal = {
  kitchenId: string
  kitchenName: string
  total: number
  transactionCount: number
  opsBgnTotal: number
  opsBgnTransactionCount: number
  difference: number
}

export type OpsRealReport = {
  reconciliation: OpsRealReconciliationKitchen[]
  rows: OpsRealReportRow[]
  kitchenTotals: OpsRealKitchenTotal[]
  grandTotal: number
  opsBgnTotal: number
  sisaOpsPencairan: number
  kitchenDifferenceTotals: Array<{
    kitchenId: string
    kitchenName: string
    total: number
  }>
}

type OpsRealPairAccumulator = {
  transactionDate: string
  kitchenId: string
  kitchenName: string
  realAmount: number
  realTransactionCount: number
  realNotes: string[]
  pencairanAmount: number
  pencairanTransactionCount: number
  pencairanNotes: string[]
}

type OpsTransactionRow = {
  id: string
  created_at: string
  transaction_date: string
  kitchen_id: string | null
  note?: string | null
  amount: number | string | null
  kitchens:
    | { name: string }
    | { name: string }[]
    | null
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
  const pairs = new Map<string, OpsRealPairAccumulator>()
  const pencairanDatePresence = new Set<string>()
  const pencairanRealDatePresence = new Set<string>()
  const kitchenNames = new Map<string, string>()

  const getPair = (
    transactionDate: string,
    kitchenId: string,
    kitchenName: string
  ): OpsRealPairAccumulator => {
    const key = `${transactionDate}|${kitchenId}`
    const existing = pairs.get(key)
    if (existing) {
      if (
        existing.kitchenName === 'Dapur tidak diketahui' &&
        kitchenName !== 'Dapur tidak diketahui'
      ) {
        existing.kitchenName = kitchenName
      }
      return existing
    }

    const created: OpsRealPairAccumulator = {
      transactionDate,
      kitchenId,
      kitchenName,
      realAmount: 0,
      realTransactionCount: 0,
      realNotes: [],
      pencairanAmount: 0,
      pencairanTransactionCount: 0,
      pencairanNotes: []
    }
    pairs.set(key, created)
    return created
  }

  // Load OPS Real first. Keep its actual notes and transaction count per day/kitchen.
  for (let from = 0; ; from += pageSize) {
    let query = supabase
      .from('transactions')
      .select('id, created_at, transaction_date, kitchen_id, note, amount, kitchens(name)')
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

    const page = (data ?? []) as unknown as OpsTransactionRow[]
    for (const item of page) {
      if (!item.kitchen_id) continue
      const kitchen = Array.isArray(item.kitchens) ? item.kitchens[0] : item.kitchens
      const kitchenName = kitchen?.name ?? 'Dapur tidak diketahui'
      const pair = getPair(item.transaction_date, item.kitchen_id, kitchenName)
      const amount = Number(item.amount ?? 0) || 0

      pair.realAmount += amount
      pair.realTransactionCount += 1
      if (item.note?.trim()) pair.realNotes.push(item.note.trim())

      kitchenNames.set(item.kitchen_id, kitchenName)
      pencairanRealDatePresence.add(`${item.transaction_date}|${item.kitchen_id}`)
    }

    if (page.length < pageSize) break
  }

  // Load all OPS disbursements independently so days without an OPS Real entry
  // still become visible in the report and in the reconciliation totals.
  for (let from = 0; ; from += pageSize) {
    let query = supabase
      .from('transactions')
      .select('id, created_at, transaction_date, kitchen_id, note, amount, kitchens(name)')
      .eq('flow_type', 'ops_disbursement')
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

    const page = (data ?? []) as unknown as OpsTransactionRow[]
    for (const item of page) {
      if (!item.kitchen_id) continue
      const kitchen = Array.isArray(item.kitchens) ? item.kitchens[0] : item.kitchens
      const kitchenName = kitchen?.name ?? 'Dapur tidak diketahui'
      const pair = getPair(item.transaction_date, item.kitchen_id, kitchenName)

      pair.pencairanAmount += Number(item.amount ?? 0) || 0
      pair.pencairanTransactionCount += 1
      if (item.note?.trim()) pair.pencairanNotes.push(item.note.trim())

      kitchenNames.set(item.kitchen_id, kitchenName)
      pencairanDatePresence.add(`${item.transaction_date}|${item.kitchen_id}`)
    }

    if (page.length < pageSize) break
  }

  // One report row per date + kitchen. This prevents the same disbursement
  // total from being repeated when multiple OPS Real entries exist for a day.
  // The union of both sources also retains one-sided/unmatched transactions.
  const rows: OpsRealReportRow[] = [...pairs.values()]
    .map((pair) => {
      const status: OpsRealReportRow['status'] =
        pair.realTransactionCount === 0
          ? 'missing-real'
          : pair.pencairanTransactionCount === 0
            ? 'missing-pencairan'
            : 'both'

      return {
        id: `${pair.transactionDate}|${pair.kitchenId}`,
        transaction_date: pair.transactionDate,
        kitchen_id: pair.kitchenId,
        kitchen_name: pair.kitchenName,
        pencairanNote: pair.pencairanNotes.length > 0 ? pair.pencairanNotes.join('\\n\\n') : null,
        note: pair.realNotes.length > 0 ? pair.realNotes.join('\n\n') : null,
        amount: pair.realAmount,
        opsBgnAmount: pair.pencairanAmount,
        difference: pair.pencairanAmount - pair.realAmount,
        realTransactionCount: pair.realTransactionCount,
        pencairanTransactionCount: pair.pencairanTransactionCount,
        status
      }
    })
    .sort(
      (a, b) =>
        a.transaction_date.localeCompare(b.transaction_date) ||
        a.kitchen_name.localeCompare(b.kitchen_name, 'id')
    )

  const kitchenTotalsMap = new Map<string, OpsRealKitchenTotal>()
  for (const row of rows) {
    const current = kitchenTotalsMap.get(row.kitchen_id) ?? {
      kitchenId: row.kitchen_id,
      kitchenName: row.kitchen_name,
      total: 0,
      transactionCount: 0,
      opsBgnTotal: 0,
      opsBgnTransactionCount: 0,
      difference: 0
    }

    current.total += row.amount
    current.transactionCount += row.realTransactionCount
    current.opsBgnTotal += row.opsBgnAmount
    current.opsBgnTransactionCount += row.pencairanTransactionCount
    current.difference = current.opsBgnTotal - current.total
    kitchenTotalsMap.set(row.kitchen_id, current)
  }

  const kitchenTotals = [...kitchenTotalsMap.values()].sort((a, b) =>
    a.kitchenName.localeCompare(b.kitchenName, 'id')
  )

  const kitchenDifferenceTotals = kitchenTotals.map((item) => ({
    kitchenId: item.kitchenId,
    kitchenName: item.kitchenName,
    total: item.difference
  }))

  const reconciliationByKitchen = new Map<string, OpsRealReconciliationKitchen>()
  for (const key of new Set([
    ...pencairanDatePresence,
    ...pencairanRealDatePresence
  ])) {
    const [date, kitchenId] = key.split('|')
    const kitchenName = kitchenNames.get(kitchenId) ?? 'Dapur tidak diketahui'
    const item = reconciliationByKitchen.get(kitchenId) ?? {
      kitchenId,
      kitchenName,
      pencairanDates: 0,
      pencairanRealDates: 0,
      dates: []
    }
    const hasPencairan = pencairanDatePresence.has(key)
    const hasPencairanReal = pencairanRealDatePresence.has(key)

    if (hasPencairan) item.pencairanDates += 1
    if (hasPencairanReal) item.pencairanRealDates += 1
    item.dates.push({ date, hasPencairan, hasPencairanReal })
    reconciliationByKitchen.set(kitchenId, item)
  }

  const reconciliation = [...reconciliationByKitchen.values()]
    .map((item) => ({
      ...item,
      dates: item.dates.sort((a, b) => a.date.localeCompare(b.date))
    }))
    .sort((a, b) => a.kitchenName.localeCompare(b.kitchenName, 'id'))

  const grandTotal = rows.reduce((total, row) => total + row.amount, 0)
  const opsBgnTotal = rows.reduce((total, row) => total + row.opsBgnAmount, 0)

  return {
    rows,
    reconciliation,
    kitchenTotals,
    grandTotal,
    opsBgnTotal,
    sisaOpsPencairan: opsBgnTotal - grandTotal,
    kitchenDifferenceTotals
  }
}
