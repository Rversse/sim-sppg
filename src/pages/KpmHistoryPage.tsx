import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChevronDown, RefreshCw } from 'lucide-react'

import { DateRangePicker, type DateRangeValue } from '@/components/ui/date-range-picker'
import { AnimatedSelect } from '@/components/ui/animated-select'
import { Skeleton } from '@/components/ui/skeleton'
import { supabase } from '@/lib/supabase'
import { formatDate, formatDateTime, formatNumber, getTodayLocal } from '@/lib/formatters'

type KpmDailyRow = {
  kitchen_id: string
  kitchen_name: string
  transaction_date: string
  jumlah_kpm: number | string | null
  updated_at: string | null
}

const numberFormatter = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })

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
      const { data, error: rpcError } = await supabase.rpc('sim_sppg_kpm_daily', {
        p_kitchen_id: kitchenId || null,
        p_date_from: dateRange.startDate || null,
        p_date_to: dateRange.endDate || null
      })

      if (rpcError) throw rpcError
      setRows((data ?? []) as KpmDailyRow[])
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

  const resetFiltersAndReload = () => {
    const isDefault = !kitchenId && dateRange.startDate === today && dateRange.endDate === today
    setKitchenId('')
    setDateRange({ startDate: today, endDate: today })
    setExpandedKitchens(new Set())
    if (isDefault) void loadRows(true)
  }

  const totalFilled = rows.reduce((sum, row) => sum + Number(row.jumlah_kpm ?? 0), 0)
  const filledCount = rows.filter((row) => row.jumlah_kpm !== null).length
  const emptyCount = rows.length - filledCount

  return (
    <section className="reports-page kpm-history-page">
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
          <span>{numberFormatter.format(rows.length)} data</span>
          <span>•</span>
          <span>{numberFormatter.format(emptyCount)} Tidak ada data</span>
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
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }, (_, index) => (
                  <tr key={index}>
                    <td colSpan={4}><Skeleton className="kpm-history-skeleton" /></td>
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
                    <td colSpan={3} className="kpm-history-group-hint">{group.rows.length} hari · klik nama dapur untuk lihat rincian</td>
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
                </tr>
              )) : (
                <tr>
                  <td colSpan={4} className="reports-empty">
                    Tidak ada riwayat KPM pada rentang tanggal ini.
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
