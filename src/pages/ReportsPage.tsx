import { CustomSelect } from '@/components/ui/custom-select'
import { Fragment, useEffect, useState } from 'react'
import { Skeleton } from '@/components/ui/skeleton'

import {
  getOverallReport,
  getIncomeReport,
  getSupplierReport,
  getOperationalKitchenLabel
} from '@/features/report/reports-service'

import {
  exportOverallReport,
  exportPencairanReport,
  exportSupplierReport,
  exportOpsRealReport
} from '@/features/report/report-export'
import { printReport, printOpsRealReport } from '@/features/report/report-print'
import { getOpsRealKitchens, getOpsRealReport, type OpsRealReport } from '@/features/report/ops-real-report'
import {
  DateRangePicker,
  type DateRangeValue
} from '@/components/ui/date-range-picker'
import { formatCurrency, formatDate, getTodayLocal } from '@/lib/formatters'
import { supabase } from '@/lib/supabase'
import { getOperationalMonthOptions, type OperationalMonthRange } from '@/features/operational-month/operational-month'

type ReportTab = 'overall' | 'pencairan' | 'supplier' | 'ops-real'

type ReportLoader<T> = (startDate: string, endDate: string) => Promise<T>

function formatCurrencyOrDash(value: number): string {
  return value === 0 ? '—' : formatCurrency(value)
}

function loadOverallReport(startDate: string, endDate: string) {
  return getOverallReport({ startDate, endDate, kitchenId: '' })
}

function loadSupplierReport(startDate: string, endDate: string) {
  return getSupplierReport({ startDate, endDate, kitchenId: '' })
}

type PencairanReport = Awaited<ReturnType<typeof getIncomeReport>>

function loadPencairanReport(
  startDate: string,
  endDate: string
): Promise<PencairanReport> {
  return getIncomeReport({ startDate, endDate })
}


function useReportData<T>(
  loader: ReportLoader<T>,
  errorMessage: string
): {
  startDate: string
  endDate: string
  setStartDate: (value: string) => void
  setEndDate: (value: string) => void
  report: T | null
  loading: boolean
  error: string | null
  setError: (value: string | null) => void
} {
  const today = getTodayLocal()
  const [startDate, setStartDate] = useState(today)
  const [endDate, setEndDate] = useState(today)
  const [report, setReport] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  function requestReload() {
    setLoading(true)
  }

  useEffect(() => {
    let cancelled = false

    void loader(startDate, endDate)
      .then((result) => {
        if (cancelled) return
        setReport(result)
        setError(null)
      })
      .catch((loadError: unknown) => {
        console.error(loadError)
        if (!cancelled) {
          setError(errorMessage)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [endDate, errorMessage, loader, startDate])

  useEffect(() => {
    let cancelled = false
    let refreshInFlight = false
    let refreshQueued = false
    let refreshTimer: ReturnType<typeof setTimeout> | null = null

    const scheduleRealtimeRefresh = () => {
      if (cancelled || refreshTimer !== null) {
        return
      }

      refreshTimer = setTimeout(() => {
        refreshTimer = null

        if (cancelled) {
          return
        }

        if (refreshInFlight) {
          refreshQueued = true
          return
        }

        refreshInFlight = true

        void loader(startDate, endDate)
          .then((result) => {
            if (cancelled) return
            setReport(result)
            setError(null)
          })
          .catch((loadError: unknown) => {
            console.error('Gagal memperbarui laporan dari Realtime:', loadError)

            if (!cancelled) {
              setError(errorMessage)
            }
          })
          .finally(() => {
            refreshInFlight = false

            if (refreshQueued && !cancelled) {
              refreshQueued = false
              scheduleRealtimeRefresh()
            }
          })
      }, 150)
    }

    const channel = supabase
      .channel(
        `reports-page-live-${Date.now()}-${Math.random().toString(36).slice(2)}`
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'transactions'
        },
        scheduleRealtimeRefresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'kitchens'
        },
        scheduleRealtimeRefresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'accounts'
        },
        scheduleRealtimeRefresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'income_suppliers'
        },
        scheduleRealtimeRefresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'suppliers'
        },
        scheduleRealtimeRefresh
      )
      .subscribe((status) => {
        if (cancelled) return

        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn(`[Reports Realtime] ${status}`)
        }
      })

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') scheduleRealtimeRefresh()
    }
    window.addEventListener('focus', scheduleRealtimeRefresh)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      cancelled = true
      window.removeEventListener('focus', scheduleRealtimeRefresh)
      document.removeEventListener('visibilitychange', handleVisibilityChange)

      if (refreshTimer !== null) {
        clearTimeout(refreshTimer)
        refreshTimer = null
      }

      void supabase.removeChannel(channel)
    }
  }, [endDate, errorMessage, loader, startDate])

  const updateStartDate = (value: string) => {
    requestReload()
    setStartDate(value)
  }

  const updateEndDate = (value: string) => {
    requestReload()
    setEndDate(value)
  }

  return {
    startDate,
    endDate,
    setStartDate: updateStartDate,
    setEndDate: updateEndDate,
    report,
    loading,
    error,
    setError
  }
}

function DateFilter({
  startDate,
  endDate,
  onChange
}: {
  startDate: string
  endDate: string
  onChange: (value: DateRangeValue) => void
}) {
  return (
    <div className="reports-date-range-field">
      <DateRangePicker value={{ startDate, endDate }} onChange={onChange} />
    </div>
  )
}

function ReportActions({
  reportAvailable,
  loading,
  onExport,
  printMode = 'default'
}: {
  reportAvailable: boolean
  loading: boolean
  onExport: () => void
  printMode?: 'default' | 'belanja'
}) {
  return (
    <>
      <button
        type="button"
        onClick={onExport}
        disabled={!reportAvailable || loading}
      >
        Export Excel
      </button>
      <button
        type="button"
        onClick={() => printReport(printMode)}
        disabled={!reportAvailable || loading}
      >
        Print
      </button>
    </>
  )
}

function LoadingState() {
  return (
    <div className="reports-skeleton" role="status" aria-label="Memuat laporan" aria-busy="true">
      <div className="reports-skeleton-summary">
        {Array.from({ length: 4 }, (_, i) => <div key={i}><Skeleton className="reports-skeleton-label" /><Skeleton className="reports-skeleton-value" /></div>)}
      </div>
      <div className="reports-skeleton-table">
        <div className="reports-skeleton-row">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} />)}</div>
        {Array.from({ length: 7 }, (_, row) => <div className="reports-skeleton-row" key={row}>{Array.from({ length: 5 }, (_, col) => <Skeleton key={col} />)}</div>)}
      </div>
    </div>
  )
}

function ErrorState({ message }: { message: string }) {
  return <div className="reports-error">{message}</div>
}

function EmptyState() {
  return (
    <div className="reports-empty">Belum ada transaksi pada periode ini.</div>
  )
}

function ReportDateRange({
  startDate,
  endDate,
  setStartDate,
  setEndDate
}: {
  startDate: string
  endDate: string
  setStartDate: (value: string) => void
  setEndDate: (value: string) => void
}) {
  const [selectedMonth, setSelectedMonth] = useState('')
  const monthOptions: OperationalMonthRange[] = getOperationalMonthOptions(getTodayLocal())

  return (
    <div className="reports-period-filter-group">
      <div className="reports-operational-month-field">
        <CustomSelect aria-label="Bulan operasional"
          id="reports-operational-month"
          value={selectedMonth}
          onChange={(event) => {
            const value = event.target.value
            setSelectedMonth(value)
            const selected = monthOptions.find((item) => String(item.month) === value)
            if (selected) {
              setStartDate(selected.startDate)
              setEndDate(selected.endDate)
            }
          }}
        >
          <option value="">Pilih bulan operasional</option>
          {monthOptions.map((item) => (
            <option key={item.month} value={item.month}>
              Bulan {item.month} · {formatDate(item.startDate)} – {formatDate(item.endDate)}
            </option>
          ))}
        </CustomSelect>
      </div>
      <DateFilter
        startDate={startDate}
        endDate={endDate}
        onChange={({ startDate: nextStartDate, endDate: nextEndDate }) => {
          setSelectedMonth('')
          setStartDate(nextStartDate)
          setEndDate(nextEndDate)
        }}
      />
    </div>
  )
}

function OverallReportView() {
  const {
    startDate,
    endDate,
    setStartDate,
    setEndDate,
    report,
    loading,
    error,
    setError
  } = useReportData(loadOverallReport, 'Gagal memuat laporan keseluruhan')

  return (
    <section
      className="reports-section"
      data-report-start-date={startDate}
      data-report-end-date={endDate}
    >
      <div className="reports-filter-panel">
        <ReportDateRange
          startDate={startDate}
          endDate={endDate}
          setStartDate={setStartDate}
          setEndDate={setEndDate}
        />
        <ReportActions
          reportAvailable={Boolean(report)}
          loading={loading}
          printMode="belanja"
          onExport={() => {
            if (!report) return
            void exportOverallReport(report, startDate, endDate).catch(
              (error) => {
                console.error(error)
                setError('Gagal mengekspor laporan keseluruhan')
              }
            )
          }}
        />
      </div>

      {loading && <LoadingState />}
      {error && <ErrorState message={error} />}

      {!loading && !error && report && (
        <>
          <div className="reports-disbursement-block reports-overall-belanja-block">
            <div className="reports-summary-grid reports-summary-belanja">
              <article className="reports-summary-card reports-summary-card--total">
                <span>Total RAB</span>
                <strong className={report.totals.totalRAB < 0 ? 'negative' : 'positive'}>
                  {formatCurrency(report.totals.totalRAB)}
                </strong>
              </article>

              <article className="reports-summary-card reports-summary-card--total">
                <span>Total OPS Arutala</span>
                <strong className={report.totals.totalOpsBalance < 0 ? 'negative' : 'positive'}>
                  {formatCurrency(report.totals.totalOpsBalance)}
                </strong>
              </article>

              <article className="reports-summary-card reports-summary-card--total">
                <span>Total OPS Dapur</span>
                <strong className={report.totals.totalOpsKitchenBalance < 0 ? 'negative' : 'positive'}>
                  {formatCurrency(report.totals.totalOpsKitchenBalance)}
                </strong>
              </article>
            </div>

            <div className="reports-table-wrapper">
              <table className="reports-table reports-table-overall">
              <thead>
                <tr>
                  <th className="reports-col-kitchen">Dapur</th>
                  <th className="reports-col-rab">RAB - Pencairan</th>
                  <th className="reports-col-real-rab">RAB - Real</th>
                  <th className="reports-col-total"><span>Total RAB</span><span className="reports-header-parenthetical">(Pencairan - Real)</span></th>
                  <th className="reports-col-ops">OPS - Pencairan</th>
                  <th className="reports-col-ops-disbursement-real">OPS - Pencairan Real</th>
                  <th className="reports-col-total"><span>Total OPS Dapur</span><span className="reports-header-parenthetical">(Pencairan - Real)</span></th>
                  <th className="reports-col-gas">OPS - Arutala</th>
                  <th className="reports-col-ops-real">OPS - Arutala Real</th>
                  <th className="reports-col-total"><span>Total OPS Arutala</span><span className="reports-header-parenthetical">(Arutala - Real)</span></th>
                </tr>
              </thead>
              <tbody>
                {[...report.kitchens]
                  .sort((a, b) => a.totalRAB - b.totalRAB)
                  .map((item) => (
                    <tr key={item.kitchenId} data-kitchen-id={item.kitchenId}>
                      <td>
                        <span className="reports-kitchen-name">
                          {item.kitchenName}
                        </span>
                      </td>
                    <td>{formatCurrencyOrDash(item.income)}</td>
                    <td>{formatCurrencyOrDash(item.expense)}</td>
                    <td className={item.totalRAB < 0 ? 'negative' : 'positive'}>
                      {formatCurrencyOrDash(item.totalRAB)}
                    </td>
                    <td>{formatCurrencyOrDash(item.operational)}</td>
                    <td>{formatCurrencyOrDash(item.opsDisbursementReal)}</td>
                    <td className={item.totalOpsKitchenBalance < 0 ? 'negative' : 'positive'}>
                      {formatCurrencyOrDash(item.totalOpsKitchenBalance)}
                    </td>
                    <td>{formatCurrencyOrDash(item.gas)}</td>
                    <td>{formatCurrencyOrDash(item.opsReal)}</td>
                    <td className={item.totalOpsBalance < 0 ? 'negative' : 'positive'}>
                      {formatCurrencyOrDash(item.totalOpsBalance)}
                    </td>
                  </tr>
                ))}
                <tr className="reports-total-row">
                  <td>Grand Total</td>
                  <td>{formatCurrencyOrDash(report.totals.income)}</td>
                  <td>{formatCurrencyOrDash(report.totals.expense)}</td>
                  <td
                    className={
                      report.totals.totalRAB < 0 ? 'negative' : 'positive'
                    }
                  >
                    {formatCurrencyOrDash(report.totals.totalRAB)}
                  </td>
                  <td>{formatCurrencyOrDash(report.totals.operational)}</td>
                  <td>{formatCurrencyOrDash(report.totals.opsDisbursementReal)}</td>
                  <td className={report.totals.totalOpsKitchenBalance < 0 ? 'negative' : 'positive'}>
                    {formatCurrencyOrDash(report.totals.totalOpsKitchenBalance)}
                  </td>
                  <td>{formatCurrencyOrDash(report.totals.gas)}</td>
                  <td>{formatCurrencyOrDash(report.totals.opsReal)}</td>
                  <td className={report.totals.totalOpsBalance < 0 ? 'negative' : 'positive'}>
                    {formatCurrencyOrDash(report.totals.totalOpsBalance)}
                  </td>
                </tr>
              </tbody>
              </table>
            </div>
          </div>

          {report.otherIncome.length > 0 ? (
            <div className="reports-disbursement-block reports-other-income-block">
              <h2 className="reports-subsection-title">
                Pemasukan lainnya
              </h2>

              <div className="reports-other-income-summary">
                <span>
                  {report.otherIncome.length} transaksi langsung ke rekening
                </span>
                <strong>
                  {formatCurrency(
                    report.otherIncome.reduce(
                      (total, item) => total + item.amount,
                      0
                    )
                  )}
                </strong>
              </div>

              <div className="reports-table-wrapper">
                <table className="reports-table reports-table-other-income">
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      <th>Rekening</th>
                      <th>Nominal</th>
                      <th>Catatan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.otherIncome.map((item, index) => (
                      <tr key={`${item.date}-${item.accountName}-${index}`}>
                        <td>{formatDate(item.date)}</td>
                        <td>{item.accountName}</td>
                        <td>{formatCurrency(item.amount)}</td>
                        <td className="reports-other-income-note">
                          {item.note}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          <div className="reports-disbursement-block reports-overall-operational-block" data-sppg-rent-total={report.totals.sppgRent}>
            <h2 className="reports-subsection-title">
              Pencairan operasional harian
            </h2>

            <div className="reports-table-wrapper">
              <table className="reports-table reports-table-overall-operational">
                <thead>
                  <tr>
                    <th>Dapur</th>
                    <th>Insentif fasilitas SPPG</th>
                    <th>Sewa kendaraan</th>
                    <th>Gaji relawan</th>
                    <th>Insentif PIC</th>
                    <th>Total gaji dan insentif</th>
                  </tr>
                </thead>
                <tbody>
                  {[...report.kitchens]
                    .sort((a, b) => a.kitchenName.localeCompare(b.kitchenName, 'id'))
                    .map((item) => (
                      <tr key={item.kitchenId} data-kitchen-id={item.kitchenId} data-sppg-rent={item.sppgRent}>
                        <td>
                          {getOperationalKitchenLabel(
                            item.kitchenName,
                            item.recipientName
                          )}
                        </td>
                        <td>
                          {item.sppgRentMapped && item.sppgRent !== 0
                            ? formatCurrency(item.sppgRent)
                            : '—'}
                        </td>
                        <td>
                          {item.vehicleRentMapped && item.vehicleRent !== 0
                            ? formatCurrency(item.vehicleRent)
                            : '—'}
                        </td>
                        <td>
                          {item.relawanSalaryMapped && item.relawanSalary !== 0
                            ? formatCurrency(item.relawanSalary)
                            : '—'}
                        </td>
                        <td>
                          {item.picIncentiveMapped && item.picIncentive !== 0
                            ? formatCurrency(item.picIncentive)
                            : '—'}
                        </td>
                        <td className="positive">
                          {(item.relawanSalaryMapped || item.picIncentiveMapped) &&
                          item.totalSalaryAndIncentive !== 0
                            ? formatCurrency(item.totalSalaryAndIncentive)
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  <tr className="reports-total-row">
                    <td>Grand total</td>
                    <td>{formatCurrencyOrDash(report.totals.sppgRent)}</td>
                    <td>{formatCurrencyOrDash(report.totals.vehicleRent)}</td>
                    <td>{formatCurrencyOrDash(report.totals.relawanSalary)}</td>
                    <td>{formatCurrencyOrDash(report.totals.picIncentive)}</td>
                    <td>{formatCurrencyOrDash(report.totals.totalSalaryAndIncentive)}</td>
                  </tr>
                </tbody>
              </table>

              <p className="reports-operational-note">
                Catatan: Pencairan operasional dapur disalurkan ke rekening PIC Yayasan. Sewa Kendaraan disalurkan ke rekening Berkah Mandiri Putra.
              </p>
            </div>
          </div>
        </>
      )}
    </section>
  )
}

function SupplierReportView() {
  const {
    startDate,
    endDate,
    setStartDate,
    setEndDate,
    report,
    loading,
    error,
    setError
  } = useReportData(loadSupplierReport, 'Gagal memuat rekap pengeluaran')

  return (
    <section
      className="reports-section"
      data-report-start-date={startDate}
      data-report-end-date={endDate}
    >
      <div className="reports-filter-panel">
        <ReportDateRange
          startDate={startDate}
          endDate={endDate}
          setStartDate={setStartDate}
          setEndDate={setEndDate}
        />
        <ReportActions
          reportAvailable={Boolean(report)}
          loading={loading}
          onExport={() => {
            if (!report) return
            void exportSupplierReport(report, startDate, endDate).catch(
              (error) => {
                console.error(error)
                setError('Gagal mengekspor rekap pengeluaran')
              }
            )
          }}
        />
      </div>

      {loading && <LoadingState />}
      {error && <ErrorState message={error} />}

      {!loading && !error && report && (
        <>
          {report.summaryRows.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="reports-table-wrapper">
              <table className="reports-table">
                <thead>
                  <tr>
                    <th>Dapur</th>
                    <th>Arutala</th>
                    <th>Sukalarang</th>
                    <th>ARIS</th>
                    <th>Babinsa</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {report.summaryRows.map((row) => (
                    <tr key={row.kitchenName}>
                      <td>{row.kitchenName}</td>
                      <td>{formatCurrency(row.Arutala)}</td>
                      <td>{formatCurrency(row.Sukalarang)}</td>
                      <td>{formatCurrency(row.Aris)}</td>
                      <td>{formatCurrency(row.Babinsa)}</td>
                      <td>{formatCurrency(row.Total)}</td>
                    </tr>
                  ))}
                  <tr className="reports-total-row">
                    <td>Grand total</td>
                    <td>{formatCurrency(report.totals.Arutala)}</td>
                    <td>{formatCurrency(report.totals.Sukalarang)}</td>
                    <td>{formatCurrency(report.totals.Aris)}</td>
                    <td>{formatCurrency(report.totals.Babinsa)}</td>
                    <td>{formatCurrency(report.totals.Total)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  )
}


function PencairanReportView() {
  const {
    startDate,
    endDate,
    setStartDate,
    setEndDate,
    report,
    loading,
    error,
    setError
  } = useReportData(
    loadPencairanReport,
    'Gagal memuat laporan pencairan belanja'
  )

  return (
    <section
      className="reports-section"
      data-report-title="Pencairan Belanja"
      data-report-start-date={startDate}
      data-report-end-date={endDate}
    >
      <div className="reports-filter-panel">
        <ReportDateRange
          startDate={startDate}
          endDate={endDate}
          setStartDate={setStartDate}
          setEndDate={setEndDate}
        />
        <ReportActions
          reportAvailable={Boolean(report)}
          loading={loading}
          onExport={() => {
            if (!report) return

            void exportPencairanReport(report, startDate, endDate).catch(
              (exportError: unknown) => {
                console.error(exportError)
                setError('Gagal mengekspor laporan pencairan belanja')
              }
            )
          }}
        />
      </div>

      {loading && <LoadingState />}
      {error && <ErrorState message={error} />}

      {!loading && !error && report && (
        <div className="reports-disbursement-block">
          <h2 className="reports-subsection-title">Pencairan belanja</h2>

          {report.rows.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="reports-table-wrapper">
              <table className="reports-table">
                <thead>
                  <tr>
                    <th>Nama supplier</th>
                    <th>Nama pemilik</th>
                    <th>Rekening bank</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {report.rows.map((row) => (
                    <tr
                      key={`${row.supplierName}-${row.ownerName}-${row.bank}`}
                    >
                      <td>{row.supplierName}</td>
                      <td>{row.ownerName}</td>
                      <td>{row.bank}</td>
                      <td>{formatCurrency(row.total)}</td>
                    </tr>
                  ))}
                  <tr className="reports-total-row">
                    <td colSpan={3}>Grand total</td>
                    <td>{formatCurrency(report.grandTotal)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  )
}




function OpsRealReportView() {
  const today = getTodayLocal()
  const [startDate, setStartDate] = useState(today)
  const [endDate, setEndDate] = useState(today)
  const [kitchenId, setKitchenId] = useState('')
  const [kitchens, setKitchens] = useState<Array<{ id: string; name: string }>>([])
  const [report, setReport] = useState<OpsRealReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expandedKitchens, setExpandedKitchens] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    let cancelled = false
    void getOpsRealKitchens()
      .then((items) => {
        if (!cancelled) setKitchens(items)
      })
      .catch((loadError: unknown) => {
        console.error(loadError)
        if (!cancelled) setError('Gagal memuat daftar dapur')
      })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    void getOpsRealReport({ startDate, endDate, kitchenId })
      .then((result) => {
        if (cancelled) return
        setReport(result)
        setError(null)
      })
      .catch((loadError: unknown) => {
        console.error(loadError)
        if (!cancelled) setError('Gagal memuat laporan OPS - Pencairan Real')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [startDate, endDate, kitchenId])

  const selectedKitchenName = kitchens.find((item) => item.id === kitchenId)?.name

  return (
    <section className="reports-section" data-report-title="OPS - Pencairan Real" data-report-start-date={startDate} data-report-end-date={endDate}>
      <div className="reports-filter-panel">
        <ReportDateRange startDate={startDate} endDate={endDate} setStartDate={setStartDate} setEndDate={setEndDate} />
        <div className="reports-kitchen-filter-field">
          <CustomSelect aria-label="Filter dapur OPS - Pencairan Real" value={kitchenId} onChange={(event) => setKitchenId(event.target.value)}>
            <option value="">Semua dapur</option>
            {kitchens.map((kitchen) => <option key={kitchen.id} value={kitchen.id}>{kitchen.name}</option>)}
          </CustomSelect>
        </div>
        <div className="reports-print-actions">
        <button
          type="button"
          onClick={() => {
            if (!report) return
            void exportOpsRealReport(report, startDate, endDate, selectedKitchenName).catch((exportError: unknown) => {
              console.error(exportError)
              setError('Gagal mengekspor laporan OPS - Pencairan Real')
            })
          }}
          disabled={!report || loading || report.rows.length === 0}
        >
          Export Excel
        </button>
        <button
          type="button"
          onClick={() => {
            if (!report) return
            printOpsRealReport(report, startDate, endDate, selectedKitchenName)
          }}
          disabled={!report || loading || report.rows.length === 0}
        >
          Export PDF
        </button>
        </div>
      </div>

      {loading && <LoadingState />}
      {error && <ErrorState message={error} />}

      {!loading && !error && report && (
        <>
          {report.rows.length === 0 && report.reconciliation.length === 0 ? <EmptyState /> : (
            <>
              <div className="reports-disbursement-block reports-ops-real-summary-block">
                <h2 className="reports-subsection-title">Rekap per dapur</h2>
                <div className="reports-table-wrapper reports-ops-real-summary-wrapper">
                  <table className="reports-table reports-ops-real-summary-table">
                    <thead><tr><th>Dapur</th><th>Total nominal</th></tr></thead>
                    <tbody>
                      {report.kitchenTotals.map((row) => <tr key={row.kitchenId}><td>{row.kitchenName}</td><td>{formatCurrency(row.total)}</td></tr>)}
                      <tr className="reports-total-row"><td>Grand total</td><td>{formatCurrency(report.grandTotal)}</td></tr>
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="reports-disbursement-block reports-ops-reconciliation">
                <h2 className="reports-subsection-title">Pengecekan pasangan OPS</h2>
                <div className="reports-table-wrapper">
                  <table className="reports-table reports-ops-reconciliation-table">
                    <thead><tr><th>Dapur</th><th>Pencairan</th><th>Pencairan Real</th><th>Status</th></tr></thead>
                    <tbody>
                      {report.reconciliation.map((item) => {
                        const expanded = expandedKitchens.has(item.kitchenId)
                        return (
                          <Fragment key={item.kitchenId}>
                            <tr>
                              <td><button type="button" className="reports-ops-expand-button" aria-expanded={expanded} onClick={() => setExpandedKitchens((current) => { const next = new Set(current); if (next.has(item.kitchenId)) next.delete(item.kitchenId); else next.add(item.kitchenId); return next })}>{expanded ? '▾' : '▸'} {item.kitchenName}</button></td>
                              <td><i className={`reports-ops-dot ${item.pencairanDates ? 'reports-ops-dot--green' : 'reports-ops-dot--red'}`} /> </td>
                              <td><i className={`reports-ops-dot ${item.pencairanRealDates ? 'reports-ops-dot--green' : 'reports-ops-dot--red'}`} /> </td>
                              <td>{item.pencairanDates}/{item.pencairanRealDates}</td>
                            </tr>
                            {expanded && item.dates.map((dateItem) => (
                              <tr key={`${item.kitchenId}-${dateItem.date}`} className="reports-ops-reconciliation-date">
                                <td>{formatDate(dateItem.date)}</td>
                                <td><i className={`reports-ops-dot ${dateItem.hasPencairan ? 'reports-ops-dot--green' : 'reports-ops-dot--red'}`} /></td>
                                <td><i className={`reports-ops-dot ${dateItem.hasPencairanReal ? 'reports-ops-dot--green' : 'reports-ops-dot--red'}`} /></td>
                                <td>{dateItem.hasPencairan ? 'Ada' : 'Kosong'} / {dateItem.hasPencairanReal ? 'Ada' : 'Kosong'}</td>
                              </tr>
                            ))}
                          </Fragment>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </section>
  )
}

export function ReportsPage() {
  const [tab, setTab] = useState<ReportTab>('overall')

  return (
    <main className="reports-page">
      <nav className="reports-tabs">
        <button
          type="button"
          className={tab === 'overall' ? 'active' : ''}
          onClick={() => setTab('overall')}
        >
          Keseluruhan
        </button>
        <button
          type="button"
          className={tab === 'pencairan' ? 'active' : ''}
          onClick={() => setTab('pencairan')}
        >
          Pencairan
        </button>
        <button
          type="button"
          className={tab === 'ops-real' ? 'active' : ''}
          onClick={() => setTab('ops-real')}
        >
          OPS - Pencairan Real
        </button>
        <button
          type="button"
          className={tab === 'supplier' ? 'active' : ''}
          onClick={() => setTab('supplier')}
        >
          Rekap pengeluaran
        </button>
      </nav>

      {tab === 'pencairan' && <PencairanReportView />}
      {tab === 'overall' && <OverallReportView />}
      {tab === 'supplier' && <SupplierReportView />}
      {tab === 'ops-real' && <OpsRealReportView />}
    </main>
  )
}
