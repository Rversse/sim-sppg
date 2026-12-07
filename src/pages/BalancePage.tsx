import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  CalendarClock,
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

function timeLabel(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit'
  }).format(date)
}

function eventTitle(event: BalanceLedgerEvent): string {
  switch (event.event_type) {
    case 'opening_balance': return 'Saldo Awal'
    case 'top_up': return 'Top-up Manual'
    case 'withdrawal': return 'Penarikan Manual'
    case 'reconciliation': return 'Rekonsiliasi Saldo'
    case 'dashboard_expense': return 'Pengeluaran Dashboard'
    case 'dashboard_transfer': return 'Transfer Dashboard'
    case 'maker_disbursement': return 'Pencairan Import'
    case 'operational_disbursement': return 'Pencairan Insentif'
    case 'maker_audit': return 'Audit Import Pencairan'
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
  const [historyEvent, setHistoryEvent] = useState<BalanceLedgerEvent | null>(null)
  const [historyRows, setHistoryRows] = useState<BalanceEntryRevision[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)

  const loadKitchens = useCallback(async () => {
    try {
      const rows = await getBalanceKitchens()
      setKitchens(rows)
      setKitchenId((current) => current || rows[0]?.id || '')
    } catch (loadError) {
      console.error(loadError)
      setLoadError('Gagal memuat daftar dapur.')
    }
  }, [])

  const loadLedger = useCallback(async () => {
    if (!kitchenId) {
      ledgerRequestRef.current += 1
      loadedKitchenIdRef.current = ''
      setLoadedKitchenId('')
      setEvents([])
      setLoading(false)
      return
    }

    const requestId = ++ledgerRequestRef.current
    if (loadedKitchenIdRef.current !== kitchenId) setLoading(true)

    try {
      // Past-period filtering is client-side. Only a range extending into the future
      // changes the through-date and requires a different ledger query.
      const rows = await getBalanceLedger(kitchenId, ledgerThroughDate)
      if (requestId !== ledgerRequestRef.current) return
      setEvents(rows)
      setLoadError('')
      loadedKitchenIdRef.current = kitchenId
      setLoadedKitchenId(kitchenId)
    } catch (loadError) {
      if (requestId !== ledgerRequestRef.current) return
      console.error(loadError)
      setLoadError('Gagal memuat mutasi saldo. Periksa koneksi dan akses database.')
    } finally {
      if (requestId === ledgerRequestRef.current) setLoading(false)
    }
  }, [kitchenId, ledgerThroughDate])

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
  const openingEvent = events.find(
    (event) => event.event_type === 'opening_balance' && event.status === 'posted'
  )
  const latestEvent = events[events.length - 1]
  const currentBalance = latestEvent ? toNumber(latestEvent.running_balance) : 0

  const periodEvents = useMemo(
    () => events.filter((event) =>
      event.event_date >= range.startDate &&
      event.event_date <= range.endDate
    ),
    [events, range.endDate, range.startDate]
  )

  const summary = useMemo(() => {
    const beforePeriod = events.filter((event) => event.event_date < range.startDate)
    const firstOpening = events.find(
      (event) => event.event_type === 'opening_balance' && event.status === 'posted'
    )
    const startBalance = beforePeriod.length
      ? toNumber(beforePeriod[beforePeriod.length - 1].running_balance)
      : firstOpening && firstOpening.event_date <= range.startDate
        ? toNumber(firstOpening.running_balance)
        : 0
    const throughPeriod = events.filter((event) => event.event_date <= range.endDate)
    const endBalance = throughPeriod.length
      ? toNumber(throughPeriod[throughPeriod.length - 1].running_balance)
      : startBalance
    const active = periodEvents.filter((event) => event.status === 'posted')
    const sumOutflow = (rows: BalanceLedgerEvent[]) =>
      rows.reduce((total, event) => total + Math.max(0, -toNumber(event.signed_amount)), 0)
    const sumInflow = (rows: BalanceLedgerEvent[]) =>
      rows.reduce((total, event) => total + Math.max(0, toNumber(event.signed_amount)), 0)
    const dashboard = active.filter((event) => event.source_type === 'dashboard')
    const maker = active.filter((event) => event.source_type === 'maker_import')
    const audit = active.filter((event) => event.source_type === 'maker_audit')
    const incomingManual = active.filter(
      (event) => event.source_type === 'manual' && event.event_type !== 'opening_balance'
    )

    return {
      startBalance,
      endBalance,
      dashboardOut: sumOutflow(dashboard),
      makerOut: sumOutflow(maker),
      auditOut: sumOutflow(audit),
      manualIn: sumInflow(incomingManual),
      totalOut: sumOutflow(active),
      totalIn: sumInflow(active.filter((event) => event.event_type !== 'opening_balance'))
    }
  }, [events, periodEvents, range.endDate, range.startDate])

  const groupedEvents = useMemo(() => {
    const groups = new Map<string, BalanceLedgerEvent[]>()
    for (const event of periodEvents) {
      const group = groups.get(event.event_date) ?? []
      group.push(event)
      groups.set(event.event_date, group)
    }
    return [...groups.entries()]
  }, [periodEvents])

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
  }

  function openEditForm(event: BalanceLedgerEvent) {
    if (!event.entry_id || event.status !== 'posted' || !event.editable) return
    const entryType = event.event_type as BalanceEntryType
    setFormMode('edit')
    setEditingEvent(event)
    setFormEntryType(entryType)
    setFormDate(event.event_date)
    setFormAmount(String(
      entryType === 'reconciliation'
        ? toNumber(event.actual_balance)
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

  const isLedgerLoading = loading || (Boolean(kitchenId) && loadedKitchenId !== kitchenId)
  const hasOpening = loadedKitchenId === kitchenId && Boolean(openingEvent)
  const lowBalance = hasOpening && currentBalance < LOW_BALANCE_LIMIT
  const timelinePeriodLabel = range.startDate === range.endDate
    ? formatDate(range.startDate)
    : `${formatDate(range.startDate)} – ${formatDate(range.endDate)}`

  return (
    <div className="balance-page">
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
            {kitchens.length === 0 ? <option value="">Tidak ada dapur aktif</option> : null}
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
          {hasOpening ? (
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

      <section className="balance-summary-grid" aria-label="Ringkasan saldo periode">
        {isLedgerLoading ? (
          Array.from({ length: 6 }, (_, index) => (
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
              <span>Pengurangan Dashboard</span>
              <strong>{formatCurrency(summary.dashboardOut)}</strong>
            </article>
            <article className="balance-summary-card">
              <span>Import Pencairan</span>
              <strong>{formatCurrency(summary.makerOut)}</strong>
            </article>
            <article className="balance-summary-card">
              <span>Audit Maker</span>
              <strong>{formatCurrency(summary.auditOut)}</strong>
            </article>
            <article className="balance-summary-card">
              <span>Mutasi Masuk</span>
              <strong className="balance-positive">{formatCurrency(summary.manualIn)}</strong>
            </article>
            <article className="balance-summary-card balance-summary-card-emphasis">
              <span>Saldo Akhir Periode</span>
              <strong>{formatCurrency(summary.endBalance)}</strong>
            </article>
          </>
        )}
      </section>

      {!isLedgerLoading && hasOpening ? (
        <div className="balance-period-totals">
          <span>Total pengurangan: <strong>{formatCurrency(summary.totalOut)}</strong></span>
          <span>Total penambahan: <strong className="balance-positive">{formatCurrency(summary.totalIn)}</strong></span>
          <span>Saldo terakhir: <strong>{formatCurrency(currentBalance)}</strong></span>
        </div>
      ) : null}

      <section className="balance-timeline-panel">
        <div className="balance-panel-heading">
          <div>
            <h3>Timeline Mutasi Saldo</h3>
            <p>{selectedKitchen?.name ?? 'Pilih dapur'} · {timelinePeriodLabel}</p>
          </div>
        </div>

        {isLedgerLoading ? (
          <div className="balance-loading-list" role="status" aria-label="Memuat timeline">
            {Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="balance-loading-row" />)}
          </div>
        ) : !hasOpening ? (
          <div className="balance-empty">
            <Wallet aria-hidden="true" />
            <strong>Belum ada data saldo</strong>
            <span>Input saldo awal untuk mengaktifkan timeline mutasi dapur ini.</span>
          </div>
        ) : groupedEvents.length === 0 ? (
          <div className="balance-empty">
            <CalendarClock aria-hidden="true" />
            <strong>Tidak ada mutasi pada periode ini</strong>
            <span>Saldo tetap mengikuti saldo terakhir sebelum periode yang dipilih.</span>
          </div>
        ) : (
          <div className="balance-table-scroll">
            <table className="balance-table">
              <thead>
                <tr>
                  <th>Tanggal / Waktu</th>
                  <th>Aktivitas</th>
                  <th>Sumber</th>
                  <th className="is-number">Masuk</th>
                  <th className="is-number">Keluar</th>
                  <th className="is-number">Saldo Berjalan</th>
                  <th className="is-actions">Aksi</th>
                </tr>
              </thead>
              {groupedEvents.map(([date, dayEvents]) => (
                <tbody key={date}>
                  <tr className="balance-day-heading">
                    <td colSpan={7}>{formatDate(date)}</td>
                  </tr>
                  {dayEvents.map((event) => {
                    const signed = toNumber(event.signed_amount)
                    const inbound = signed > 0
                    const outbound = signed < 0
                    const cancelled = event.status === 'cancelled'
                    const canEdit = event.editable && Boolean(event.entry_id) && !cancelled
                    return (
                      <tr key={event.event_id} className={cancelled ? 'is-cancelled' : ''}>
                        <td>
                          <div className="balance-time-cell">
                            <strong>{formatDate(event.event_date)}</strong>
                            <small>{timeLabel(event.event_at)}</small>
                          </div>
                        </td>
                        <td>
                          <div className="balance-activity-cell">
                            <strong>{eventTitle(event)}</strong>
                            <span>{event.description}</span>
                            {event.note ? <small>{event.note}</small> : null}
                            {event.event_type === 'reconciliation' ? (
                              <small className="balance-unverified-note">Selisih belum teridentifikasi</small>
                            ) : null}
                            {cancelled ? <small className="balance-cancelled-label">Dibatalkan · tidak dihitung</small> : null}
                          </div>
                        </td>
                        <td><span className={`balance-source-tag balance-source-${event.source_type}`}>{event.source_label}</span></td>
                        <td className="is-number">
                          {inbound ? <strong className={cancelled ? 'balance-strike' : 'balance-positive'}>{formatCurrency(Math.abs(signed))}</strong> : '—'}
                        </td>
                        <td className="is-number">
                          {outbound ? <strong className={cancelled ? 'balance-strike' : ''}>{formatCurrency(Math.abs(signed))}</strong> : '—'}
                        </td>
                        <td className="is-number balance-running-cell">
                          <strong>{formatCurrency(toNumber(event.running_balance))}</strong>
                        </td>
                        <td className="is-actions">
                          <div className="balance-row-actions">
                            {canEdit ? (
                              <button type="button" className="balance-row-action" onClick={() => openEditForm(event)} title="Edit mutasi" aria-label="Edit mutasi">
                                <Pencil aria-hidden="true" />
                              </button>
                            ) : null}
                            {event.entry_id ? (
                              <button type="button" className="balance-row-action" onClick={() => void openHistory(event)} title="Riwayat perubahan" aria-label="Riwayat perubahan">
                                <History aria-hidden="true" />
                              </button>
                            ) : null}
                            {canEdit && event.event_type !== 'opening_balance' ? (
                              <button type="button" className="balance-row-action is-danger" onClick={() => void handleCancelEntry(event)} title="Batalkan mutasi" aria-label="Batalkan mutasi">
                                <X aria-hidden="true" />
                              </button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              ))}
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
                    <span>{formEntryType === 'withdrawal' ? 'Nominal Penarikan' : formMode === 'opening' ? 'Nominal Saldo Awal' : 'Nominal'}</span>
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
