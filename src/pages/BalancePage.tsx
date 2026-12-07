import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  CalendarClock,
  ChevronDown,
  ClipboardCheck,
  History,
  Pencil,
  Plus,
  RefreshCw,
  Wallet,
  X
} from 'lucide-react'
import { DateRangePicker, type DateRangeValue } from '@/components/ui/date-range-picker'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth/use-auth'
import { useToast } from '@/features/ui/toast-context'
import {
  cancelBalanceEntry,
  getBalanceEntryRevisions,
  getBalanceKitchens,
  getBalanceLedger,
  saveBalanceEntry,
  type BalanceEntryPayload,
  type BalanceEntryRevision,
  type BalanceEntryType,
  type BalanceKitchen,
  type BalanceLedgerEvent
} from '@/features/balance/balance-service'
import { formatCurrency, formatDate, getTodayLocal } from '@/lib/formatters'
import { supabase } from '@/lib/supabase'

type FormMode = 'opening' | 'movement' | 'reconciliation' | 'edit'

const LOW_BALANCE_LIMIT = 100_000_000
const numberFormatter = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })

function toNumber(value: unknown): number {
  return Number(value ?? 0) || 0
}

function digitsOnly(value: string): string {
  return value.replace(/\D/g, '')
}

function displayInputAmount(value: string): string {
  const digits = digitsOnly(value)
  return digits ? numberFormatter.format(Number(digits)) : ''
}

function amountValue(value: string): number {
  return Number(digitsOnly(value) || 0)
}

function eventTitle(event: BalanceLedgerEvent): string {
  switch (event.event_type) {
    case 'opening_balance': return 'Saldo Awal'
    case 'period_inflow': return 'Pemasukan'
    case 'aggregate_outflow': return 'Pencairan Keluar'
    case 'period_closing_balance': return 'Saldo Akhir'
    case 'top_up': return 'Top-up Manual'
    case 'withdrawal': return 'Penarikan Manual'
    case 'reconciliation': return 'Rekonsiliasi Saldo'
    case 'dashboard_expense': return 'Pengeluaran Dashboard'
    case 'dashboard_transfer': return 'Transfer Dashboard'
    case 'maker_disbursement': return 'Pencairan Import'
    case 'operational_disbursement': return 'Pencairan Insentif'
    case 'maker_audit': return 'Audit Import Pencairan'
    case 'auto_rab_payout': return 'RAB - Pencairan'
    case 'auto_ops_arutala': return 'OPS - Arutala'
    case 'auto_ops_pencairan': return 'OPS - Pencairan'
    case 'auto_sppg_incentive': return 'Insentif SPPG'
    case 'auto_pic_incentive': return 'Insentif PIC'
    case 'auto_relawan_salary': return 'Gaji Relawan'
    default: return event.description || 'Mutasi Saldo'
  }
}

function entryTypeLabel(value: unknown): string {
  switch (String(value ?? '')) {
    case 'opening_balance': return 'Saldo Awal'
    case 'top_up': return 'Top-up'
    case 'withdrawal': return 'Penarikan'
    case 'reconciliation': return 'Rekonsiliasi'
    default: return String(value ?? '—')
  }
}

function getBalanceAtDate(events: BalanceLedgerEvent[], date: string): number {
  const eligible = events.filter((event) => event.event_date <= date)
  return eligible.length ? toNumber(eligible[eligible.length - 1].running_balance) : 0
}

function getSnapshotSummary(data: Record<string, unknown> | null): string {
  if (!data) return '—'
  const type = entryTypeLabel(data.entry_type)
  const amount = toNumber(data.amount)
  const description = String(data.description ?? '')
  const status = data.status === 'cancelled' ? ' · Dibatalkan' : ''
  return `${type} · ${formatCurrency(Math.abs(amount))}${description ? ` · ${description}` : ''}${status}`
}

export function BalancePage() {
  const { user } = useAuth()
  const { success, error, warning } = useToast()
  const today = getTodayLocal()
  const [kitchens, setKitchens] = useState<BalanceKitchen[]>([])
  const [kitchenId, setKitchenId] = useState('')
  const [range, setRange] = useState<DateRangeValue>({
    startDate: today,
    endDate: today
  })
  const ledgerThroughDate = range.endDate > today ? range.endDate : today
  const [events, setEvents] = useState<BalanceLedgerEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [loadedKitchenId, setLoadedKitchenId] = useState('')
  const loadedKitchenIdRef = useRef('')
  const ledgerRequestRef = useRef(0)
  const refreshTimerRef = useRef<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [formMode, setFormMode] = useState<FormMode | null>(null)
  const [editingEvent, setEditingEvent] = useState<BalanceLedgerEvent | null>(null)
  const [formEntryType, setFormEntryType] = useState<BalanceEntryType>('top_up')
  const [formDate, setFormDate] = useState(today)
  const [formAmount, setFormAmount] = useState('')
  const [formDescription, setFormDescription] = useState('')
  const [formNote, setFormNote] = useState('')
  const [formReason, setFormReason] = useState('')
  const [formSource, setFormSource] = useState<'admin_checked' | 'kitchen_reported'>('admin_checked')
  const [balanceBasis, setBalanceBasis] = useState<'opening_balance' | 'remaining_balance'>('opening_balance')
  const [historyEvent, setHistoryEvent] = useState<BalanceLedgerEvent | null>(null)
  const [historyRows, setHistoryRows] = useState<BalanceEntryRevision[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)

  const loadKitchens = useCallback(async () => {
    try {
      const rows = await getBalanceKitchens()
      setKitchens(rows)
      setKitchenId((current) => current || '')
    } catch (loadError) {
      console.error(loadError)
      setLoadError('Gagal memuat daftar dapur.')
    }
  }, [])

  const loadLedger = useCallback(async () => {
    if (kitchens.length === 0) {
      ledgerRequestRef.current += 1
      loadedKitchenIdRef.current = ''
      setLoadedKitchenId('')
      setEvents([])
      setLoading(false)
      return
    }

    const requestId = ++ledgerRequestRef.current
    const selectedIds = kitchenId ? [kitchenId] : kitchens.map((kitchen) => kitchen.id)
    const requestKey = kitchenId || '__all__'
    if (loadedKitchenIdRef.current !== requestKey) setLoading(true)

    try {
      // Past-period filtering is client-side. Only a range extending into the future
      // changes the through-date and requires a different ledger query.
      const rows = await getBalanceLedger(selectedIds, ledgerThroughDate)
      if (requestId !== ledgerRequestRef.current) return
      setEvents(rows)
      setLoadError('')
      loadedKitchenIdRef.current = requestKey
      setLoadedKitchenId(requestKey)
    } catch (loadError) {
      if (requestId !== ledgerRequestRef.current) return
      console.error(loadError)
      setLoadError('Gagal memuat mutasi saldo. Periksa koneksi dan akses database.')
    } finally {
      if (requestId === ledgerRequestRef.current) setLoading(false)
    }
  }, [kitchenId, kitchens, ledgerThroughDate])

  useEffect(() => {
    void Promise.resolve().then(loadKitchens)
  }, [loadKitchens])

  useEffect(() => {
    void Promise.resolve().then(loadLedger)
  }, [loadLedger])

  const scheduleLedgerRefresh = useCallback(() => {
    if (refreshTimerRef.current !== null) window.clearTimeout(refreshTimerRef.current)
    refreshTimerRef.current = window.setTimeout(() => {
      refreshTimerRef.current = null
      void loadLedger()
    }, 180)
  }, [loadLedger])

  useEffect(() => {
    if (!kitchenId) return

    const channel = supabase
      .channel(`kitchen-balance-live-${kitchenId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, scheduleLedgerRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'maker_import_batches' }, scheduleLedgerRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'maker_import_batch_rows' }, scheduleLedgerRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kitchen_balance_entries' }, scheduleLedgerRefresh)
      .subscribe()

    // Focus refresh is silent: keep the current ledger visible while fetching.
    window.addEventListener('focus', scheduleLedgerRefresh)

    return () => {
      window.removeEventListener('focus', scheduleLedgerRefresh)
      if (refreshTimerRef.current !== null) {
        window.clearTimeout(refreshTimerRef.current)
        refreshTimerRef.current = null
      }
      void supabase.removeChannel(channel)
    }
  }, [kitchenId, scheduleLedgerRefresh])

  const selectedKitchen = kitchens.find((kitchen) => kitchen.id === kitchenId)
  const isAllKitchens = !kitchenId
  const openingEvents = events.filter(
    (event) => event.event_type === 'opening_balance' && event.status === 'posted'
  )
  const hasOpening = openingEvents.length > 0
  const currentBalance = kitchens.reduce((total, kitchen) => {
    if (kitchenId && kitchen.id !== kitchenId) return total
    const latest = [...events].reverse().find((event) => event.kitchen_id === kitchen.id)
    return total + (latest ? toNumber(latest.running_balance) : 0)
  }, 0)

  const periodEvents = useMemo(
    () => events.filter((event) =>
      event.event_date >= range.startDate &&
      event.event_date <= range.endDate
    ),
    [events, range.endDate, range.startDate]
  )

  const summary = useMemo(() => {
    const scopedKitchenIds = kitchenId ? [kitchenId] : kitchens.map((kitchen) => kitchen.id)
    const balanceAt = (date: string) => scopedKitchenIds.reduce((total, id) => {
      const eligible = events.filter((event) => event.kitchen_id === id && event.event_date <= date)
      return total + (eligible.length ? toNumber(eligible[eligible.length - 1].running_balance) : 0)
    }, 0)
    const beforeStart = scopedKitchenIds.reduce((total, id) => {
      const eligible = events.filter((event) => event.kitchen_id === id && event.event_date < range.startDate)
      const opening = events.find((event) => event.kitchen_id === id && event.event_type === 'opening_balance')
      const value = eligible.length
        ? toNumber(eligible[eligible.length - 1].running_balance)
        : opening && opening.event_date <= range.startDate
          ? toNumber(opening.running_balance)
          : 0
      return total + value
    }, 0)
    const active = periodEvents.filter((event) => event.status === 'posted')
    const sumOutflow = (rows: BalanceLedgerEvent[]) =>
      rows.reduce((total, event) => total + Math.max(0, -toNumber(event.signed_amount)), 0)
    const sumInflow = (rows: BalanceLedgerEvent[]) =>
      rows.reduce((total, event) => total + Math.max(0, toNumber(event.signed_amount)), 0)
    return {
      startBalance: beforeStart,
      endBalance: balanceAt(range.endDate),
      totalOut: sumOutflow(active),
      totalIn: sumInflow(active.filter((event) => event.event_type !== 'opening_balance'))
    }
  }, [events, kitchens, kitchenId, periodEvents, range.endDate, range.startDate])

  const visiblePeriodEvents = useMemo(
    () => periodEvents.filter((event) => event.event_type !== 'auto_audit_hidden'),
    [periodEvents]
  )

  const groupedEvents = useMemo(() => {
    const groups = new Map<string, BalanceLedgerEvent[]>()
    for (const event of visiblePeriodEvents) {
      const group = groups.get(event.event_date) ?? []
      group.push(event)
      groups.set(event.event_date, group)
    }
    return [...groups.entries()]
  }, [visiblePeriodEvents])

  const kitchenGroups = useMemo(() => kitchens.map((kitchen) => ({
    id: kitchen.id,
    name: kitchen.name,
    rows: visiblePeriodEvents.filter((event) => event.kitchen_id === kitchen.id)
  })), [kitchens, visiblePeriodEvents])

  const [expandedKitchens, setExpandedKitchens] = useState<Set<string>>(() => new Set())
  const useKitchenAccordion = isAllKitchens

  function openForm(mode: FormMode) {
    setFormMode(mode)
    setEditingEvent(null)
    setFormDate(today)
    setFormEntryType(mode === 'opening' ? 'opening_balance' : 'top_up')
    setFormAmount('')
    setFormDescription(
      mode === 'opening'
        ? 'Saldo awal VA'
        : mode === 'reconciliation'
          ? 'Selisih rekonsiliasi — belum teridentifikasi'
          : 'Top-up VA'
    )
    setFormNote('')
    setFormReason('')
    setFormSource('admin_checked')
    setBalanceBasis('opening_balance')
  }

  function openEditForm(event: BalanceLedgerEvent) {
    if (!event.entry_id || event.status !== 'posted' || !event.editable) return
    const entryType = event.event_type as BalanceEntryType
    setBalanceBasis(event.balance_basis ?? 'opening_balance')
    setFormMode('edit')
    setEditingEvent(event)
    setFormEntryType(entryType)
    setFormDate(event.balance_as_of_date ?? event.event_date)
    setFormAmount(String(
      entryType === 'reconciliation'
        ? toNumber(event.actual_balance)
        : entryType === 'opening_balance'
          ? toNumber(event.balance_input_amount ?? event.signed_amount)
          : Math.abs(toNumber(event.signed_amount))
    ))
    setFormDescription(event.description)
    setFormNote(event.note ?? '')
    setFormReason('')
    setFormSource(event.reconciliation_source ?? 'admin_checked')
  }

  function closeForm() {
    if (saving) return
    setFormMode(null)
    setEditingEvent(null)
  }

  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user?.id || !kitchenId || !formMode) return

    const isReconciliation =
      formMode === 'reconciliation' ||
      (formMode === 'edit' && editingEvent?.event_type === 'reconciliation')
    const amount = amountValue(formAmount)
    if (!formAmount.trim() || !Number.isSafeInteger(amount)) {
      error('Nominal belum valid', 'Masukkan nominal berupa angka bulat.')
      return
    }
    if (!isReconciliation && amount <= 0) {
      error('Nominal belum valid', 'Nominal harus lebih besar dari nol.')
      return
    }
    if (formDescription.trim().length < 2) {
      error('Keterangan wajib diisi', 'Isi keterangan minimal 2 karakter.')
      return
    }
    if (formMode === 'edit' && formReason.trim().length < 3) {
      error('Alasan perubahan wajib diisi', 'Isi alasan minimal 3 karakter.')
      return
    }

    let signedAmount = amount
    let entryType: BalanceEntryType = formEntryType
    let expectedBalance: number | null = null
    let actualBalance: number | null = null
    let reconciliationSource: 'admin_checked' | 'kitchen_reported' | null = null

    if (isReconciliation) {
      entryType = 'reconciliation'
      expectedBalance = formMode === 'edit' && editingEvent
        ? toNumber(editingEvent.expected_balance)
        : getBalanceAtDate(events, formDate)
      actualBalance = amount
      signedAmount = actualBalance - expectedBalance
      reconciliationSource = formSource
    } else if (entryType === 'withdrawal') {
      signedAmount = -amount
    }

    const payload: BalanceEntryPayload = {
      kitchen_id: kitchenId,
      entry_type: entryType,
      entry_date: formDate,
      amount: signedAmount,
      description: formDescription.trim(),
      note: formNote.trim() || null,
      status: 'posted',
      reconciliation_expected_balance: expectedBalance,
      reconciliation_actual_balance: actualBalance,
      reconciliation_source: reconciliationSource,
      balance_basis: entryType === 'opening_balance' ? balanceBasis : 'opening_balance',
      ...(formMode === 'edit' ? { last_change_reason: formReason.trim() } : {})
    }

    setSaving(true)
    try {
      await saveBalanceEntry(
        payload,
        user.id,
        formMode === 'edit' ? editingEvent?.entry_id ?? undefined : undefined
      )
      setFormMode(null)
      setEditingEvent(null)
      await loadLedger()
      success(
        formMode === 'edit' ? 'Mutasi saldo diperbarui' : 'Mutasi saldo disimpan',
        'Perubahan sudah masuk ke timeline dan perhitungan saldo.'
      )
    } catch (saveError) {
      console.error(saveError)
      error(
        'Gagal menyimpan saldo',
        saveError instanceof Error ? saveError.message : 'Periksa kembali data yang dimasukkan.'
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleCancelEntry(event: BalanceLedgerEvent) {
    if (!event.entry_id || event.event_type === 'opening_balance') return
    const confirmed = window.confirm(
      `Batalkan mutasi "${event.description}" sebesar ${formatCurrency(toNumber(event.amount))}? Mutasi tidak akan dihapus dari riwayat.`
    )
    if (!confirmed) return
    const reason = window.prompt('Alasan pembatalan (minimal 3 karakter):')?.trim() ?? ''
    if (reason.length < 3) {
      warning('Pembatalan tidak dilakukan', 'Alasan pembatalan wajib diisi minimal 3 karakter.')
      return
    }

    try {
      await cancelBalanceEntry(event.entry_id, reason)
      await loadLedger()
      success('Mutasi dibatalkan', 'Riwayat tetap tersimpan dan saldo dihitung ulang.')
    } catch (cancelError) {
      console.error(cancelError)
      error(
        'Gagal membatalkan mutasi',
        cancelError instanceof Error ? cancelError.message : 'Silakan coba kembali.'
      )
    }
  }

  async function openHistory(event: BalanceLedgerEvent) {
    if (!event.entry_id) return
    setHistoryEvent(event)
    setHistoryRows([])
    setHistoryLoading(true)
    try {
      const rows = await getBalanceEntryRevisions(event.entry_id)
      setHistoryRows(rows)
    } catch (historyError) {
      console.error(historyError)
      error('Riwayat perubahan tidak dapat dimuat', 'Periksa koneksi dan akses database.')
    } finally {
      setHistoryLoading(false)
    }
  }

  const requestKey = kitchenId || '__all__'
  const isLedgerLoading = loading || (kitchens.length > 0 && loadedKitchenId !== requestKey)
  const lowBalance = hasOpening && (isAllKitchens
    ? openingEvents.some((opening) => {
        const latest = [...events].reverse().find((event) => event.kitchen_id === opening.kitchen_id)
        return latest ? toNumber(latest.running_balance) < LOW_BALANCE_LIMIT : false
      })
    : currentBalance < LOW_BALANCE_LIMIT)
  const timelinePeriodLabel = range.startDate === range.endDate
    ? formatDate(range.startDate)
    : `${formatDate(range.startDate)} – ${formatDate(range.endDate)}`

  function buildPeriodStatement(targetKitchenId: string): BalanceLedgerEvent[] {
    const kitchenEvents = events.filter((event) => event.kitchen_id === targetKitchenId)
    const beforeStart = kitchenEvents.filter((event) => event.event_date < range.startDate)
    const openingEvent = kitchenEvents.find((event) =>
      event.event_type === 'opening_balance' && event.event_date <= range.endDate
    )
    const startingEvent = beforeStart[beforeStart.length - 1] ??
      (openingEvent && openingEvent.event_date <= range.startDate ? openingEvent : null)
    const startBalance = startingEvent ? toNumber(startingEvent.running_balance) : 0
    const periodRows = kitchenEvents.filter((event) =>
      event.event_date >= range.startDate &&
      event.event_date <= range.endDate &&
      event.status === 'posted' &&
      event.event_type !== 'opening_balance'
    )
    const totalIn = periodRows.reduce((sum, event) => sum + Math.max(0, toNumber(event.signed_amount)), 0)
    const totalOut = periodRows.reduce((sum, event) => sum + Math.max(0, -toNumber(event.signed_amount)), 0)
    const endingEvent = kitchenEvents.filter((event) => event.event_date <= range.endDate).at(-1)
    const endBalance = endingEvent ? toNumber(endingEvent.running_balance) : startBalance
    const reference = endingEvent ?? startingEvent ?? kitchenEvents[0]
    if (!reference) return []

    const makeRow = (
      eventType: string,
      id: string,
      title: string,
      signedAmount: number,
      runningBalance: number,
      date: string
    ): BalanceLedgerEvent => ({
      ...reference,
      event_id: id,
      entry_id: null,
      event_date: date,
      event_at: date,
      event_type: eventType,
      description: title,
      note: null,
      amount: Math.abs(signedAmount),
      signed_amount: signedAmount,
      status: 'posted',
      editable: false,
      running_balance: runningBalance
    })

    const openingRow = makeRow(
      'opening_balance',
      `period-opening-${targetKitchenId}-${range.startDate}`,
      'Saldo Awal',
      0,
      startBalance,
      range.startDate
    )
    const inflowRow = makeRow(
      'period_inflow',
      `period-inflow-${targetKitchenId}-${range.startDate}-${range.endDate}`,
      'Pemasukan',
      totalIn,
      startBalance + totalIn,
      range.endDate
    )
    const outflowRow = makeRow(
      'aggregate_outflow',
      `period-outflow-${targetKitchenId}-${range.startDate}-${range.endDate}`,
      'Pencairan Keluar',
      -totalOut,
      endBalance,
      range.endDate
    )
    const closingRow = makeRow(
      'period_closing_balance',
      `period-closing-${targetKitchenId}-${range.startDate}-${range.endDate}`,
      'Saldo Akhir',
      0,
      endBalance,
      range.endDate
    )
    return [openingRow, inflowRow, outflowRow, closingRow]
  }

  function aggregateDailyOutflows(rows: BalanceLedgerEvent[]): BalanceLedgerEvent[] {
    const byDate = new Map<string, BalanceLedgerEvent[]>()
    for (const event of rows) {
      const dayRows = byDate.get(event.event_date) ?? []
      dayRows.push(event)
      byDate.set(event.event_date, dayRows)
    }

    return [...byDate.entries()].flatMap(([date, dayRows]) => {
      const inboundRows = dayRows.filter((event) => toNumber(event.signed_amount) >= 0)
      const cancelledOutflows = dayRows.filter((event) =>
        event.status === 'cancelled' && toNumber(event.signed_amount) < 0
      )
      const postedOutflows = dayRows.filter((event) =>
        event.status === 'posted' && toNumber(event.signed_amount) < 0
      )
      if (postedOutflows.length === 0) return dayRows

      const totalOut = postedOutflows.reduce((total, event) => total + Math.abs(toNumber(event.signed_amount)), 0)
      const lastEvent = postedOutflows[postedOutflows.length - 1]
      const aggregate: BalanceLedgerEvent = {
        ...lastEvent,
        event_id: `aggregate-outflow-${lastEvent.kitchen_id}-${date}`,
        entry_id: null,
        event_type: 'aggregate_outflow',
        description: 'Pencairan Keluar',
        note: null,
        amount: totalOut,
        signed_amount: -totalOut,
        editable: false,
        running_balance: dayRows[dayRows.length - 1]?.running_balance ?? lastEvent.running_balance
      }
      return [...inboundRows, ...cancelledOutflows, aggregate].sort((a, b) =>
        a.event_at.localeCompare(b.event_at) ||
        (a.event_type === 'aggregate_outflow' ? 1 : b.event_type === 'aggregate_outflow' ? -1 : a.event_order - b.event_order)
      )
    })
  }

  function aggregatePeriodOutflow(rows: BalanceLedgerEvent[]): BalanceLedgerEvent[] {
    const postedOutflows = rows.filter((event) =>
      event.status === 'posted' && toNumber(event.signed_amount) < 0
    )
    if (postedOutflows.length === 0) return []

    const totalOut = postedOutflows.reduce((total, event) => total + Math.abs(toNumber(event.signed_amount)), 0)
    const lastEvent = postedOutflows[postedOutflows.length - 1]
    const aggregate: BalanceLedgerEvent = {
      ...lastEvent,
      event_id: `aggregate-period-outflow-${lastEvent.kitchen_id}-${range.startDate}-${range.endDate}`,
      entry_id: null,
      event_date: range.endDate,
      event_type: 'aggregate_outflow',
      description: 'Pencairan Keluar',
      note: null,
      amount: totalOut,
      signed_amount: -totalOut,
      editable: false,
      running_balance: lastEvent.running_balance
    }
    return [aggregate]
  }

  function renderBalanceRow(event: BalanceLedgerEvent, showKitchen: boolean) {
    const signed = toNumber(event.signed_amount)
    const inbound = signed > 0
    const outbound = signed < 0
    const cancelled = event.status === 'cancelled'
    const canEdit = event.editable && Boolean(event.entry_id) && !cancelled
    const kitchenName = kitchens.find((kitchen) => kitchen.id === event.kitchen_id)?.name ?? '—'
    const autoEvent = event.event_type.startsWith('auto_')
    return (
      <tr key={event.event_id} className={cancelled ? 'is-cancelled' : ''}>
        {showKitchen ? <td>{kitchenName}</td> : null}
        <td>
          <div className="balance-activity-cell">
            <strong>{eventTitle(event)}</strong>
            {!autoEvent && event.description && event.event_type !== 'opening_balance' ? <span>{event.description}</span> : null}
            {!autoEvent && event.note ? <small>{event.note}</small> : null}
            {event.event_type === 'reconciliation' ? <small className="balance-unverified-note">Selisih belum teridentifikasi</small> : null}
            {cancelled ? <small className="balance-cancelled-label">Dibatalkan · tidak dihitung</small> : null}
            {isAllKitchens ? <small>{formatDate(event.event_date)}</small> : null}
          </div>
        </td>
        <td className="is-number">
          {inbound ? <strong className={cancelled ? 'balance-strike' : 'balance-positive'}>{formatCurrency(Math.abs(signed))}</strong> : '—'}
        </td>
        <td className="is-number">
          {outbound ? <strong className={cancelled ? 'balance-strike' : ''}>{formatCurrency(Math.abs(signed))}</strong> : '—'}
        </td>
        <td className="is-number balance-running-cell"><strong>{formatCurrency(toNumber(event.running_balance))}</strong></td>
        <td className="is-actions">
          <div className="balance-row-actions">
            {canEdit ? (
              <button type="button" className="balance-row-action" onClick={() => openEditForm(event)} title="Edit mutasi" aria-label="Edit mutasi"><Pencil aria-hidden="true" /></button>
            ) : null}
            {event.entry_id ? (
              <button type="button" className="balance-row-action" onClick={() => void openHistory(event)} title="Riwayat perubahan" aria-label="Riwayat perubahan"><History aria-hidden="true" /></button>
            ) : null}
            {canEdit && event.event_type !== 'opening_balance' ? (
              <button type="button" className="balance-row-action is-danger" onClick={() => void handleCancelEntry(event)} title="Batalkan mutasi" aria-label="Batalkan mutasi"><X aria-hidden="true" /></button>
            ) : null}
          </div>
        </td>
      </tr>
    )
  }

  return (
    <div className="balance-page app-page--small">
      <section className="balance-filter-panel" aria-label="Filter saldo">
        <div className="balance-field">
          <select
            aria-label="Dapur"
            value={kitchenId}
            onChange={(event) => {
              setEvents([])
              setLoading(true)
              setKitchenId(event.target.value)
            }}
            disabled={kitchens.length === 0}
          >
            <option value="">Semua dapur</option>
            {kitchens.map((kitchen) => (
              <option value={kitchen.id} key={kitchen.id}>{kitchen.name}</option>
            ))}
          </select>
        </div>
        <div className="balance-date-filter">
          <DateRangePicker
            value={range}
            onChange={setRange}
            className="balance-date-range"
            placeholder="Pilih rentang tanggal"
            ariaLabel="Periode timeline"
          />
        </div>
        <div className="balance-filter-actions">
          {isAllKitchens ? null : hasOpening ? (
            <>
              <button type="button" className="balance-button" onClick={() => openForm('movement')}>
                <Plus aria-hidden="true" /> Tambah Mutasi
              </button>
              <button type="button" className="balance-button balance-button-primary" onClick={() => openForm('reconciliation')}>
                <ClipboardCheck aria-hidden="true" /> Rekonsiliasi
              </button>
            </>
          ) : (
            <button type="button" className="balance-button balance-button-primary" onClick={() => openForm('opening')}>
              <Wallet aria-hidden="true" /> Input Saldo Awal
            </button>
          )}
        </div>
        <button type="button" className="balance-icon-button" onClick={() => void loadLedger()} disabled={loading} aria-label="Muat ulang saldo" title="Muat ulang">
          <RefreshCw aria-hidden="true" />
        </button>
      </section>

      {loadError ? <div className="balance-error" role="alert">{loadError}</div> : null}

      {!hasOpening && !isLedgerLoading && kitchenId ? (
        <section className="balance-first-entry">
          <div className="balance-first-entry-icon"><Wallet aria-hidden="true" /></div>
          <div>
            <h3>Saldo awal belum dicatat</h3>
          </div>
        </section>
      ) : null}

      {lowBalance ? (
        <section className="balance-alert" role="status">
          <AlertTriangle aria-hidden="true" />
          <div>
            <strong>Saldo VA di bawah Rp100 juta</strong>
            <p>Saldo terakhir tercatat {formatCurrency(currentBalance)}. Dapur perlu menyiapkan laporan pengajuan top-up.</p>
          </div>
        </section>
      ) : null}

      {kitchenId ? (
        <section className="balance-summary-grid" aria-label="Ringkasan saldo periode">
          {isLedgerLoading ? (
            Array.from({ length: 4 }, (_, index) => (
              <div className="balance-summary-card" key={index}>
                <Skeleton className="balance-skeleton-label" />
                <Skeleton className="balance-skeleton-value" />
              </div>
            ))
          ) : (
            <>
              <article className="balance-summary-card">
                <span>Saldo Awal Periode</span>
                <strong>{formatCurrency(summary.startBalance)}</strong>
              </article>
              <article className="balance-summary-card">
                <span>Total Pemasukan</span>
                <strong className="balance-positive">{formatCurrency(summary.totalIn)}</strong>
              </article>
              <article className="balance-summary-card">
                <span>Total Pengurangan</span>
                <strong>{formatCurrency(summary.totalOut)}</strong>
              </article>
              <article className="balance-summary-card balance-summary-card-emphasis">
                <span>Saldo Akhir Periode</span>
                <strong>{formatCurrency(summary.endBalance)}</strong>
              </article>
            </>
          )}
        </section>
      ) : null}

      <section className="balance-timeline-panel">
        <div className="balance-panel-heading">
          <div>
            <h3>Timeline Mutasi Saldo</h3>
            <p>{selectedKitchen?.name ?? 'Semua Dapur'} · {timelinePeriodLabel}</p>
          </div>
        </div>

        {isLedgerLoading ? (
          <div className="balance-loading-list" role="status" aria-label="Memuat timeline">
            {Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="balance-loading-row" />)}
          </div>
        ) : !events.some((event) => event.event_date <= range.endDate) ? (
          <div className="balance-empty">
            <CalendarClock aria-hidden="true" />
            <strong>{hasOpening ? 'Tidak ada mutasi pada periode ini' : 'Belum ada data saldo'}</strong>
            <span>{hasOpening ? 'Saldo tetap mengikuti saldo terakhir sebelum periode yang dipilih.' : 'Pilih satu dapur untuk mencatat saldo awal.'}</span>
          </div>
        ) : (
          <div className="balance-table-scroll">
            <table className="balance-table">
              <thead>
                <tr>
                  {isAllKitchens ? <th>Dapur</th> : null}
                  <th>Aktivitas</th>
                  <th className="is-number">Masuk</th>
                  <th className="is-number">Keluar</th>
                  <th className="is-number">Saldo Berjalan</th>
                  <th className="is-actions">Aksi</th>
                </tr>
              </thead>
              {isAllKitchens ? kitchenGroups.map((group) => {
                const expanded = expandedKitchens.has(group.id)
                return (
                  <tbody key={group.id}>
                    <tr className="balance-kitchen-group-row">
                      <td colSpan={6}>
                        <button
                          type="button"
                          className={`balance-kitchen-group-toggle${expanded ? ' is-expanded' : ''}`}
                          aria-expanded={expanded}
                          onClick={() => setExpandedKitchens((current) => {
                            const next = new Set(current)
                            if (next.has(group.id)) next.delete(group.id)
                            else next.add(group.id)
                            return next
                          })}
                        >
                          <span>{group.name}</span>
                          <small>Ringkasan periode</small>
                          <ChevronDown aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                    {expanded ? buildPeriodStatement(group.id).map((event) => renderBalanceRow(event, false)) : null}
                  </tbody>
                )
              }) : (
                <tbody>{buildPeriodStatement(kitchenId).map((event) => renderBalanceRow(event, false))}</tbody>
              )}
            </table>
          </div>
        )}
      </section>

      {formMode ? (
        <div className="balance-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeForm()
        }}>
          <section className="balance-modal" role="dialog" aria-modal="true" aria-labelledby="balance-form-title">
            <header className="balance-modal-heading">
              <div>
                <span className="balance-eyebrow">MUTASI SALDO</span>
                <h3 id="balance-form-title">
                  {formMode === 'opening' ? 'Input Saldo Awal' :
                    formMode === 'movement' ? 'Tambah Mutasi' :
                      formMode === 'reconciliation' ? 'Rekonsiliasi Saldo Aktual' : 'Edit Mutasi Saldo'}
                </h3>
              </div>
              <button type="button" className="balance-modal-close" onClick={closeForm} aria-label="Tutup">
                <X aria-hidden="true" />
              </button>
            </header>

            <form className="balance-form" onSubmit={(event) => void handleFormSubmit(event)}>
              <div className="balance-form-grid">
                <label className="balance-field balance-field-full">
                  <span>Dapur</span>
                  <input value={selectedKitchen?.name ?? ''} disabled />
                </label>

                {formMode === 'movement' || (
                  formMode === 'edit' &&
                  editingEvent?.event_type !== 'opening_balance' &&
                  editingEvent?.event_type !== 'reconciliation'
                ) ? (
                  <label className="balance-field balance-field-full">
                    <span>Jenis Mutasi</span>
                    <select value={formEntryType} onChange={(event) => {
                      const nextType = event.target.value as BalanceEntryType
                      setFormEntryType(nextType)
                      setFormDescription(nextType === 'top_up' ? 'Top-up VA' : 'Penarikan kembali')
                    }}>
                      <option value="top_up">Penambahan / Top-up VA</option>
                      <option value="withdrawal">Penarikan kembali dari VA</option>
                    </select>
                  </label>
                ) : null}

                {(formMode === 'opening' || (formMode === 'edit' && editingEvent?.event_type === 'opening_balance')) ? (
                  <label className="balance-field balance-field-full">
                    <span>Jenis nominal saldo</span>
                    <select value={balanceBasis} onChange={(event) => setBalanceBasis(event.target.value as 'opening_balance' | 'remaining_balance')}>
                      <option value="opening_balance">Saldo Awal (sebelum pengurangan)</option>
                      <option value="remaining_balance">Saldo Sisa (setelah pengurangan)</option>
                    </select>
                  </label>
                ) : null}

                <label className="balance-field">
                  <span>Tanggal</span>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(event) => setFormDate(event.target.value)}
                    disabled={
                      formMode === 'edit' &&
                      (editingEvent?.event_type === 'reconciliation' ||
                        editingEvent?.event_type === 'opening_balance')
                    }
                    required
                  />
                </label>

                {formMode === 'reconciliation' || (
                  formMode === 'edit' && editingEvent?.event_type === 'reconciliation'
                ) ? (
                  <label className="balance-field">
                    <span>Saldo Aktual VA</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={displayInputAmount(formAmount)}
                      onChange={(event) => setFormAmount(digitsOnly(event.target.value))}
                      placeholder="Masukkan saldo aktual"
                      required
                    />
                  </label>
                ) : (
                  <label className="balance-field">
                    <span>{formEntryType === 'withdrawal' ? 'Nominal Penarikan' : formMode === 'opening' || (formMode === 'edit' && editingEvent?.event_type === 'opening_balance') ? balanceBasis === 'remaining_balance' ? 'Nominal Saldo Sisa' : 'Nominal Saldo Awal' : 'Nominal'}</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={displayInputAmount(formAmount)}
                      onChange={(event) => setFormAmount(digitsOnly(event.target.value))}
                      placeholder="Masukkan nominal"
                      required
                    />
                  </label>
                )}

                {(formMode === 'reconciliation' || (
                  formMode === 'edit' && editingEvent?.event_type === 'reconciliation'
                )) ? (
                  <>
                    <div className="balance-preview-card balance-field-full">
                      <span>Saldo menurut sistem</span>
                      <strong>{formatCurrency(
                        formMode === 'edit' && editingEvent
                          ? toNumber(editingEvent.expected_balance)
                          : getBalanceAtDate(events, formDate)
                      )}</strong>
                      <small>Selisih dihitung otomatis setelah saldo aktual dimasukkan.</small>
                    </div>
                    <label className="balance-field balance-field-full">
                      <span>Sumber pengecekan</span>
                      <select value={formSource} onChange={(event) => setFormSource(event.target.value as 'admin_checked' | 'kitchen_reported')}>
                        <option value="admin_checked">Dicek langsung oleh Admin</option>
                        <option value="kitchen_reported">Dilaporkan oleh Dapur</option>
                      </select>
                    </label>
                  </>
                ) : null}

                <label className="balance-field balance-field-full">
                  <span>Keterangan</span>
                  <input
                    value={formDescription}
                    onChange={(event) => setFormDescription(event.target.value)}
                    maxLength={180}
                    required
                  />
                </label>
                <label className="balance-field balance-field-full">
                  <span>Catatan</span>
                  <textarea
                    value={formNote}
                    onChange={(event) => setFormNote(event.target.value)}
                    rows={2}
                    placeholder="Catatan tambahan (opsional)"
                  />
                </label>
                {formMode === 'edit' ? (
                  <label className="balance-field balance-field-full">
                    <span>Alasan perubahan <em>Wajib</em></span>
                    <textarea
                      value={formReason}
                      onChange={(event) => setFormReason(event.target.value)}
                      rows={2}
                      minLength={3}
                      placeholder="Jelaskan alasan koreksi..."
                      required
                    />
                  </label>
                ) : null}
              </div>
              <footer className="balance-modal-actions">
                <button type="button" className="balance-button" onClick={closeForm} disabled={saving}>Batal</button>
                <button type="submit" className="balance-button balance-button-primary" disabled={saving}>
                  {saving ? 'Menyimpan...' : formMode === 'edit' ? 'Simpan Perubahan' : 'Simpan'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      ) : null}

      {historyEvent ? (
        <div className="balance-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setHistoryEvent(null)
        }}>
          <section className="balance-modal balance-history-modal" role="dialog" aria-modal="true" aria-labelledby="balance-history-title">
            <header className="balance-modal-heading">
              <div>
                <span className="balance-eyebrow">AUDIT TRAIL</span>
                <h3 id="balance-history-title">Riwayat Perubahan</h3>
                <p>{historyEvent.description}</p>
              </div>
              <button type="button" className="balance-modal-close" onClick={() => setHistoryEvent(null)} aria-label="Tutup">
                <X aria-hidden="true" />
              </button>
            </header>
            {historyLoading ? (
              <div className="balance-history-list">
                <Skeleton className="balance-loading-row" />
                <Skeleton className="balance-loading-row" />
              </div>
            ) : historyRows.length === 0 ? (
              <div className="balance-empty">Belum ada riwayat perubahan.</div>
            ) : (
              <div className="balance-history-list">
                {historyRows.map((revision) => (
                  <article className="balance-history-item" key={revision.id}>
                    <div className="balance-history-item-heading">
                      <strong>{revision.action === 'created' ? 'Dibuat' : revision.action === 'cancelled' ? 'Dibatalkan' : 'Diperbarui'}</strong>
                      <time>{new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(revision.occurred_at))}</time>
                    </div>
                    <span>{revision.actor_name}</span>
                    <p>{revision.change_reason}</p>
                    {revision.before_data ? (
                      <small>Sebelum: {getSnapshotSummary(revision.before_data)}</small>
                    ) : null}
                    <small>Sesudah: {getSnapshotSummary(revision.after_data)}</small>
                  </article>
                ))}
              </div>
            )}
            <footer className="balance-modal-actions">
              <button type="button" className="balance-button balance-button-primary" onClick={() => setHistoryEvent(null)}>Tutup</button>
            </footer>
          </section>
        </div>
      ) : null}
    </div>
  )
}
