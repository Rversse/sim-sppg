import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChevronDown, RefreshCw } from 'lucide-react'

import { DateRangePicker, type DateRangeValue } from '@/components/ui/date-range-picker'
import { AnimatedSelect } from '@/components/ui/animated-select'
import { Skeleton } from '@/components/ui/skeleton'
import { supabase } from '@/lib/supabase'
import { formatDate, formatDateTime, formatNumber, getTodayLocal } from '@/lib/formatters'
import { isWeekendOnlyDateRange } from '@/features/kpm/kpm-date-utils'

type KpmDailyRow = {
  kitchen_id: string
  kitchen_name: string
  transaction_date: string
  jumlah_kpm: number | string | null
  updated_at: string | null
  incentive_total?: number
  incentive_status?: 'match' | 'under' | 'over' | 'missing_kpm' | 'pending_payout'
  incentive_expected?: number | null
  incentive_difference?: number | null
}

const numberFormatter = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })

function renderIncentiveValidation(row: KpmDailyRow) {
  if (row.incentive_status === 'missing_kpm') return <span className="kpm-incentive-status is-muted">Belum ada data KPM</span>
  if (row.incentive_status === 'pending_payout') return <span className="kpm-incentive-status is-pending">Menunggu Pencairan</span>
  if (row.incentive_status === 'match') return <span className="kpm-incentive-status is-match">{formatIncentive(row.incentive_total ?? 0)}</span>
  const difference = Math.abs(row.incentive_difference ?? 0)
  return <span className={`kpm-incentive-status ${row.incentive_status === 'under' ? 'is-under' : 'is-over'}`}>
    {formatIncentive(difference)}
  </span>
}

function formatIncentive(value: number) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value)
}


export function KpmHistoryPage() {
  const today = getTodayLocal()
  const [dateRange, setDateRange] = useState<DateRangeValue>({
    startDate: today,
    endDate: today
  })
  const [kitchens, setKitchens] = useState<Array<{ id: string; name: string }>>([])
  const [kitchenId, setKitchenId] = useState('')
  const [rows, setRows] = useState<KpmDailyRow[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [expandedKitchens, setExpandedKitchens] = useState<Set<string>>(() => new Set())

  const kitchenOptions = useMemo(() => [
    { value: '', label: 'Semua dapur' },
    ...kitchens.map((kitchen) => ({ value: kitchen.id, label: kitchen.name }))
  ], [kitchens])

  const loadRows = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true)
    else setLoading(true)

    try {
      const [kpmResult, incentiveResult] = await Promise.all([
        supabase.rpc('sim_sppg_kpm_daily', {
          p_kitchen_id: kitchenId || null,
          p_date_from: dateRange.startDate || null,
          p_date_to: dateRange.endDate || null
        }),
        supabase
          .from('transactions')
          .select('kitchen_id,transaction_date,amount')
          .eq('operational_type', 'sppg_rent')
          .eq('flow_type', 'operational_disbursement')
          .eq('category', 'OPERATIONAL')
          .gte('transaction_date', dateRange.startDate)
          .lte('transaction_date', dateRange.endDate)
      ])

      if (kpmResult.error) throw kpmResult.error
      if (incentiveResult.error) throw incentiveResult.error

      const incentiveByDay = new Map<string, number>()
      for (const transaction of incentiveResult.data ?? []) {
        if (kitchenId && transaction.kitchen_id !== kitchenId) continue
        const key = transaction.kitchen_id + '|' + transaction.transaction_date
        incentiveByDay.set(key, (incentiveByDay.get(key) ?? 0) + Number(transaction.amount ?? 0))
      }

      const enrichedRows = ((kpmResult.data ?? []) as KpmDailyRow[]).map((row) => {
        const key = row.kitchen_id + '|' + row.transaction_date
        const hasIncentive = incentiveByDay.has(key)
        const incentiveTotal = incentiveByDay.get(key) ?? 0
        const expected = row.jumlah_kpm === null ? null : Number(row.jumlah_kpm) * 2000
        const difference = expected === null || !hasIncentive ? null : incentiveTotal - expected
        const status: KpmDailyRow['incentive_status'] = expected === null
          ? 'missing_kpm'
          : !hasIncentive
            ? 'pending_payout'
            : difference === 0
              ? 'match'
              : difference! < 0
                ? 'under'
                : 'over'
        return { ...row, incentive_total: incentiveTotal, incentive_expected: expected, incentive_difference: difference, incentive_status: status }
      })
      setRows(enrichedRows)
      setError('')
    } catch (loadError) {
      console.error('Gagal memuat Riwayat KPM:', loadError)
      setError('Data KPM gagal dimuat. Periksa koneksi lalu coba muat ulang.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [dateRange.endDate, dateRange.startDate, kitchenId])

  useEffect(() => {
    let cancelled = false

    void (async () => {
      try {
        const { data, error: kitchenError } = await supabase.from('kitchens').select('id,name').order('name')
        if (kitchenError) throw kitchenError
        if (!cancelled) setKitchens(data ?? [])
      } catch (loadError) {
        console.error('Gagal memuat daftar dapur:', loadError)
        if (!cancelled) setError('Daftar dapur gagal dimuat.')
      }
    })()

    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadRows() }, 0)
    return () => window.clearTimeout(timer)
  }, [loadRows])

  useEffect(() => {
    const refreshOnFocus = () => {
      if (document.visibilityState === 'visible') void loadRows(true)
    }
    window.addEventListener('focus', refreshOnFocus)
    document.addEventListener('visibilitychange', refreshOnFocus)
    return () => {
      window.removeEventListener('focus', refreshOnFocus)
      document.removeEventListener('visibilitychange', refreshOnFocus)
    }
  }, [loadRows])

  const sortedRows = useMemo(() => [...rows].sort((a, b) =>
    a.kitchen_name.localeCompare(b.kitchen_name, 'id') ||
    a.transaction_date.localeCompare(b.transaction_date)
  ), [rows])

  const kitchenGroups = useMemo(() => {
    const groups = new Map<string, KpmDailyRow[]>()
    for (const row of sortedRows) {
      const group = groups.get(row.kitchen_id) ?? []
      group.push(row)
      groups.set(row.kitchen_id, group)
    }
    return Array.from(groups.entries()).map(([id, groupRows]) => ({ id, name: groupRows[0].kitchen_name, rows: groupRows }))
  }, [sortedRows])

  const useKitchenAccordion = !kitchenId && dateRange.startDate !== dateRange.endDate
  const weekendOnlyRange = useMemo(() =>
    isWeekendOnlyDateRange(dateRange.startDate, dateRange.endDate),
    [dateRange.endDate, dateRange.startDate]
  )

  const resetFiltersAndReload = () => {
    const isDefault = !kitchenId && dateRange.startDate === today && dateRange.endDate === today
    setKitchenId('')
    setDateRange({ startDate: today, endDate: today })
    setExpandedKitchens(new Set())
    if (isDefault) void loadRows(true)
  }

  const totalFilled = rows.reduce((sum, row) => sum + Number(row.jumlah_kpm ?? 0), 0)
  const kitchenCount = new Set(rows.map((row) => row.kitchen_id)).size
  const filledCount = rows.filter((row) => row.jumlah_kpm !== null).length
  const emptyCount = rows.length - filledCount

  return (
    <section className="reports-page kpm-history-page app-page--small">
      <div className="reports-section">
        <div className="reports-filter-panel kpm-history-filter">
          <div className="reports-date-range-field">
            <DateRangePicker
              value={dateRange}
              onChange={setDateRange}
              placeholder="Pilih rentang tanggal"
            />
          </div>
          <AnimatedSelect
            label="Dapur"
            value={kitchenId}
            options={kitchenOptions}
            onChange={setKitchenId}
            placeholder="Semua dapur"
            className="kpm-history-kitchen-select"
          />
          <button
            type="button"
            onClick={resetFiltersAndReload}
            disabled={loading || refreshing}
          >
            <RefreshCw size={15} className={refreshing ? 'is-spinning' : ''} />
            Muat ulang
          </button>
        </div>

        <div className="kpm-history-summary" aria-live="polite">
          <span>{numberFormatter.format(kitchenCount)} Dapur</span>
          <span>•</span>
          <span>{numberFormatter.format(emptyCount)} Data Belum Diisi</span>
          <strong>Total KPM: {formatNumber(totalFilled)}</strong>
        </div>

        {error ? <div className="reports-error" role="alert">{error}</div> : null}

        <div className="reports-table-wrapper">
          <table className="reports-table kpm-history-table">
            <thead>
              <tr>
                <th>Dapur</th>
                <th>Tanggal</th>
                <th>Jumlah KPM</th>
                <th>Pembaruan terakhir</th>
                <th>Validasi Insentif</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }, (_, index) => (
                  <tr key={index}>
                    <td colSpan={5}><Skeleton className="kpm-history-skeleton" /></td>
                  </tr>
                ))
              ) : sortedRows.length ? useKitchenAccordion ? kitchenGroups.flatMap((group) => {
                const expanded = expandedKitchens.has(group.id)
                if (!expanded) return [(
                  <tr key={group.id} className="kpm-history-group-row">
                    <td className="kpm-history-kitchen-cell">
                      <button type="button" className="kpm-history-group-toggle" aria-expanded="false"
                        onClick={() => setExpandedKitchens((current) => new Set(current).add(group.id))}>
                        <span>{group.name}</span><ChevronDown size={15} aria-hidden="true" />
                      </button>
                    </td>
                    <td colSpan={4} className="kpm-history-group-hint">{group.rows.length} hari · klik nama dapur untuk lihat rincian</td>
                  </tr>
                )]
                return group.rows.map((row, index) => (
                  <tr key={row.kitchen_id + row.transaction_date + String(row.updated_at ?? '')}>
                    {index === 0 ? <td rowSpan={group.rows.length} className="kpm-history-kitchen-cell">
                      <button type="button" className="kpm-history-group-toggle is-expanded" aria-expanded="true"
                        onClick={() => setExpandedKitchens((current) => { const next = new Set(current); next.delete(group.id); return next })}>
                        <span>{group.name}</span><ChevronDown size={15} aria-hidden="true" />
                      </button>
                    </td> : null}
                    <td className="kpm-history-date-cell">{formatDate(row.transaction_date)}</td>
                    <td className={row.jumlah_kpm === null ? 'kpm-history-empty-value' : 'kpm-history-number'}>
                      {row.jumlah_kpm === null ? <span className="kpm-history-empty-label">Data Belum Diisi</span> : numberFormatter.format(Number(row.jumlah_kpm))}
                    </td>
                    <td>{row.updated_at ? formatDateTime(row.updated_at) : '—'}</td>
                    <td>{renderIncentiveValidation(row)}</td>
                  </tr>
                ))
              }) : sortedRows.map((row) => (
                <tr key={row.kitchen_id + row.transaction_date + String(row.updated_at ?? '')}>
                  <td className="kpm-history-kitchen-cell">{row.kitchen_name}</td>
                  <td className="kpm-history-date-cell">{formatDate(row.transaction_date)}</td>
                  <td className={row.jumlah_kpm === null ? 'kpm-history-empty-value' : 'kpm-history-number'}>
                    {row.jumlah_kpm === null ? <span className="kpm-history-empty-label">Data Belum Diisi</span> : numberFormatter.format(Number(row.jumlah_kpm))}
                  </td>
                  <td>{row.updated_at ? formatDateTime(row.updated_at) : '—'}</td>
                  <td>{renderIncentiveValidation(row)}</td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={5} className="reports-empty kpm-history-empty-state">
                    {weekendOnlyRange
                      ? <span className="kpm-history-holiday-label">Libur Operasional</span>
                      : 'Tidak ada riwayat KPM pada rentang tanggal ini.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
