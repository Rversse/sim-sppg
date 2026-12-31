import { CustomSelect } from '@/components/ui/custom-select'
import { useCallback, useEffect, useRef, useState } from 'react'

import {
  Pencil,
  Trash2,
  X
} from 'lucide-react'

import { supabase } from '@/lib/supabase'
import { getOperationalMonthRange } from '@/features/operational-month/operational-month'
import { useAuth } from '@/features/auth/use-auth'
import { canAccess, canManageDashboardTransaction } from '@/features/auth/role-policy'
import {
  getActiveKitchens,
  getDashboardSummary,
  getDashboardRABBalance,
  getDashboardOPSBalance,
  getDashboardTransactionPage,
  getDailyStatus,
  getSupplierOptions,
  type DashboardFilters,
  type DashboardKitchen,
  type DashboardSummary,
  type DashboardTransaction,
  type DashboardFlow
} from '@/features/dashboard/dashboard-service'

import {
  createTransaction,
  deleteTransaction,
  hasDuplicateTransaction,
  updateTransaction
} from '@/features/transactions/transaction-service'

import {
  getAccountsForFlow,
  getIncomeAccountOptions,
  getDefaultGasAccount,
  getDefaultSupplier,
  getSuppliersForKitchen,
  getOperationalDestination,
  getOperationalDestinationRoles,
  type OperationalDestinationRoleMapping,
  type TransactionOption
} from '@/features/transactions/transaction-options-service'
import {
  CIHAUR_OPERATIONAL_POLICY_START_DATE,
  getAvailableOperationalTypes,
  getOperationalDestinationLabel,
  isOperationalTypeAvailable,
  OPERATIONAL_TYPE_OPTIONS
} from '@/features/transactions/operational-policy'
import { Skeleton } from '@/components/ui/skeleton'
import { DateRangePicker } from '@/components/ui/date-range-picker'
import { SingleDatePicker } from '@/components/ui/date-picker'


import {
  formatCurrency,
  formatDate,
  getTodayLocal
} from '@/lib/formatters'

const DASHBOARD_HISTORY_PAGE_SIZE = 12

const FLOW_OPTIONS: { value: DashboardFlow | ''; label: string }[] = [
  { value: '', label: 'Semua transaksi' },
  { value: 'income', label: 'RAB - Pencairan' },
  { value: 'expense', label: 'RAB - Real' },
  { value: 'ops_real', label: 'OPS - Arutala Real' },
  { value: 'gas', label: 'OPS - Arutala' },
  { value: 'ops_disbursement', label: 'OPS - Pencairan' },
  { value: 'ops_disbursement_real', label: 'OPS - Pencairan Real' },
  { value: 'operational_disbursement', label: 'Pencairan Insentif' }
]

const ADMIN_ENTRY_FLOW_OPTIONS: { value: DashboardFlow; label: string }[] = [
  { value: 'income', label: 'RAB - Pencairan' },
  { value: 'expense', label: 'RAB - Pencairan Real' },
  { value: 'ops_real', label: 'OPS - Arutala Real' },
  { value: 'gas', label: 'OPS - Arutala' },
  { value: 'ops_disbursement', label: 'OPS - Pencairan' },
  { value: 'ops_disbursement_real', label: 'OPS - Pencairan Real' },
  { value: 'operational_disbursement', label: 'Pencairan Insentif' }
]

function isKoperasiArutalaAccount(account: DashboardTransaction['accounts'] | undefined) {
  const value = Array.isArray(account) ? account[0] : account
  return value?.name?.trim().toLowerCase() === 'koperasi arutala'
}

function flowLabel(
  flow: DashboardFlow,
  category?: string | null,
  account?: DashboardTransaction['accounts']
) {
  if (flow === 'income') return 'RAB - Pencairan'
  if (flow === 'expense' && category === 'OPS') return 'OPS - Arutala Real'
  if (flow === 'expense') return 'RAB - Real'
  if (flow === 'neutral' && isKoperasiArutalaAccount(account)) return 'OPS - Arutala'
  if (flow === 'gas' || (flow === 'neutral' && category === 'GAS')) return 'GAS'
  if (flow === 'ops_disbursement') return 'OPS - Pencairan'
  if (flow === 'ops_disbursement_real') return 'OPS - Pencairan Real'
  if (flow === 'operational_disbursement') return 'Pencairan Insentif'
  return 'Transaksi'
}

function operationalTypeLabel(
  type: DashboardTransaction['operational_type']
) {
  switch (type) {
    case 'relawan_salary':
      return 'Gaji Relawan'
    case 'pic_incentive':
    case 'school_pic_incentive':
    case 'kader_incentive':
      return 'Insentif PIC'
    case 'vehicle_rent':
      return 'Sewa Kendaraan'
    case 'sppg_rent':
      return 'Insentif SPPG'
    default:
      return 'Pencairan Insentif'
  }
}

function flowClass(flow: DashboardFlow, category?: string | null) {
  if (flow === 'income') return 'dashboard-flow dashboard-flow-income'
  if (flow === 'expense' && category === 'OPS') {
    return 'dashboard-flow dashboard-flow-ops-real'
  }
  if (flow === 'expense') return 'dashboard-flow dashboard-flow-expense'
  if (flow === 'gas' || flow === 'neutral') {
    return 'dashboard-flow dashboard-flow-gas'
  }
  if (flow === 'ops_disbursement') return 'dashboard-flow dashboard-flow-ops-disbursement'
  if (flow === 'ops_disbursement_real') return 'dashboard-flow dashboard-flow-ops-disbursement-real'
  if (flow === 'operational_disbursement') {
    return 'dashboard-flow dashboard-flow-operational-expense'
  }
  return 'dashboard-flow'
}

function getAvailableFlowsForKitchen(
  _kitchenName: string | null | undefined,
  includeOperationalDisbursements = false
): DashboardFlow[] {
  const flows: DashboardFlow[] = ['income', 'expense', 'ops_real', 'gas']

  flows.push('ops_disbursement', 'ops_disbursement_real')

  if (includeOperationalDisbursements) {
    flows.push('operational_disbursement')
  }

  return flows
}

function formatIntegerInput(value: string) {
  const digits = value.replace(/\D/g, '')

  if (!digits) return ''

  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0
  }).format(Number(digits))
}

function parseIntegerInput(value: string) {
  const digits = value.replace(/\D/g, '')

  return digits ? Number(digits) : 0
}

const TRANSFER_LAINNYA_KITCHEN_VALUE = '__transfer_lainnya__'

type DashboardEntryFlow = DashboardFlow | 'other_income' | ''

function getFormAccountLabel(option: TransactionOption) {
  return option.label
}

function getDashboardPaginationPages(
  currentPage: number,
  totalPages: number
): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }

  const pages: Array<number | 'ellipsis'> = [1]

  if (currentPage > 4) {
    pages.push('ellipsis')
  }

  for (
    let page = Math.max(2, currentPage - 1);
    page <= Math.min(totalPages - 1, currentPage + 1);
    page += 1
  ) {
    pages.push(page)
  }

  if (currentPage < totalPages - 3) {
    pages.push('ellipsis')
  }

  pages.push(totalPages)
  return pages
}

type StatusData = Awaited<ReturnType<typeof getDailyStatus>>

export function DashboardPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const isOperator = user?.role === 'operator'
  const canCreateDashboardTransaction = canAccess(
    user?.role,
    'dashboard.ops-disbursement-real.manage'
  )
  const canManageTransaction = (transaction: DashboardTransaction) =>
    canManageDashboardTransaction(user?.role, transaction.flow_type)
  const includeSppgRent = isAdmin
  const today = getTodayLocal()
  const operationalMonth = getOperationalMonthRange(today)

  const [filters, setFilters] = useState<DashboardFilters>({
    startDate: today,
    endDate: today,
    kitchenId: '',
    flowType: '',
    supplierFilter: ''
  })

  const dashboardPeriod = operationalMonth
  const showOperationalMonth = true

  const [kitchens, setKitchens] = useState<DashboardKitchen[]>([])
  const [operationalDestinationRoles, setOperationalDestinationRoles] = useState<OperationalDestinationRoleMapping[]>([])
  const kitchensRef = useRef<DashboardKitchen[]>([])
  const [supplierOptions, setSupplierOptions] = useState<
    { value: string; label: string }[]
  >([])
  const [availableFilterFlows, setAvailableFilterFlows] = useState<
    DashboardFlow[]
  >(() =>
    getAvailableFlowsForKitchen(undefined, true)
  )
  const [summary, setSummary] = useState<DashboardSummary>({
    income: 0,
    expense: 0,
    gas: 0,
    opsReal: 0,
    operational: 0,
    operationalDisbursement: 0,
    opsDisbursementReal: 0,
    opsDisbursementRemaining: 0,
    sppgRent: 0
  })
  const [rabBalance, setRabBalance] = useState(0)
  const [opsBalance, setOpsBalance] = useState(0)
  const [transactions, setTransactions] = useState<DashboardTransaction[]>([])
  const [totalTransactions, setTotalTransactions] = useState(0)
  const [transactionPage, setTransactionPage] = useState(1)
  const [dailyStatus, setDailyStatus] = useState<StatusData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [noteDetailTransaction, setNoteDetailTransaction] = useState<DashboardTransaction | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingVersion, setEditingVersion] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const [formDate, setFormDate] = useState(today)
  const [formKitchenId, setFormKitchenId] = useState('')
  const [formFlowType, setFormFlowType] = useState<DashboardEntryFlow>('')
  const [availableFormFlows, setAvailableFormFlows] = useState<DashboardFlow[]>(
    []
  )
  const [formAccountId, setFormAccountId] = useState('')
  const [formSupplierId, setFormSupplierId] = useState('')
  const [formOperationalType, setFormOperationalType] = useState<
    | 'relawan_salary'
    | 'pic_incentive'
    | 'vehicle_rent'
    | 'sppg_rent'
    | ''
  >('')
  const [formAmount, setFormAmount] = useState('')
  const [formNote, setFormNote] = useState('')

  useEffect(() => {
    if (!toastMessage) return
    const timeoutId = window.setTimeout(() => setToastMessage(null), 4200)
    return () => window.clearTimeout(timeoutId)
  }, [toastMessage])

  useEffect(() => {
    if (!noteDetailTransaction) return

    function handleNoteDialogKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setNoteDetailTransaction(null)
    }

    window.addEventListener('keydown', handleNoteDialogKeyDown)
    return () => window.removeEventListener('keydown', handleNoteDialogKeyDown)
  }, [noteDetailTransaction])

  useEffect(() => {
    let cancelled = false

    void getOperationalDestinationRoles()
      .then((roles) => {
        if (!cancelled) setOperationalDestinationRoles(roles)
      })
      .catch((loadError) => {
        console.error('Gagal memuat tujuan OPS - Pencairan:', loadError)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const [formAccounts, setFormAccounts] = useState<TransactionOption[]>([])
  const [formSuppliers, setFormSuppliers] = useState<TransactionOption[]>([])
  const [formEntryUnlocked, setFormEntryUnlocked] = useState(false)
  const nominalInputRef = useRef<HTMLInputElement | null>(null)
  const transactionPageRef = useRef(1)
  const dashboardInitializedRef = useRef(false)
  const skipNextHistoryPageFetchRef = useRef(false)
  const historyRequestRef = useRef(0)

  function focusNominalInput() {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        nominalInputRef.current?.focus()
      })
    })
  }
  const loadDashboardData = useCallback(
    async (page: number) => {
      const kitchenPromise = kitchensRef.current.length
        ? Promise.resolve(kitchensRef.current)
        : getActiveKitchens()

      const [nextSummary, nextStatus, nextKitchens, nextTransactions, nextRabBalance, nextOpsBalance] =
        await Promise.all([
          getDashboardSummary(filters),
          getDailyStatus(filters.startDate, supabase),
          kitchenPromise,
          getDashboardTransactionPage(
            filters,
            page,
            DASHBOARD_HISTORY_PAGE_SIZE,
            supabase,
            true,
            true
          ),
          getDashboardRABBalance(filters),
          getDashboardOPSBalance(filters)
        ])

      return {
        summary: nextSummary,
        rabBalance: nextRabBalance,
        opsBalance: nextOpsBalance,
        dailyStatus: nextStatus,
        kitchens: nextKitchens,
        transactions: nextTransactions
      }
    },
    [filters]
  )

  useEffect(() => {
    let cancelled = false

    void getSupplierOptions({
      kitchenId: filters.kitchenId,
      flowType: filters.flowType
    })
      .then((options) => {
        if (!cancelled) {
          setSupplierOptions(options)
        }
      })
      .catch((loadError) => {
        if (!cancelled) {
          console.error(
            'Gagal memuat opsi supplier/rekening dashboard:',
            loadError
          )
          setSupplierOptions([])
        }
      })

    return () => {
      cancelled = true
    }
  }, [filters.kitchenId, filters.flowType])

  const applyDashboardData = useCallback(
    (data: Awaited<ReturnType<typeof loadDashboardData>>) => {
      setSummary(data.summary)
      setRabBalance(data.rabBalance)
      setOpsBalance(data.opsBalance)
      setTransactions(data.transactions.data)
      setTotalTransactions(data.transactions.total)
      setDailyStatus(data.dailyStatus)
      kitchensRef.current = data.kitchens
      setKitchens(data.kitchens)
    },
    []
  )
  const loadDashboardLiveData = useCallback(
    async (page: number) => {
      const [nextSummary, nextStatus, nextTransactions, nextRabBalance, nextOpsBalance] = await Promise.all([
        getDashboardSummary(filters),
        getDailyStatus(filters.startDate, supabase),
        getDashboardTransactionPage(
          filters,
          page,
          DASHBOARD_HISTORY_PAGE_SIZE,
          supabase,
          false,
          true
        ),
        getDashboardRABBalance(filters),
        getDashboardOPSBalance(filters)
      ])

      return {
        summary: nextSummary,
        rabBalance: nextRabBalance,
        opsBalance: nextOpsBalance,
        dailyStatus: nextStatus,
        transactions: nextTransactions
      }
    },
    [filters]
  )

  const applyDashboardLiveData = useCallback(
    (data: Awaited<ReturnType<typeof loadDashboardLiveData>>) => {
      setSummary(data.summary)
      setRabBalance(data.rabBalance)
      setOpsBalance(data.opsBalance)
      setTransactions(data.transactions.data)
      setDailyStatus(data.dailyStatus)
    },
    []
  )

  const loadHistoryPage = useCallback(
    async (page: number) => {
      const requestId = ++historyRequestRef.current

      try {
        const data = await getDashboardTransactionPage(
          filters,
          page,
          DASHBOARD_HISTORY_PAGE_SIZE,
          supabase,
          false,
          true
        )

        if (requestId !== historyRequestRef.current) {
          return
        }

        setTransactions(data.data)
      } catch (loadError) {
        if (requestId !== historyRequestRef.current) {
          return
        }

        console.error('Gagal memuat halaman riwayat transaksi:', loadError)
        setError('Gagal memuat halaman riwayat transaksi.')
      }
    },
    [filters]
  )

  const refreshDashboard = useCallback(
    async (
      showLoading = false,
      liveOnly = false,
      page = transactionPageRef.current
    ) => {
      if (showLoading) {
        setLoading(true)
      }

      historyRequestRef.current += 1
      setError(null)

      try {
        if (liveOnly) {
          const data = await loadDashboardLiveData(page)
          applyDashboardLiveData(data)
        } else {
          const data = await loadDashboardData(page)
          applyDashboardData(data)
        }
      } catch (loadError) {
        console.error(loadError)
        setError('Gagal memuat Dashboard. Coba refresh atau periksa koneksi.')
      } finally {
        if (showLoading) {
          setLoading(false)
        }
      }
    },
    [
      applyDashboardData,
      applyDashboardLiveData,
      loadDashboardData,
      loadDashboardLiveData
    ]
  )

  useEffect(() => {
    transactionPageRef.current = transactionPage
  }, [transactionPage])

  useEffect(() => {
    let cancelled = false

    skipNextHistoryPageFetchRef.current = true
    historyRequestRef.current += 1

    void Promise.resolve()
      .then(() => {
        if (cancelled) {
          return null
        }

        setLoading(true)
        setError(null)

        return loadDashboardData(transactionPageRef.current)
      })
      .then((data) => {
        if (!data || cancelled) {
          return
        }

        applyDashboardData(data)
        dashboardInitializedRef.current = true
        skipNextHistoryPageFetchRef.current = false
        setLoading(false)
      })
      .catch((loadError: unknown) => {
        if (cancelled) {
          return
        }

        console.error(loadError)
        dashboardInitializedRef.current = true
        skipNextHistoryPageFetchRef.current = false
        setError('Gagal memuat Dashboard. Coba refresh atau periksa koneksi.')
        setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [applyDashboardData, loadDashboardData])

  useEffect(() => {
    if (!dashboardInitializedRef.current) {
      return
    }

    if (skipNextHistoryPageFetchRef.current) {
      return
    }

    void loadHistoryPage(transactionPageRef.current)
  }, [loadHistoryPage, transactionPage])

  useEffect(() => {
    let cancelled = false
    let refreshInFlight = false
    let refreshQueued = false
    let refreshTimer: ReturnType<typeof setTimeout> | null = null

    const scheduleRealtimeRefresh = () => {
      if (cancelled) {
        return
      }

      if (refreshTimer !== null) {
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

        void refreshDashboard(false, true)
          .catch((refreshError) => {
            console.error(
              'Gagal memperbarui Dashboard dari Realtime:',
              refreshError
            )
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
      .channel('dashboard-transactions-live')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'transactions'
        },
        () => {
          scheduleRealtimeRefresh()
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'kitchen_operational_account_rules'
        },
        () => {
          scheduleRealtimeRefresh()
        }
      )
      .subscribe()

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
  }, [refreshDashboard])

  function getMappedOperationalDestination(kitchenName: string | null | undefined) {
    const kitchen = kitchens.find(
      (item) => item.name.trim().toLocaleLowerCase('id-ID') === (kitchenName ?? '').trim().toLocaleLowerCase('id-ID')
    )
    const role = operationalDestinationRoles.find((item) => item.kitchen_id === kitchen?.id)?.target_role
    return getOperationalDestination(kitchenName, role)
  }

  const selectedFilterKitchen = kitchens.find(
    (kitchen) => kitchen.id === filters.kitchenId
  )

  const selectedSupplierAccountLabel =
    supplierOptions.find((option) => option.value === filters.supplierFilter)?.label ?? ''
  const selectedSupplierAccountName = selectedSupplierAccountLabel
    .split(' - ')[0]
    .trim()
    .toLocaleLowerCase('id-ID')
  const isArutalaSupplierSelected =
    selectedSupplierAccountName === 'koperasi arutala'

  // The dashboard Supplier filter represents an account only for
  // "Semua transaksi" and "RAB - Pencairan". For Pencairan Insentif,
  // the same control is a Jenis Operasional filter, not a supplier filter.
  const hasAccountSupplierFilter =
    Boolean(filters.supplierFilter) &&
    (!filters.flowType || filters.flowType === 'income')
  const supplierFilterOnAllTransactions =
    !filters.flowType && hasAccountSupplierFilter

  const showAllSummaryGroups =
    !filters.flowType && !hasAccountSupplierFilter
  const showSppgRentSummary =
    (!filters.flowType && !hasAccountSupplierFilter) ||
    (filters.flowType === 'operational_disbursement' &&
      (!filters.supplierFilter || filters.supplierFilter === 'sppg_rent'))
  const showRabSummaryGroup =
    showAllSummaryGroups ||
    filters.flowType === 'income' ||
    filters.flowType === 'expense' ||
    supplierFilterOnAllTransactions
  const showArutalaSummaryGroup =
    showAllSummaryGroups ||
    filters.flowType === 'gas' ||
    filters.flowType === 'ops_real' ||
    (supplierFilterOnAllTransactions && isArutalaSupplierSelected)
  const showOpsDisbursementSummaryGroup =
    showAllSummaryGroups ||
    filters.flowType === 'ops_disbursement' ||
    filters.flowType === 'ops_disbursement_real'
  const showFullRabSummaryRows = !hasAccountSupplierFilter
  const showFullArutalaSummaryRows = !hasAccountSupplierFilter

  const supplierDisabled =
    Boolean(filters.flowType) &&
    filters.flowType !== 'income' &&
    filters.flowType !== 'operational_disbursement'

  const supplierFilterLabel =
    filters.flowType === 'income'
      ? 'Rekening Supplier'
      : filters.flowType === 'expense'
        ? 'Supplier'
        : filters.flowType === 'gas'
          ? 'Rekening Operasional'
          : filters.flowType === 'ops_disbursement'
            ? 'Tujuan Ops'
            : filters.flowType === 'ops_disbursement_real'
              ? 'Realisasi OPS'
              : filters.flowType === 'operational_disbursement'
                ? 'Jenis Operasional'
                : 'Supplier - Rekening'

  const supplierPlaceholder =
    filters.flowType === 'operational_disbursement'
      ? 'Semua jenis operasional'
      : filters.flowType === 'income'
        ? 'Semua rekening'
        : supplierDisabled
          ? 'Hanya tersedia untuk RAB - Pencairan'
          : 'Semua supplier - rekening'

  const selectedFormKitchen = kitchens.find(
    (kitchen) => kitchen.id === formKitchenId
  )
  const isSukarajaFormKitchen =
    selectedFormKitchen?.name?.includes('Sukaraja') ?? false
  const availableOperationalTypes = getAvailableOperationalTypes(
    selectedFormKitchen?.name,
    formDate
  )

  function updateFilter<K extends keyof DashboardFilters>(
    key: K,
    value: DashboardFilters[K]
  ) {
    setTransactionPage(1)
    setFilters((current) => ({ ...current, [key]: value }))
  }

  function handleDateRangeChange({
    startDate,
    endDate
  }: {
    startDate: string
    endDate: string
  }) {
    setTransactionPage(1)
    setFilters((current) => ({
      ...current,
      startDate,
      endDate,
      supplierFilter: ''
    }))
  }

  function handleKitchen(value: string) {
    setTransactionPage(1)

    // Changing the kitchen always resets the dependent filters.
    setFilters((current) => ({
      ...current,
      kitchenId: value,
      flowType: '',
      supplierFilter: ''
    }))

    // Start from the common flows while the kitchen-specific rules load.
    // This prevents a stale "Operasional" selection from surviving a kitchen change.
    if (!value) {
      setAvailableFilterFlows(
        getAvailableFlowsForKitchen(undefined, true)
      )
      return
    }

    const selectedKitchenName = kitchens.find(
      (kitchen) => kitchen.id === value
    )?.name

    setAvailableFilterFlows(
      getAvailableFlowsForKitchen(selectedKitchenName, true)
    )
  }

  async function handleFlow(value: DashboardFlow | '') {
    setTransactionPage(1)

    if (!value || !filters.kitchenId) {
      setFilters((current) => ({
        ...current,
        flowType: value,
        supplierFilter: ''
      }))
      return
    }

    if (value === 'ops_disbursement') {
      const selectedKitchenName = kitchens.find(
        (kitchen) => kitchen.id === filters.kitchenId
      )?.name
      const destination = getMappedOperationalDestination(selectedKitchenName) ?? ''

      setFilters((current) => ({
        ...current,
        flowType: value,
        supplierFilter: destination
      }))
      return
    }

    if (value === 'operational_disbursement') {
      setFilters((current) => ({
        ...current,
        flowType: value,
        supplierFilter: ''
      }))
      return
    }

    if (value === 'gas') {
      try {
        const accounts = await getAccountsForFlow(filters.kitchenId, 'gas')
        const gasAccountId = getDefaultGasAccount(accounts)

        setFilters((current) => ({
          ...current,
          flowType: value,
          supplierFilter: gasAccountId
        }))
      } catch (loadError) {
        console.error(loadError)
        setFilters((current) => ({
          ...current,
          flowType: value,
          supplierFilter: ''
        }))
      }
      return
    }

    setFilters((current) => ({
      ...current,
      flowType: value,
      supplierFilter: ''
    }))
  }

  function resetTransactionForm() {
    setFormDate(today)
    setFormKitchenId('')
    setFormFlowType('')
    setAvailableFormFlows([])
    setFormAccountId('')
    setFormSupplierId('')
    setFormOperationalType('')
    setFormAmount('')
    setFormNote('')
    setFormError(null)
    setFormAccounts([])
    setFormSuppliers([])
    setFormEntryUnlocked(false)
  }

  function closeTransactionModal() {
    if (saving) return

    setModalOpen(false)
    setModalMode('create')
    setEditingId(null)
    resetTransactionForm()
  }

  async function loadFormOptions(
    kitchenId: string,
    flowType: DashboardEntryFlow,
    preserveAccountId = '',
    preserveSupplierId = '',
    preserveAccountSelection = false
  ) {
    if (flowType === 'other_income') {
      const accounts = await getIncomeAccountOptions()

      setFormAccounts(accounts)
      setFormSuppliers([])
      setFormAccountId(
        preserveAccountSelection &&
        preserveAccountId &&
        accounts.some((item) => item.value === preserveAccountId)
          ? preserveAccountId
          : ''
      )
      setFormEntryUnlocked(
        preserveAccountSelection &&
        Boolean(
          preserveAccountId &&
          accounts.some((item) => item.value === preserveAccountId)
        )
      )
      return
    }

    if (!kitchenId || !flowType) {
      setFormAccounts([])
      setFormSuppliers([])
      return
    }
    if (flowType === 'operational_disbursement') {
      setFormAccounts([])
      setFormSuppliers([])
      setFormAccountId('')
      setFormSupplierId('')
      setFormEntryUnlocked(Boolean(formOperationalType))
      return
    }

    if (flowType === 'ops_real' || flowType === 'ops_disbursement_real') {
      setFormAccounts([])
      setFormSuppliers([])
      setFormAccountId('')
      setFormSupplierId('')
      setFormEntryUnlocked(true)
      return
    }

    if (flowType === 'ops_disbursement') {
      setFormAccounts([])
      setFormSuppliers([])
      setFormAccountId('')
      setFormSupplierId('')
      setFormEntryUnlocked(
        Boolean(
          getMappedOperationalDestination(
            kitchens.find((kitchen) => kitchen.id === kitchenId)?.name
          )
        )
      )
      return
    }

    if (flowType === 'income' || flowType === 'gas') {
      const accounts = await getAccountsForFlow(kitchenId, flowType)

      setFormAccounts(accounts)
      setFormSuppliers([])
      setFormSupplierId('')

      if (preserveAccountSelection) {
        const preservedAccount =
          preserveAccountId &&
          accounts.some((item) => item.value === preserveAccountId)
            ? preserveAccountId
            : ''
        const autoSelectedIncomeAccount =
          flowType === 'income' && accounts.length === 1
            ? accounts[0].value
            : ''
        const nextAccountId = preservedAccount || autoSelectedIncomeAccount

        setFormAccountId(nextAccountId)
        setFormEntryUnlocked(Boolean(nextAccountId))
      } else if (flowType === 'gas') {
        const gasAccount = getDefaultGasAccount(accounts)
        setFormAccountId(gasAccount)
        setFormEntryUnlocked(Boolean(gasAccount))
      } else if (flowType === 'income' && accounts.length === 1) {
        // One mapped RAB - Pencairan destination is unambiguous: select it automatically.
        setFormAccountId(accounts[0].value)
        setFormEntryUnlocked(true)
      } else {
        setFormAccountId('')
        setFormEntryUnlocked(false)
      }

      return
    }

    const suppliers = await getSuppliersForKitchen(kitchenId)

    setFormSuppliers(suppliers)
    setFormAccounts([])
    setFormAccountId('')

    if (
      preserveSupplierId &&
      suppliers.some((item) => item.value === preserveSupplierId)
    ) {
      setFormSupplierId(preserveSupplierId)
      setFormEntryUnlocked(true)
    } else {
      const selectedKitchen = kitchens.find(
        (kitchen) => kitchen.id === kitchenId
      )
      const isSukaraja = selectedKitchen?.name?.includes('Sukaraja') ?? false
      const defaultSupplier = isSukaraja ? '' : getDefaultSupplier(suppliers)

      setFormSupplierId(defaultSupplier)
      setFormEntryUnlocked(Boolean(defaultSupplier))
    }
  }

  function openCreateTransactionModal() {
    if (!canCreateDashboardTransaction) return

    resetTransactionForm()
    setModalMode('create')
    setEditingId(null)
    setEditingVersion(null)
    setModalOpen(true)
  }

  async function openEditTransactionModal(transaction: DashboardTransaction) {
    if (!canManageTransaction(transaction)) return

    setModalMode('edit')
    setEditingId(transaction.id)
    setEditingVersion(transaction.version)
    setFormError(null)
    setFormDate(transaction.transaction_date)
    const isOtherIncomeTransaction =
      transaction.flow_type === 'income' && !transaction.kitchen_id
    setFormKitchenId(
      isOtherIncomeTransaction
        ? TRANSFER_LAINNYA_KITCHEN_VALUE
        : transaction.kitchen_id ?? ''
    )
    setFormFlowType(
      transaction.flow_type === 'expense' && transaction.category === 'OPS'
        ? 'ops_real'
        : transaction.flow_type === 'neutral' ? 'gas' : transaction.flow_type
    )
    setFormOperationalType(
      transaction.operational_type === 'school_pic_incentive' ||
      transaction.operational_type === 'kader_incentive'
        ? 'pic_incentive'
        : transaction.operational_type ?? ''
    )
    setFormAmount(formatIntegerInput(String(Number(transaction.amount) || 0)))
    setFormNote(transaction.note ?? '')
    setFormEntryUnlocked(true)
    setFormAccountId(transaction.account_id ?? '')
    setFormSupplierId(transaction.supplier_id ?? '')
    setFormAccounts([])
    setFormSuppliers([])
    setAvailableFormFlows([])
    setModalOpen(true)

    try {
      const availableFlows = isOperator
        ? ['ops_disbursement_real'] as DashboardFlow[]
        : getAvailableFlowsForKitchen(
            kitchens.find((kitchen) => kitchen.id === transaction.kitchen_id)?.name,
            includeSppgRent
          )

      setAvailableFormFlows(availableFlows)

      const editFlowType: DashboardEntryFlow =
        isOtherIncomeTransaction
          ? 'other_income'
          : transaction.flow_type === 'expense' && transaction.category === 'OPS'
            ? 'ops_real'
            : transaction.flow_type === 'neutral'
              ? 'gas'
              : transaction.flow_type

      await loadFormOptions(
        transaction.kitchen_id ?? '',
        editFlowType,
        transaction.account_id ?? '',
        transaction.supplier_id ?? '',
        true
      )
      if (editFlowType === 'operational_disbursement') {
        setFormEntryUnlocked(Boolean(transaction.operational_type))
      }
    } catch (loadError) {
      console.error(loadError)
      setFormError('Gagal memuat rekening atau supplier transaksi.')
    }
  }

  async function handleFormKitchenChange(value: string) {
    const preserveSupplierFlow =
      formFlowType === 'expense' && value !== TRANSFER_LAINNYA_KITCHEN_VALUE

    setFormKitchenId(value)
    setFormAccountId('')
    setFormSupplierId('')
    setFormOperationalType('')
    setFormAmount('')
    setFormNote('')
    setFormEntryUnlocked(false)
    setFormAccounts([])
    setFormSuppliers([])
    setFormError(null)

    if (value === TRANSFER_LAINNYA_KITCHEN_VALUE) {
      setAvailableFormFlows(['income'])
      setFormFlowType('income')

      try {
        await loadFormOptions('', 'other_income')
      } catch (loadError) {
        console.error(loadError)
        setFormError('Gagal memuat rekening pemasukan.')
      }

      return
    }

    if (!value) {
      setAvailableFormFlows([])
      setFormFlowType('')
      setFormEntryUnlocked(false)
      return
    }

    try {
      const selectedKitchen = kitchens.find((kitchen) => kitchen.id === value)
      const destinationRoles = operationalDestinationRoles.length
        ? operationalDestinationRoles
        : await getOperationalDestinationRoles()
      if (destinationRoles !== operationalDestinationRoles) {
        setOperationalDestinationRoles(destinationRoles)
      }
      const availableFlows = isOperator
        ? ['ops_disbursement_real'] as DashboardFlow[]
        : getAvailableFlowsForKitchen(selectedKitchen?.name, includeSppgRent).filter(
            (flow) =>
              flow !== 'ops_disbursement' ||
              destinationRoles.some((mapping) => mapping.kitchen_id === value)
          )
      const nextFlowType = isOperator
        ? 'ops_disbursement_real'
        : preserveSupplierFlow && availableFlows.includes('expense')
          ? 'expense'
          : ''

      setAvailableFormFlows(availableFlows)
      setFormFlowType(nextFlowType)

      if (nextFlowType === 'ops_disbursement_real') {
        await loadFormOptions(value, nextFlowType)
        focusNominalInput()
      } else if (nextFlowType === 'expense') {
        await loadFormOptions(value, nextFlowType)

        const isSukaraja = selectedKitchen?.name?.includes('Sukaraja') ?? false

        if (!isSukaraja) {
          focusNominalInput()
        }
      }
    } catch (loadError) {
      console.error(loadError)
      setAvailableFormFlows([])
      setFormFlowType('')
      setFormError('Gagal memuat jenis transaksi.')
    }
  }

  async function handleFormFlowChange(value: DashboardEntryFlow) {
    if (isOperator && value !== 'ops_disbursement_real') return

    setFormFlowType(value)
    setFormAccountId('')
    setFormSupplierId('')
    setFormOperationalType('')
    setFormAmount('')
    setFormNote('')
    setFormEntryUnlocked(false)
    setFormAccounts([])
    setFormSuppliers([])
    setFormError(null)

    if (!value) {
      return
    }

    if (value === 'other_income') {
      setFormKitchenId('')
      setAvailableFormFlows([])

      try {
        await loadFormOptions('', 'other_income')
      } catch (loadError) {
        console.error(loadError)
        setFormError('Gagal memuat rekening pemasukan.')
      }

      return
    }

    if (!formKitchenId) {
      setFormFlowType('')
      setFormError('Pilih dapur terlebih dahulu.')
      return
    }

    try {
      await loadFormOptions(formKitchenId, value)

      if (value === 'expense') {
        const selectedKitchen = kitchens.find(
          (kitchen) => kitchen.id === formKitchenId
        )
        const isSukaraja = selectedKitchen?.name?.includes('Sukaraja') ?? false

        if (!isSukaraja) {
          focusNominalInput()
        }
      } else if (
        value === 'ops_real' ||
        value === 'ops_disbursement_real' ||
        value === 'gas' ||
        value === 'ops_disbursement' ||
        value === 'operational_disbursement'
      ) {
        focusNominalInput()
      }
    } catch (loadError) {
      console.error(loadError)
      setFormError('Gagal memuat rekening atau supplier transaksi.')
    }
  }

  async function handleTransactionSubmit() {
    if (saving) return

    if (isOperator && formFlowType !== 'ops_disbursement_real') {
      setFormError('Operator hanya dapat menginput OPS - Pencairan Real.')
      return
    }

    if (!formDate) {
      setFormError('Tanggal wajib dipilih.')
      return
    }

    if (!formKitchenId) {
      setFormError('Dapur wajib dipilih.')
      return
    }

    if (!formFlowType) {
      setFormError('Jenis transaksi wajib dipilih.')
      return
    }

    const amount = parseIntegerInput(formAmount)

    if (!transactionDetailsUnlocked) {
      setFormError(
        formFlowType === 'income'
          ? 'Pilih rekening pemasukan terlebih dahulu.'
          : formFlowType === 'expense'
            ? 'Pilih supplier terlebih dahulu.'
            : formFlowType === 'gas'
              ? 'Rekening Operasional belum siap.'
              : formFlowType === 'ops_disbursement'
                ? 'Tujuan operasional belum siap.'
                : formFlowType === 'operational_disbursement'
                  ? 'Jenis operasional belum dipilih.'
                  : 'Lengkapi dapur dan jenis transaksi terlebih dahulu.'
      )
      return
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError('Nominal harus lebih dari 0.')
      return
    }

    if (
      (formFlowType === 'income' || formFlowType === 'gas') &&
      !formAccountId
    ) {
      setFormError('Rekening wajib dipilih.')
      return
    }

    if (formFlowType === 'ops_disbursement') {
      const operationalDestination = getMappedOperationalDestination(
        selectedFormKitchen?.name
      )

      if (!operationalDestination) {
        setFormError('Tujuan operasional belum siap.')
        return
      }
    }

    if (formFlowType === 'expense' && !formSupplierId) {
      setFormError('Supplier wajib dipilih.')
      return
    }

    if (formFlowType === 'operational_disbursement' && !formOperationalType) {
      setFormError('Jenis operasional wajib dipilih.')
      return
    }

    if (
      modalMode === 'create' &&
      formFlowType === 'operational_disbursement' &&
      formOperationalType &&
      (formOperationalType === 'vehicle_rent' ||
        !isOperationalTypeAvailable(
          selectedFormKitchen?.name,
          formOperationalType,
          formDate
        ))
    ) {
      setFormError('Jenis operasional tidak tersedia untuk dapur ini.')
      return
    }

    const payload = {
      transaction_date: formDate,
      kitchen_id:
        formKitchenId === TRANSFER_LAINNYA_KITCHEN_VALUE
          ? null
          : formKitchenId,
      amount,
      note:
        formFlowType === 'operational_disbursement'
          ? null
          : formNote.trim() || null,
      flow_type:
        formFlowType === 'gas'
          ? 'neutral'
          : formFlowType === 'ops_real'
            ? 'expense'
            : formFlowType === 'ops_disbursement_real'
              ? 'ops_disbursement_real'
              : formFlowType === 'other_income'
              ? 'income'
              : formFlowType,
      category:
        formFlowType === 'income' || formFlowType === 'other_income'
          ? 'RAB'
          : formFlowType === 'ops_real'
            ? 'OPS'
            : formFlowType === 'expense'
              ? 'Supplier'
              : formFlowType === 'ops_disbursement_real'
                ? 'OPS'
                : formFlowType === 'gas'
                  ? 'GAS'
              : formFlowType === 'operational_disbursement'
                ? 'OPERATIONAL'
                : 'OPS',
      account_id:
        formFlowType === 'income' ||
        formFlowType === 'other_income' ||
        formFlowType === 'gas'
          ? formAccountId || null
          : null,
      supplier_id: formFlowType === 'expense' ? formSupplierId || null : null,
      destination_label:
        formFlowType === 'ops_disbursement'
          ? getMappedOperationalDestination(selectedFormKitchen?.name)
          : null,
      operational_type:
        formFlowType === 'operational_disbursement'
          ? formOperationalType || null
          : null
    } as const

    setSaving(true)
    setFormError(null)

    try {
      if (modalMode === 'create') {
        const duplicate = await hasDuplicateTransaction(payload)

        let allowDuplicate = false

        if (duplicate) {
          if (formFlowType === 'ops_disbursement_real') {
            setToastMessage('OPS - Pencairan Real sudah tercatat dengan dapur, tanggal, nominal, dan catatan yang sama.')
            return
          }

          const confirmed = window.confirm(
            'Transaksi dengan tanggal, dapur, rekening - supplier, dan nominal yang sama sudah ada.\\n\\nTetap simpan?'
          )

          if (!confirmed) return
          allowDuplicate = true
        }

        if (!user?.id) {
          throw new Error('Pengguna pembuat transaksi tidak ditemukan.')
        }

        const createResult = await createTransaction(
          {
            ...payload,
            created_by: user.id,
            ...(formFlowType === 'ops_disbursement_real'
              ? { source_created_role: isAdmin ? 'Admin' : 'Operator' }
              : {})
          },
          supabase,
          { allowDuplicate }
        )

        if (createResult.duplicate && !('data' in createResult)) {
          setToastMessage('OPS - Pencairan Real sudah tercatat. Periksa kembali nominal dan catatan transaksi.')
          return
        }
      } else {
        if (!editingId) {
          throw new Error('ID transaksi tidak ditemukan')
        }

        if (formFlowType === 'ops_disbursement_real' && !user?.id) {
          throw new Error('Pengguna pengubah transaksi tidak ditemukan.')
        }
        await updateTransaction(
          editingId,
          {
            ...payload,
            ...(formFlowType === 'ops_disbursement_real'
              ? {
                  edited_by: user?.id ?? null,
                  edited_role: isAdmin ? 'Admin' : 'Operator',
                  edited_source: 'sim' as const
                }
              : {})
          },
          supabase,
          formFlowType === 'ops_disbursement_real' ? editingVersion ?? undefined : undefined
        )
      }

      if (modalMode === 'edit') {
        setModalOpen(false)
        setModalMode('create')
        setEditingId(null)
        setEditingVersion(null)
        resetTransactionForm()
      } else {
        // Keep the modal open for rapid multi-entry input.
        // Preserve kitchen + flow + date, clear only the field that
        // identifies the next transaction within that flow.
        setFormAmount('')
        setFormNote('')
        setFormError(null)

        if (formFlowType === 'income') {
          // Reuse a sole mapped destination; ask again only when multiple mappings exist.
          if (formAccounts.length === 1) {
            setFormAccountId(formAccounts[0].value)
            setFormEntryUnlocked(true)
          } else {
            setFormAccountId('')
            setFormEntryUnlocked(false)
          }
        } else if (formFlowType === 'other_income') {
          // Keep the destination account selected for rapid multi-entry input.
          setFormEntryUnlocked(Boolean(formAccountId))
        } else if (formFlowType === 'expense') {
          const isSukaraja = isSukarajaFormKitchen

          if (isSukaraja) {
            // Sukaraja: choose a supplier again for the next entry.
            setFormSupplierId('')
            setFormEntryUnlocked(false)
          } else {
            // Other kitchens: supplier is permanently Koperasi Arutala.
            // Keep it selected/locked so the next entry can be keyed immediately.
            setFormEntryUnlocked(true)
          }
        } else if (formFlowType === 'gas') {
          setFormEntryUnlocked(Boolean(formAccountId))
        } else if (formFlowType === 'ops_disbursement') {
          setFormAccountId('')
          setFormEntryUnlocked(true)
        } else if (formFlowType === 'ops_disbursement_real') {
          setFormAccountId('')
          setFormSupplierId('')
          setFormEntryUnlocked(true)
        } else if (formFlowType === 'operational_disbursement') {
          setFormAccountId('')
          setFormOperationalType('')
          setFormEntryUnlocked(false)
        }
      }

      const targetPage = 1
      setTransactionPage(targetPage)
      await refreshDashboard(false, false, targetPage)
    } catch (saveError) {
      console.error(saveError)
      const saveErrorCode =
        typeof saveError === 'object' && saveError !== null && 'code' in saveError
          ? saveError.code
          : null

      if (formFlowType === 'ops_disbursement_real' && saveErrorCode === '23505') {
        setToastMessage('Transaksi OPS - Pencairan Real dengan nominal dan catatan yang sama sudah ada untuk dapur dan tanggal ini.')
        return
      }

      setFormError(
        saveError instanceof Error
          ? saveError.message
          : 'Gagal menyimpan transaksi.'
      )
    } finally {
      setSaving(false)
    }
  }

  async function handleTransactionDelete(transaction: DashboardTransaction) {
    if (!canManageTransaction(transaction)) return

    const confirmed = window.confirm(
      `Hapus transaksi ${formatDate(transaction.transaction_date)} sebesar ${formatCurrency(
        Number(transaction.amount) || 0
      )}?`
    )

    if (!confirmed) return

    try {
      await deleteTransaction(
        transaction.id,
        supabase,
        transaction.flow_type === 'ops_disbursement_real' && user?.id
          ? {
              id: user.id,
              role: isAdmin ? 'Admin' : 'Operator',
              version: transaction.version
            }
          : undefined
      )

      const targetPage =
        transactionPage > 1 && transactions.length === 1
          ? transactionPage - 1
          : transactionPage

      setTransactionPage(targetPage)
      await refreshDashboard(false, false, targetPage)
    } catch (deleteError) {
      console.error(deleteError)
      setError('Gagal menghapus transaksi.')
    }
  }

  const transactionDetailsUnlocked = modalMode === 'edit' || formEntryUnlocked

  const totalTransactionPages = Math.max(
    1,
    Math.ceil(totalTransactions / DASHBOARD_HISTORY_PAGE_SIZE)
  )
  const transactionPaginationPages = getDashboardPaginationPages(
    transactionPage,
    totalTransactionPages
  )

  const kitchenFilterOptions = [
    { value: '', label: 'Semua dapur' },
    ...kitchens.map((kitchen) => ({
      value: kitchen.id,
      label: kitchen.name
    }))
  ]

  const flowFilterOptions = FLOW_OPTIONS.filter(
    (option) =>
      option.value === '' ||
      availableFilterFlows.includes(option.value as DashboardFlow)
  )

  const supplierFilterOptions = [
    {
      value: '',
      label: supplierPlaceholder
    },
    ...supplierOptions.map((option) => ({
      value: option.value,
      label: option.label
    }))
  ]

  const supplierFilterValue = filters.supplierFilter

  return (
    <div className="dashboard-page">
      <style>{`
        .dashboard-page .dashboard-transaction-form-date {
          display: grid;
          gap: 6px;
          min-width: 0;
          min-height: 0;
          align-self: start;
        }

        .dashboard-page .dashboard-transaction-form-date > span {
          color: var(--theme-text-secondary);
          font-size: 11px;
          font-weight: 700;
        }

        .dashboard-page .dashboard-transaction-form-date .single-date-picker {
          width: 100%;
        }

        .dashboard-page .dashboard-transaction-form-date .single-date-picker__label {
          display: none;
        }

        .dashboard-page .dashboard-transaction-form-date .single-date-picker__trigger {
          height: 38px;
          min-height: 38px;
        }
      `}</style>
      {error ? <div className="dashboard-error">{error}</div> : null}
      {toastMessage ? (
        <div
          role="alert"
          aria-live="assertive"
          style={{
            position: 'fixed',
            top: 20,
            right: 20,
            zIndex: 1200,
            maxWidth: 420,
            padding: '12px 16px',
            border: '1px solid rgba(248, 113, 113, 0.45)',
            borderRadius: 10,
            background: 'var(--theme-surface, #172033)',
            color: 'var(--theme-text, #f8fafc)',
            boxShadow: '0 12px 32px rgba(0, 0, 0, 0.28)',
            fontSize: 13,
            fontWeight: 600
          }}
        >
          {toastMessage}
        </div>
      ) : null}

      <section className="dashboard-layout-grid">
        <div className="dashboard-layout-column dashboard-layout-left">
  <article className="dashboard-panel dashboard-summary-panel">
          <div className="dashboard-panel-header">
            <div>
              <h2>Ringkasan{selectedFilterKitchen ? ` - ${selectedFilterKitchen.name}` : ''}</h2>
              <p className="dashboard-summary-period">
                {filters.startDate === filters.endDate
                  ? formatDate(filters.startDate)
                  : `${formatDate(filters.startDate)} – ${formatDate(filters.endDate)}`}
              </p>
            </div>
          </div>
  
          <div className="dashboard-summary-list">
            {showRabSummaryGroup ? (
              <>
                <div className="dashboard-summary-row">
                  <span>RAB - Pencairan</span>
                  {loading ? <Skeleton className="dashboard-summary-skeleton" /> : <strong>{formatCurrency(summary.income)}</strong>}
                </div>
                {showFullRabSummaryRows ? (
                  <>
                    <div className="dashboard-summary-row">
                      <span>RAB - Real</span>
                      {loading ? <Skeleton className="dashboard-summary-skeleton" /> : <strong>{formatCurrency(summary.expense)}</strong>}
                    </div>
                    <div className={`dashboard-summary-row dashboard-summary-row-balance ${rabBalance > 0 ? 'is-positive' : rabBalance < 0 ? 'is-negative' : 'is-zero'}`}>
                      <span>Sisa RAB</span>
                      {loading ? <Skeleton className="dashboard-summary-skeleton" /> : <strong>{formatCurrency(rabBalance)}</strong>}
                    </div>
                  </>
                ) : null}
              </>
            ) : null}

            {showArutalaSummaryGroup ? (
              <>
                {showRabSummaryGroup ? <div className="dashboard-summary-divider" aria-hidden="true" /> : null}
                <div className="dashboard-summary-row">
                  <span>OPS - Arutala</span>
                  {loading ? <Skeleton className="dashboard-summary-skeleton" /> : <strong>{formatCurrency(summary.gas)}</strong>}
                </div>
                {showFullArutalaSummaryRows ? (
                  <>
                    <div className="dashboard-summary-row">
                      <span>OPS - Arutala Real</span>
                      {loading ? <Skeleton className="dashboard-summary-skeleton" /> : <strong>{formatCurrency(summary.opsReal)}</strong>}
                    </div>
                    <div className={`dashboard-summary-row dashboard-summary-row-balance ${opsBalance > 0 ? 'is-positive' : opsBalance < 0 ? 'is-negative' : 'is-zero'}`}>
                      <span>Sisa OPS - Arutala</span>
                      {loading ? <Skeleton className="dashboard-summary-skeleton" /> : <strong>{formatCurrency(opsBalance)}</strong>}
                    </div>
                  </>
                ) : null}
              </>
            ) : null}

            {showOpsDisbursementSummaryGroup ? (
              <>
                {(showRabSummaryGroup || showArutalaSummaryGroup) ? <div className="dashboard-summary-divider" aria-hidden="true" /> : null}
                <div className="dashboard-summary-row">
                  <span>OPS - Pencairan</span>
                  {loading ? <Skeleton className="dashboard-summary-skeleton" /> : <strong>{formatCurrency(summary.operationalDisbursement)}</strong>}
                </div>
                <div className="dashboard-summary-row">
                  <span>OPS - Pencairan Real</span>
                  {loading ? <Skeleton className="dashboard-summary-skeleton" /> : <strong>{formatCurrency(summary.opsDisbursementReal)}</strong>}
                </div>
                <div className={`dashboard-summary-row dashboard-summary-row-balance ${summary.opsDisbursementRemaining > 0 ? 'is-positive' : summary.opsDisbursementRemaining < 0 ? 'is-negative' : 'is-zero'}`}>
                  <span>Sisa OPS - Pencairan</span>
                  {loading ? <Skeleton className="dashboard-summary-skeleton" /> : <strong>{formatCurrency(summary.opsDisbursementRemaining)}</strong>}
                </div>
              </>
            ) : null}

            {showSppgRentSummary ? (
              <>
                {(showRabSummaryGroup || showArutalaSummaryGroup || showOpsDisbursementSummaryGroup) ? (
                  <div className="dashboard-summary-divider" aria-hidden="true" />
                ) : null}
                <div className="dashboard-summary-row">
                  <span>Insentif SPPG</span>
                  {loading ? <Skeleton className="dashboard-summary-skeleton" /> : <strong>{formatCurrency(summary.sppgRent)}</strong>}
                </div>
              </>
            ) : null}
          </div>
        </article>
          
  <article className="dashboard-panel dashboard-status-panel dashboard-main-panel">
            <div className="dashboard-panel-header">
              <div>
                <h2>Status Pencairan</h2>
              </div>
            </div>
  
            {dailyStatus ? (
              <>
                <div className={`dashboard-operational-period ${showOperationalMonth ? '' : 'is-custom-range'}`}>
                  <div className="dashboard-operational-period-heading">
                    <strong>{showOperationalMonth ? `Bulan Operasional Ke-${dashboardPeriod.month}` : 'Rentang tanggal dipilih'}</strong>
                    <span>{formatDate(dashboardPeriod.startDate)} – {formatDate(dashboardPeriod.endDate)}</span>
                  </div>
                  {showOperationalMonth ? (
                    <div className="dashboard-operational-progress" role="progressbar" aria-valuemin={0} aria-valuemax={28} aria-valuenow={dashboardPeriod.day} aria-label={`Hari ke-${dashboardPeriod.day} dari 28`}>
                      <span style={{ width: `${dashboardPeriod.progress}%` }} />
                    </div>
                  ) : <div className="dashboard-operational-divider" aria-hidden="true" />}
                </div>
  
                <div className="dashboard-status-list">
                  {dailyStatus.rows.map((row) => {
                    const rowClass =
                      row.status === 'has_pencairan'
                        ? 'is-has-pencairan'
                        : 'is-empty'
  
                    return (
                      <div
                        className={`dashboard-status-row ${rowClass}`}
                        key={row.kitchen}
                      >
                        <div className="dashboard-status-identity">
                          <strong>{row.kitchen}</strong>
                          {(row.transactionCount + row.auditOnlyTransactionCount) > 0 ? (
                            <div
                              className="dashboard-status-counts"
                              aria-label={`${row.transactionCount} Valid / ${row.auditOnlyTransactionCount} Audit`}
                            >
                              <span className="dashboard-status-counts-valid">
                                {row.transactionCount} Valid
                              </span>
                              <span className="dashboard-status-counts-separator" aria-hidden="true">/</span>
                              <span className="dashboard-status-counts-audit">
                                {row.auditOnlyTransactionCount} Audit
                              </span>
                            </div>
                          ) : null}
                        </div>
  
                        <div className="dashboard-status-row-actions">
                          <div className="dashboard-status-flags">
                            {row.income ? (
                              <span
                                className="status-flag-rab is-done"
                                aria-label="RAB - Pencairan"
                                data-tooltip="RAB - Pencairan"
                                tabIndex={0}
                                role="img"
                              >
                                
                              </span>
                            ) : null}
                            {row.expense ? (
                              <span
                                className="status-flag-real-rab is-done"
                                aria-label="RAB - Real"
                                data-tooltip="RAB - Real"
                                tabIndex={0}
                                role="img"
                              >
                                
                              </span>
                            ) : null}
                            {row.gas ? (
                              <span
                                className="status-flag-gas is-done"
                                aria-label="OPS - Arutala"
                                data-tooltip="OPS - Arutala"
                                tabIndex={0}
                                role="img"
                              >
                                
                              </span>
                            ) : null}
                            {row.opsReal ? (
                              <span
                                className="status-flag-real-ops is-done"
                                aria-label="OPS - Arutala Real"
                                data-tooltip="OPS - Arutala Real"
                                tabIndex={0}
                                role="img"
                              >
                                
                              </span>
                            ) : null}
                            {row.operational ? (
                              <span
                                className="status-flag-pencairan-ops is-done"
                                aria-label="OPS - Pencairan"
                                data-tooltip="OPS - Pencairan"
                                tabIndex={0}
                                role="img"
                              >
                                
                              </span>
                            ) : null}
                            {row.opsDisbursementReal ? (
                              <span
                                className="status-flag-pencairan-ops-real is-done"
                                aria-label="OPS - Pencairan Real"
                                data-tooltip="OPS - Pencairan Real"
                                tabIndex={0}
                                role="img"
                              >
                                
                              </span>
                            ) : null}
                            {row.relawanSalary ? (
                              <span
                                className="status-flag-relawan-salary is-done"
                                aria-label="Gaji Relawan"
                                data-tooltip="Gaji Relawan"
                                tabIndex={0}
                                role="img"
                              >
                                
                              </span>
                            ) : null}
                            {row.picIncentive ? (
                              <span
                                className="status-flag-pic-incentive is-done"
                                aria-label="Insentif PIC"
                                data-tooltip="Insentif PIC"
                                tabIndex={0}
                                role="img"
                              >
                                
                              </span>
                            ) : null}
                            {row.sppgRent ? (
                              <span
                                className="status-flag-sppg-rent is-done"
                                aria-label="Insentif Fasilitas SPPG"
                                data-tooltip="Insentif Fasilitas SPPG"
                                tabIndex={0}
                                role="img"
                              >
                                
                              </span>
                            ) : null}

                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </>
            ) : (
              <div className="dashboard-empty">Memuat status dapur…</div>
            )}
          </article>
        </div>

        <div className="dashboard-layout-column dashboard-layout-right">
  <section className="dashboard-filter-card">
          <div className="dashboard-filter-heading">
            <div>
              <strong>Filter</strong>
            </div>
            <div className="dashboard-filter-actions">
              {canCreateDashboardTransaction ? (
                <button
                  type="button"
                  className="dashboard-transaction-action"
                  onClick={openCreateTransactionModal}
                >
                  + Transaksi
                </button>
              ) : null}
              <button
                type="button"
                className="dashboard-reset"
                onClick={() => {
                  setTransactionPage(1)
                  setFilters({
                    startDate: today,
                    endDate: today,
                    kitchenId: '',
                    flowType: '',
                    supplierFilter: ''
                  })
                }}
              >
                Reset
              </button>
            </div>
          </div>
  
          <div className={`dashboard-filter-grid${filters.flowType === 'operational_disbursement' ? ' is-operational' : ''}`}>
            <div className="dashboard-filter-field dashboard-date-range-field">
              <span>Periode</span>
              <DateRangePicker
                value={{
                  startDate: filters.startDate,
                  endDate: filters.endDate
                }}
                onChange={handleDateRangeChange}
              />
            </div>

            <div className="dashboard-filter-field">
              <span>Dapur</span>
              <CustomSelect
                aria-label="Dapur"
                value={filters.kitchenId}
                options={kitchenFilterOptions}
                placeholder="Semua dapur"
                onChange={(event) => handleKitchen(event.target.value)}
              />
            </div>

            <div className="dashboard-filter-field">
              <span>Jenis transaksi</span>
              <CustomSelect
                aria-label="Jenis transaksi"
                value={filters.flowType}
                options={flowFilterOptions}
                placeholder="Semua transaksi"
                onChange={(event) => void handleFlow(event.target.value as DashboardFlow | '')}
              />
            </div>

            {filters.flowType !== 'operational_disbursement' ? (
              <div className="dashboard-filter-field">
                <span>{supplierFilterLabel}</span>
                <CustomSelect
                  aria-label={supplierFilterLabel}
                  value={supplierFilterValue}
                  options={supplierFilterOptions}
                  placeholder={supplierPlaceholder}
                  disabled={supplierDisabled}
                  onChange={(event) => updateFilter('supplierFilter', event.target.value)}
                />
              </div>
            ) : null}
          </div>
        </section>
          
  <section className="dashboard-panel dashboard-history-panel dashboard-main-panel">
            <div className="dashboard-history-summary">
              Menampilkan {transactions.length} dari {totalTransactions} transaksi sesuai filter.
            </div>
  
            <div className={`dashboard-history${transactions.length === 0 ? ' is-empty' : ''}`}>
              {transactions.length ? (
                transactions.map((transaction) => {
                  const kitchen = kitchens.find(
                    (item) => item.id === transaction.kitchen_id
                  )
                  const account = transaction.accounts
                    ? Array.isArray(transaction.accounts)
                      ? transaction.accounts[0]
                      : transaction.accounts
                    : undefined
                  const supplier = transaction.suppliers
                    ? Array.isArray(transaction.suppliers)
                      ? transaction.suppliers[0]
                      : transaction.suppliers
                    : undefined
                  const accountSupplier = account
                    ? Array.isArray(account.income_suppliers)
                      ? account.income_suppliers[0]
                      : account.income_suppliers
                    : null
                  const temporaryDestination =
                    transaction.destination_label?.trim() ||
                    getMappedOperationalDestination(kitchen?.name)
                  const isOtherIncomeTransaction =
                    transaction.flow_type === 'income' && !transaction.kitchen_id
                  const hideUnmappedBusinessName =
                    (transaction.flow_type === 'expense' &&
                      transaction.category === 'OPS') ||
                    transaction.flow_type === 'ops_disbursement_real' ||
                    transaction.flow_type === 'operational_disbursement'
                  const businessName = hideUnmappedBusinessName
                    ? ''
                    : isOtherIncomeTransaction
                      ? account?.name?.trim() || 'Rekening'
                      : transaction.flow_type === 'expense'
                        ? supplier?.name?.trim() || 'Supplier tidak diketahui'
                        : transaction.flow_type === 'ops_disbursement'
                          ? temporaryDestination || 'Tujuan operasional'
                          : transaction.flow_type === 'operational_disbursement'
                            ? ''
                            : accountSupplier?.business_name?.trim() ||
                              account?.name?.trim() ||
                              'Transaksi'
                  const operationalMapping =
                    transaction.flow_type === 'operational_disbursement'
                      ? transaction.operational_account_mapping
                      : null
                  const ownerName =
                    transaction.flow_type === 'operational_disbursement'
                      ? operationalMapping?.owner_name ||
                        getOperationalDestinationLabel(
                          kitchen?.name,
                          transaction.operational_type,
                          transaction.transaction_date
                        ) || ''
                      : transaction.flow_type === 'expense' ||
                          transaction.flow_type === 'ops_disbursement'
                        ? ''
                        : accountSupplier?.owner_name?.trim() || ''
                  const bankAccount = operationalMapping
                    ? `${operationalMapping.bank} - ${operationalMapping.account_number}`
                    : account
                      ? account.bank + ' - ' + account.account_number
                      : ''
                  // Keep history type colors aligned with the dashboard payout status palette.
                  const transactionFlowClass = flowClass(
                    transaction.flow_type,
                    transaction.category
                  ).split(' ').slice(1).join(' ')
                  const isSecuritySalaryNote = transaction.note?.trim().toUpperCase().startsWith('GAJI SECURITY ')
                  const transactionTypeLabel = transaction.flow_type === 'operational_disbursement'
                    ? isSecuritySalaryNote
                      ? 'Gaji Security'
                      : operationalTypeLabel(transaction.operational_type)
                    : flowLabel(transaction.flow_type, transaction.category, transaction.accounts)
  
                  return (
                    <div className="dashboard-history-row" key={transaction.id}>
                      <div className="dashboard-history-main">
                        <div className="dashboard-history-heading">
                          <strong className="dashboard-history-kitchen">
                            {isOtherIncomeTransaction
                              ? 'Transfer Lainnya'
                              : kitchen?.name ?? 'Dapur tidak diketahui'}
                            {!isOtherIncomeTransaction && kitchen?.id_sppg ? (
                              <>
                                <span className="dashboard-history-kitchen-separator">
                                  /
                                </span>
                                <span className="dashboard-history-kitchen-id">
                                  {kitchen.id_sppg}
                                </span>
                              </>
                            ) : null}
                            {filters.startDate !== filters.endDate ? (
                              <>
                                <span className="dashboard-history-kitchen-separator">
                                  /
                                </span>
                                <span className="dashboard-history-kitchen-id dashboard-history-transaction-date">
                                  {formatDate(transaction.transaction_date).replace(/\s+/g, '-')}
                                </span>
                              </>
                            ) : null}
                          </strong>
  
                        </div>
  
                        {!hideUnmappedBusinessName || ownerName || bankAccount ? (
                          <div className="dashboard-history-party">
                            {!hideUnmappedBusinessName ? (
                              <strong
                                className={`dashboard-history-party-name ${transactionFlowClass}`}
                              >
                                {businessName || transaction.category || 'Transaksi'}
                              </strong>
                            ) : null}
  
                            {ownerName && !(transaction.flow_type === 'income' && !isOtherIncomeTransaction) ? (
                              <>
                                <i aria-hidden="true">•</i>
                                <span>{ownerName}</span>
                              </>
                            ) : null}
  
                            {bankAccount ? (
                              <>
                                <i aria-hidden="true">•</i>
                                <span>{bankAccount}</span>
                              </>
                            ) : null}
                          </div>
                        ) : null}
  
                        <span className={`dashboard-history-type ${transactionFlowClass}`}>
                          {transactionTypeLabel}
                        </span>
  
                        <div className="dashboard-history-divider" />
  
                        {transaction.flow_type === 'ops_disbursement_real' ? (
                          <button
                            type="button"
                            className="dashboard-history-note-trigger"
                            onClick={() => setNoteDetailTransaction(transaction)}
                            aria-label="Lihat catatan dan nominal OPS - Pencairan Real"
                          >
                            Lihat Catatan
                          </button>
                        ) : transaction.flow_type === 'expense' &&
                          transaction.category === 'OPS' &&
                          !transaction.note?.trim() ? null : (
                          <p className="dashboard-history-note">
                            <span>Catatan:</span> {transaction.note?.trim() || '-'}
                          </p>
                        )}
                        {transaction.flow_type === 'ops_disbursement_real' ? (
                          <p className="dashboard-history-note">
                            <span>Dibuat:</span> {transaction.source_created_role || (transaction.source_system === 'maker' ? 'Tidak tercatat (data lama)' : 'SIM')}
                            {transaction.edited_role ? (
                              <> <span>· Terakhir diubah:</span> {transaction.edited_role}</>
                            ) : null}
                          </p>
                        ) : null}
                      </div>
                      <div className="dashboard-history-side">
                        <strong className="dashboard-history-amount">
                          {formatCurrency(Number(transaction.amount))}
                        </strong>
  
                        {canManageTransaction(transaction) ? (
                          <div className="dashboard-history-actions">
                            <button
                              type="button"
                              className="dashboard-history-action-edit"
                              onClick={() =>
                                void openEditTransactionModal(transaction)
                              }
                              aria-label="Edit transaksi"
                              title="Edit transaksi"
                            >
                              <Pencil aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="dashboard-history-action-delete"
                              onClick={() =>
                                void handleTransactionDelete(transaction)
                              }
                              aria-label="Hapus transaksi"
                              title="Hapus transaksi"
                            >
                              <Trash2 aria-hidden="true" />
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  )
                })
              ) : (
                <div className="dashboard-empty">
                  Belum ada transaksi
                </div>
              )}
            </div>
  
            {totalTransactions > 0 ? (
              <nav
                className="dashboard-pagination"
                aria-label="Pagination riwayat transaksi"
              >

                <div className="dashboard-pagination-controls">
                  <button
                    type="button"
                    className="dashboard-pagination-button dashboard-pagination-nav"
                    disabled={transactionPage === 1 || loading}
                    onClick={() =>
                      setTransactionPage((current) => Math.max(1, current - 1))
                    }
                    aria-label="Halaman sebelumnya"
                  >
                    ‹
                  </button>
  
                  <div className="dashboard-pagination-pages">
                    {transactionPaginationPages.map((page, index) =>
                      page === 'ellipsis' ? (
                        <span
                          className="dashboard-pagination-ellipsis"
                          key={`ellipsis-${index}`}
                          aria-hidden="true"
                        >
                          …
                        </span>
                      ) : (
                        <button
                          key={page}
                          type="button"
                          className={`dashboard-pagination-page ${
                            page === transactionPage ? 'is-active' : ''
                          }`}
                          aria-current={
                            page === transactionPage ? 'page' : undefined
                          }
                          disabled={loading}
                          onClick={() => setTransactionPage(page)}
                        >
                          {page}
                        </button>
                      )
                    )}
                  </div>
  
                  <button
                    type="button"
                    className="dashboard-pagination-button dashboard-pagination-nav"
                    disabled={transactionPage >= totalTransactionPages || loading}
                    onClick={() =>
                      setTransactionPage((current) =>
                        Math.min(totalTransactionPages, current + 1)
                      )
                    }
                    aria-label="Halaman berikutnya"
                  >
                    ›
                  </button>
                </div>
              </nav>
            ) : null}
          </section>
        </div>
      </section>

      {modalOpen ? (
        <div
          className="dashboard-transaction-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeTransactionModal()
            }
          }}
        >
          <section
            className="dashboard-transaction-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dashboard-transaction-modal-title"
          >
            <div className="dashboard-transaction-modal-header">
              <div>
                <span>
                  {modalMode === 'edit' ? 'UBAH TRANSAKSI' : 'TRANSAKSI BARU'}
                </span>
                <h2 id="dashboard-transaction-modal-title">
                  {modalMode === 'edit' ? 'Edit Transaksi' : 'Tambah Transaksi'}
                </h2>
              </div>

              <button
                type="button"
                onClick={closeTransactionModal}
                disabled={saving}
                aria-label="Tutup"
              >
                ×
              </button>
            </div>

            {formError ? (
              <div className="dashboard-transaction-form-error">
                {formError}
              </div>
            ) : null}

            <div className="dashboard-transaction-form-grid">
              <div className="dashboard-transaction-form-column-left">
              <div className="dashboard-transaction-form-date">
                <SingleDatePicker
                  label="Tanggal"
                  labelPlacement="above"
                  value={formDate}
                  onChange={setFormDate}
                  disabled={saving}
                />
              </div>

              <label>
                <span>Dapur</span>
                <CustomSelect aria-label="Dapur"
                  value={formKitchenId}
                  disabled={modalMode === 'edit'}
                  onChange={(event) =>
                    void handleFormKitchenChange(event.target.value)
                  }
                >
                  <option value="">Pilih dapur</option>
                  {kitchens.map((kitchen) => (
                    <option key={kitchen.id} value={kitchen.id}>
                      {kitchen.name}
                    </option>
                  ))}
                  {!isOperator ? (
                    <option value={TRANSFER_LAINNYA_KITCHEN_VALUE}>
                      Transfer lainnya
                    </option>
                  ) : null}
                </CustomSelect>
              </label>

              <label>
                <span>Jenis transaksi</span>
                <CustomSelect aria-label="Jenis transaksi"
                  value={formFlowType}
                  disabled={
                    !formKitchenId ||
                    modalMode === 'edit' ||
                    formKitchenId === TRANSFER_LAINNYA_KITCHEN_VALUE ||
                    isOperator
                  }
                  onChange={(event) =>
                    void handleFormFlowChange(
                      event.target.value as DashboardFlow | ''
                    )
                  }
                >
                  {isOperator ? (
                    formKitchenId ? (
                      <option value="ops_disbursement_real">OPS - Pencairan Real</option>
                    ) : (
                      <option value="">Pilih dapur terlebih dahulu</option>
                    )
                  ) : formKitchenId === TRANSFER_LAINNYA_KITCHEN_VALUE ? (
                    <option value="income">RAB - Pencairan</option>
                  ) : (
                    <>
                      <option value="">
                        {!formKitchenId
                          ? 'Pilih dapur terlebih dahulu'
                          : 'Pilih jenis transaksi'}
                      </option>
                      {formKitchenId
                        ? ADMIN_ENTRY_FLOW_OPTIONS.filter((option) =>
                            availableFormFlows.includes(option.value)
                          ).map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))
                        : null}
                    </>
                  )}
                </CustomSelect>
              </label>

              {formFlowType === 'operational_disbursement' ? (
                <label>
                  <span>Jenis operasional</span>
                  <CustomSelect aria-label="Jenis operasional"
                    value={formOperationalType}
                    disabled={modalMode === 'edit'}
                    onChange={(event) => {
                      const value = event.target.value as typeof formOperationalType
                      setFormOperationalType(value)
                      setFormEntryUnlocked(Boolean(value))
                      if (value) {
                        focusNominalInput()
                      }
                    }}
                  >
                    <option value="">Pilih jenis operasional</option>
                    {OPERATIONAL_TYPE_OPTIONS.filter((option) =>
                      availableOperationalTypes.includes(option.value)
                    ).map((option) => {
                      const recipientLabel = getOperationalDestinationLabel(
                        selectedFormKitchen?.name,
                        option.value,
                        formDate
                      )
                      const normalizedKitchenName =
                        selectedFormKitchen?.name?.trim().toLowerCase()
                      const isCipetir = normalizedKitchenName === 'cipetir'
                      const isCihaurSalaryOrIncentive =
                        normalizedKitchenName === 'cihaur' &&
                        formDate >= CIHAUR_OPERATIONAL_POLICY_START_DATE &&
                        (option.value === 'relawan_salary' ||
                          option.value === 'pic_incentive')
                      const showRecipientLabel = Boolean(
                        recipientLabel &&
                          (isCipetir || isCihaurSalaryOrIncentive)
                      )

                      return (
                        <option key={option.value} value={option.value}>
                          {showRecipientLabel
                            ? `${option.label} — ${recipientLabel}`
                            : option.label}
                        </option>
                      )
                    })}
                    {modalMode === 'edit' &&
                    formOperationalType !== '' &&
                    (formOperationalType === 'vehicle_rent' ||
                      !availableOperationalTypes.includes(formOperationalType)) ? (
                      <option value={formOperationalType}>
                        {operationalTypeLabel(formOperationalType)} (riwayat)
                      </option>
                    ) : null}
                  </CustomSelect>
                </label>
              ) : formFlowType === 'ops_real' ? (
                <label>
                  <span>Realisasi OPS</span>
                  <div className="dashboard-transaction-fixed-account">Tanpa rekening dan supplier</div>
                </label>
              ) : formFlowType === 'ops_disbursement_real' ? (
                <label>
                  <span>Realisasi OPS - Pencairan</span>
                  <div className="dashboard-transaction-fixed-account">Tanpa rekening dan supplier</div>
                </label>
              ) : formFlowType === 'ops_disbursement' ? (
                <label>
                  <span>Tujuan operasional</span>
                  <input
                    type="text"
                    value={
                      getMappedOperationalDestination(selectedFormKitchen?.name) ?? ''
                    }
                    readOnly
                    disabled
                  />
                </label>
              ) : (
                <label>
                  <span>
                  {!formFlowType
                    ? 'Supplier - Rekening'
                    : formFlowType === 'other_income'
                      ? 'Rekening Pemasukan'
                      : formFlowType === 'expense'
                        ? 'RAB - Real'
                        : formFlowType === 'income'
                          ? 'Rekening Tujuan RAB - Pencairan'
                          : formFlowType === 'gas'
                            ? 'Rekening Operasional'
                            : 'Rekening'}
                  </span>

                  {formFlowType === 'expense' ? (
                    <CustomSelect aria-label="Supplier"
                      value={formSupplierId}
                      disabled={
                        !formKitchenId ||
                        !formFlowType ||
                        modalMode === 'edit' ||
                        !isSukarajaFormKitchen
                      }
                      onChange={(event) => {
                        const value = event.target.value
                        setFormSupplierId(value)
                        setFormEntryUnlocked(Boolean(value))

                        if (value) {
                          focusNominalInput()
                        }
                      }}
                    >
                      <option value="">
                        {!formKitchenId
                          ? 'Pilih dapur terlebih dahulu'
                          : 'Pilih supplier'}
                      </option>

                      {formSuppliers.map((supplier) => (
                        <option key={supplier.value} value={supplier.value}>
                          {supplier.label}
                        </option>
                      ))}
                    </CustomSelect>
                  ) : formFlowType === 'income' && formAccounts.length === 1 ? (
                    <div
                      className="dashboard-transaction-fixed-account"
                      title={getFormAccountLabel(formAccounts[0])}
                      aria-label={`Rekening tujuan otomatis: ${getFormAccountLabel(formAccounts[0])}`}
                      aria-live="polite"
                    >
                      <span>{getFormAccountLabel(formAccounts[0])}</span>
                      <small>Otomatis</small>
                    </div>
                  ) : formFlowType === 'income' && formAccounts.length === 0 ? (
                    <div
                      className="dashboard-transaction-fixed-account is-unavailable"
                      role="status"
                      aria-live="polite"
                    >
                      Belum ada rekening tujuan yang dimapping untuk dapur ini.
                    </div>
                  ) : (
                    <CustomSelect aria-label="Rekening"
                      value={formAccountId}
                      disabled={
                        (!formKitchenId && formFlowType !== 'other_income') ||
                        !formFlowType ||
                        modalMode === 'edit' ||
                        formFlowType === 'gas'
                      }
                      onChange={(event) => {
                        const value = event.target.value
                        setFormAccountId(value)
                        setFormEntryUnlocked(Boolean(value))

                        if (value) {
                          focusNominalInput()
                        }
                      }}
                    >
                      <option value="">
                        {formFlowType === 'other_income'
                          ? 'Pilih rekening pemasukan'
                          : !formKitchenId
                            ? 'Pilih dapur terlebih dahulu'
                            : !formFlowType
                              ? 'Pilih jenis transaksi terlebih dahulu'
                              : formFlowType === 'gas'
                                ? 'KOPERASI ARUTALA BNI'
                                : 'Pilih rekening'}
                      </option>

                      {formAccounts.map((account) => (
                        <option key={account.value} value={account.value}>
                          {getFormAccountLabel(account)}
                        </option>
                      ))}
                    </CustomSelect>
                  )}                </label>
              )}
              </div>

              <div className="dashboard-transaction-form-column-right">
              <label>
                <span>Nominal</span>
                <input
                  ref={nominalInputRef}
                  type="text"
                  inputMode="numeric"
                  value={formAmount}
                  disabled={!transactionDetailsUnlocked}
                  onChange={(event) =>
                    setFormAmount(formatIntegerInput(event.target.value))
                  }
                  placeholder="0"
                />
              </label>

              {formFlowType !== 'operational_disbursement' ? (
                <label className="dashboard-transaction-form-note">
                  <span>Catatan</span>
                  <textarea
                    rows={3}
                    value={formNote}
                    disabled={!transactionDetailsUnlocked}
                    onChange={(event) => setFormNote(event.target.value)}
                    onKeyDown={(event) => {
                      if (
                        event.key !== 'Enter' ||
                        event.nativeEvent.isComposing ||
                        !(event.ctrlKey || event.metaKey)
                      ) {
                        return
                      }

                      event.preventDefault()
                      void handleTransactionSubmit()
                    }}
                    placeholder={
                      formFlowType === 'other_income'
                        ? 'Masukkan catatan pemasukan - pencairan'
                        : transactionDetailsUnlocked
                          ? 'Tulis catatan transaksi...'
                          : 'Pilih dapur dan jenis transaksi terlebih dahulu'
                    }
                  />
                </label>
              ) : null}
              </div>
            </div>

            <div className="dashboard-transaction-modal-actions">
              <button
                type="button"
                onClick={closeTransactionModal}
                disabled={saving}
              >
                Batal
              </button>

              <button
                type="button"
                className="dashboard-transaction-action"
                onClick={() => void handleTransactionSubmit()}
                disabled={saving}
              >
                {saving
                  ? 'Menyimpan…'
                  : modalMode === 'edit'
                    ? 'Update Transaksi'
                    : 'Simpan Transaksi'}
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {noteDetailTransaction ? (
        <div
          className="modal-backdrop dashboard-note-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setNoteDetailTransaction(null)
            }
          }}
        >
          <section
            className="modal dashboard-note-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dashboard-note-modal-title"
          >
            <div className="dashboard-note-modal-header">
              <div>
                <span>DETAIL TRANSAKSI</span>
                <h2 id="dashboard-note-modal-title">
                  {kitchens.find((kitchen) => kitchen.id === noteDetailTransaction.kitchen_id)?.name || 'Dapur tidak diketahui'} / OPS - Pencairan Real
                </h2>
                <small className="dashboard-note-modal-date">
                  Tanggal transaksi: {formatDate(noteDetailTransaction.transaction_date).replace(/\s+/g, '-')}
                </small>
              </div>
              <button
                type="button"
                onClick={() => setNoteDetailTransaction(null)}
                aria-label="Tutup detail catatan"
                title="Tutup"
              >
                <X aria-hidden="true" />
              </button>
            </div>

            <div className="dashboard-note-modal-body">
              <div className="dashboard-note-modal-amount">
                <span>Total</span>
                <strong>{formatCurrency(Number(noteDetailTransaction.amount))}</strong>
              </div>
              <div className="dashboard-note-modal-note">
                <span>Catatan</span>
                <div className="dashboard-note-modal-note-content">
                  {noteDetailTransaction.note?.trim() || '-'}
                </div>
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  )
}
