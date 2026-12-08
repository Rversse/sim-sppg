import { useEffect, useMemo, useRef, useState } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Download,
  History,
  Pencil,
  Search,
  Trash2,
  X
} from 'lucide-react'

import {
  createBankTransaction,
  deleteBankTransaction,
  getAccountDisplayName,
  getAccountLabel,
  getBankHistoryPage,
  getBankOverview,
  getGuestBankOverview,
  getPaymentHistory,
  getRecipientAccounts,
  getRecipientHistory,
  isPriorityAccount,
  updateBankTransaction,
  type BankAccount,
  type BankAccountSummary,
  type BankHistoryPage,
  type BankOverview,
  type BankTransaction,
  type RecipientHistoryOption
} from '@/features/bank/bank-service'
import { exportBankTransactions } from '@/features/bank/bank-export'
import { SingleDatePicker } from '@/components/ui/date-picker'

import { supabase } from '@/lib/supabase'
import { BANK_MODULE_START_DATE } from '@/lib/app-config'
import { canAccess } from '@/features/auth/role-policy'
import { useAuth } from '@/features/auth/use-auth'

import {
  formatCurrency,
  formatDate,
  formatDateTime,
  getTodayLocal
} from '@/lib/formatters'

const HISTORY_PAGE_SIZE = 10
const MAX_AUTOCOMPLETE_RESULTS = 5

const PRIORITY_OWNERS = [
  'DEDE JAELANI',
  'AYI SUHERLAN',
  'TAUFIK SUKALARANG'
] as const

type TransferDestinationMode = '' | 'holding' | 'priority' | 'free'

type TransferFormState = {
  transactionDate: string
  accountId: string
  destinationMode: TransferDestinationMode
  recipientAccountId: string
  recipientName: string
  transferAmount: string
  adminFee: string
  paymentFor: string
}

function createEmptyTransferForm(): TransferFormState {
  return {
    transactionDate: getTodayLocal(),
    accountId: '',
    destinationMode: '',
    recipientAccountId: '',
    recipientName: '',
    transferAmount: '',
    adminFee: '',
    paymentFor: ''
  }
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

function formatBankAmount(value: number) {
  const parts = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    currencyDisplay: 'symbol',
    maximumFractionDigits: 0
  }).formatToParts(value)

  const prefix = `${parts
    .filter((part) => part.type === 'minusSign')
    .map((part) => part.value)
    .join('')}${parts.find((part) => part.type === 'currency')?.value ?? 'Rp'}`

  const numericValue = parts
    .filter((part) =>
      ['integer', 'group', 'decimal', 'fraction'].includes(part.type)
    )
    .map((part) => part.value)
    .join('')

  return {
    prefix,
    value: numericValue || '0'
  }
}

function BankAmountCell({
  value,
  className = ''
}: {
  value: number
  className?: string
}) {
  const formatted = formatBankAmount(value)

  return (
    <div className={`bank-amount ${className}`.trim()}>
      <span className="bank-amount-prefix">{formatted.prefix}</span>
      <span className="bank-amount-value">{formatted.value}</span>
    </div>
  )
}

function useBankHistoryTruncation(text: string) {
  const textRef = useRef<HTMLElement | null>(null)
  const [isTruncated, setIsTruncated] = useState(false)

  useEffect(() => {
    const element = textRef.current
    if (!element) return

    let active = true
    let firstFrame = 0
    let secondFrame = 0

    const checkOverflow = () => {
      if (!active || !element.isConnected) return
      const nextIsTruncated = element.scrollWidth > element.clientWidth + 1
      setIsTruncated((current) =>
        current === nextIsTruncated ? current : nextIsTruncated
      )
    }

    // Measure after layout, then again one frame later. The second check catches
    // text ellipsis that appears after the parent grid has completed reflow.
    const scheduleCheck = () => {
      window.cancelAnimationFrame(firstFrame)
      window.cancelAnimationFrame(secondFrame)
      firstFrame = window.requestAnimationFrame(() => {
        checkOverflow()
        secondFrame = window.requestAnimationFrame(checkOverflow)
      })
    }

    scheduleCheck()
    window.addEventListener('resize', scheduleCheck)

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(scheduleCheck)
        : null

    // Observe the text and its layout containers: card/grid width can change
    // without a change to the amount or title itself.
    let ancestor: HTMLElement | null = element
    let depth = 0
    while (ancestor && depth < 3) {
      observer?.observe(ancestor)
      ancestor = ancestor.parentElement
      depth += 1
    }

    // Font loading can change scrollWidth without changing the observed box.
    const fonts = document.fonts
    fonts?.addEventListener('loadingdone', scheduleCheck)
    if (fonts) void fonts.ready.then(scheduleCheck)

    return () => {
      active = false
      window.cancelAnimationFrame(firstFrame)
      window.cancelAnimationFrame(secondFrame)
      window.removeEventListener('resize', scheduleCheck)
      fonts?.removeEventListener('loadingdone', scheduleCheck)
      observer?.disconnect()
    }
  }, [text])

  return { textRef, isTruncated }
}

function BankHistoryAmount({
  text,
  className = '',
  alwaysShowTooltip = false
}: {
  text: string
  className?: string
  alwaysShowTooltip?: boolean
}) {
  const { textRef, isTruncated } = useBankHistoryTruncation(text)
  const showTooltip = alwaysShowTooltip || isTruncated
  const wrapperClassName = [
    'bank-history-amount',
    isTruncated ? 'is-truncated' : '',
    showTooltip ? 'has-tooltip' : ''
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <span
      className={wrapperClassName}
      data-full-amount={showTooltip ? text : undefined}
      tabIndex={showTooltip ? 0 : undefined}
      aria-label={showTooltip ? `Nominal lengkap: ${text}` : undefined}
    >
      <strong ref={textRef} className={className}>
        {text}
      </strong>
    </span>
  )
}

function BankHistoryHoverText({ text }: { text: string }) {
  const { textRef, isTruncated } = useBankHistoryTruncation(text)

  return (
    <span
      className={`bank-history-hover-text${isTruncated ? ' is-truncated' : ''}`}
      data-full-amount={isTruncated ? text : undefined}
      tabIndex={isTruncated ? 0 : undefined}
      aria-label={isTruncated ? `Teks lengkap: ${text}` : undefined}
    >
      <strong ref={textRef}>{text}</strong>
    </span>
  )
}

function getPaginationPages(currentPage: number, totalPages: number) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }

  const pages: Array<number | 'ellipsis'> = [1]

  if (currentPage > 4) pages.push('ellipsis')

  for (
    let page = Math.max(2, currentPage - 1);
    page <= Math.min(totalPages - 1, currentPage + 1);
    page += 1
  ) {
    pages.push(page)
  }

  if (currentPage < totalPages - 3) pages.push('ellipsis')

  pages.push(totalPages)

  return pages
}

function getPriorityIndex(account: BankAccount) {
  const owner = getAccountDisplayName(account).trim().toUpperCase()

  return PRIORITY_OWNERS.indexOf(owner as (typeof PRIORITY_OWNERS)[number])
}

function getAccountGroups(summaries: BankAccountSummary[]) {
  const holding: BankAccountSummary[] = []
  const priority: BankAccountSummary[] = []
  const others: BankAccountSummary[] = []

  for (const summary of summaries) {
    if (summary.account.is_holding_destination) {
      holding.push(summary)
      continue
    }

    if (isPriorityAccount(summary.account, PRIORITY_OWNERS)) {
      priority.push(summary)
      continue
    }

    others.push(summary)
  }

  const sortByName = (a: BankAccountSummary, b: BankAccountSummary) =>
    getAccountDisplayName(a.account).localeCompare(
      getAccountDisplayName(b.account),
      'id'
    )

  holding.sort(sortByName)
  priority.sort((a, b) => {
    const priorityDelta =
      getPriorityIndex(a.account) - getPriorityIndex(b.account)

    return priorityDelta !== 0 ? priorityDelta : sortByName(a, b)
  })
  others.sort(sortByName)

  return { holding, priority, others }
}

function getSenderBalance(overview: BankOverview | null, accountId: string) {
  const summary = overview?.summaries.find(
    (item) => item.account.id === accountId
  )

  if (summary) {
    return summary.balance
  }

  const account = overview?.accounts.find((item) => item.id === accountId)

  return Number(account?.opening_balance) || 0
}

function getPartnerName(transaction: BankTransaction, incoming: boolean) {
  if (incoming) {
    return (
      (transaction.sender ? getAccountDisplayName(transaction.sender) : '') ||
      transaction.sender?.name ||
      transaction.recipient_name ||
      'Rekening'
    )
  }

  return (
    (transaction.recipient
      ? getAccountDisplayName(transaction.recipient)
      : '') ||
    transaction.recipient?.name ||
    transaction.recipient_name ||
    'Penerima'
  )
}

function AccountTableRow({
  summary,
  accountType,
  onOpenHistory,
  isGuest
}: {
  summary: BankAccountSummary
  accountType: 'holding' | 'priority' | 'others'
  onOpenHistory: () => void
  isGuest: boolean
}) {
  const account = summary.account

  return (
    <tr className={`bank-account-row bank-account-row--${accountType}`}>
      <td className="bank-account-identity">
        <div className="bank-account-name">{account.name}</div>
        <div className="bank-account-meta">
          <span className="bank-account-meta-owner">
            {getAccountDisplayName(account)}
          </span>
          <span className="bank-account-meta-separator">•</span>
          <span className="bank-account-meta-bank">{account.bank}</span>
          {account.account_number ? (
            <>
              <span className="bank-account-meta-separator">•</span>
              <span className="bank-account-meta-number">
                {isGuest ? `••${account.account_number}` : account.account_number}
              </span>
            </>
          ) : null}
        </div>
      </td>

      <td className="bank-number-cell">
        <BankAmountCell value={Number(account.opening_balance) || 0} />
      </td>

      <td className="bank-number-cell bank-number-cell--income">
        <BankAmountCell value={summary.disbursementIncome} />
      </td>

      <td className="bank-number-cell bank-number-cell--income">
        <BankAmountCell value={summary.transferIncome} />
      </td>

      <td className="bank-number-cell bank-number-cell--expense">
        <BankAmountCell value={summary.transferExpense} />
      </td>

      <td className="bank-number-cell bank-number-cell--balance">
        <BankAmountCell value={summary.balance} />
      </td>

      {!isGuest ? (
        <td className="bank-action-cell">
          <button
            type="button"
            className="bank-history-button"
            onClick={onOpenHistory}
            aria-label={`Lihat riwayat ${account.name}`}
            title={`Lihat riwayat ${account.name}`}
          >
            <History aria-hidden="true" />
            <span>Riwayat</span>
          </button>
        </td>
      ) : null}
    </tr>
  )
}

export function BankPage() {
  const { user } = useAuth()
  const isGuest = Boolean(user && (user.role as string) === 'guest')

  const [overview, setOverview] = useState<BankOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [accountSearch, setAccountSearch] = useState('')

  const [historyAccountId, setHistoryAccountId] = useState<string | null>(null)
  const [historyPage, setHistoryPage] = useState(1)
  const [historyPageData, setHistoryPageData] =
    useState<BankHistoryPage | null>(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const [historySearchOpen, setHistorySearchOpen] = useState(false)
  const [historySearchQuery, setHistorySearchQuery] = useState('')

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [editingTransactionId, setEditingTransactionId] = useState<
    string | null
  >(null)
  const [editingTransactionCreatedBy, setEditingTransactionCreatedBy] =
    useState('')
  const [isSavingTransaction, setIsSavingTransaction] = useState(false)
  const [isDeletingTransaction, setIsDeletingTransaction] = useState(false)
  const [createError, setCreateError] = useState('')
  const [isExportModalOpen, setIsExportModalOpen] = useState(false)
  const [exportStartDate, setExportStartDate] = useState(
    BANK_MODULE_START_DATE
  )
  const [exportEndDate, setExportEndDate] = useState(getTodayLocal())
  const [exportLoading, setExportLoading] = useState(false)
  const [exportError, setExportError] = useState('')

  const [transferForm, setTransferForm] = useState<TransferFormState>(
    createEmptyTransferForm()
  )

  const [recipientHistory, setRecipientHistory] = useState<
    RecipientHistoryOption[]
  >([])
  const [paymentHistory, setPaymentHistory] = useState<string[]>([])
  const [recipientQuery, setRecipientQuery] = useState('')
  const [paymentQuery, setPaymentQuery] = useState('')
  const [recipientAutocompleteOpen, setRecipientAutocompleteOpen] =
    useState(false)
  const [paymentAutocompleteOpen, setPaymentAutocompleteOpen] = useState(false)

  const canSearchAccountHistory = canAccess(user?.role, 'reports.view')
  const canCreateTransaction = canAccess(user?.role, 'bank.transaction.create')
  const canExportBankTransactions = canAccess(user?.role, 'bank.export')

  useEffect(() => {
    let cancelled = false
    let refreshInFlight = false
    let refreshQueued = false
    let refreshTimer: ReturnType<typeof window.setTimeout> | null = null

    const refreshOverview = async (showLoading = false) => {
      if (cancelled) {
        return
      }

      if (refreshInFlight) {
        refreshQueued = true
        return
      }

      refreshInFlight = true
      refreshQueued = false

      if (showLoading) {
        setLoading(true)
      }

      try {
        const data = isGuest
          ? await getGuestBankOverview()
          : await getBankOverview()

        if (cancelled) {
          return
        }

        setOverview(data)
        setErrorMessage('')
      } catch (error: unknown) {
        if (cancelled) {
          return
        }

        console.error(error)
        setErrorMessage('Gagal memuat transaksi bank.')
      } finally {
        refreshInFlight = false

        if (!cancelled && showLoading) {
          setLoading(false)
        }

        if (!cancelled && refreshQueued) {
          refreshQueued = false
          void refreshOverview()
        }
      }
    }

    const scheduleOverviewRefresh = () => {
      if (cancelled || refreshTimer !== null) {
        return
      }

      refreshTimer = window.setTimeout(() => {
        refreshTimer = null
        void refreshOverview()
      }, 150)
    }

    void refreshOverview(true)

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') scheduleOverviewRefresh()
    }
    window.addEventListener('focus', scheduleOverviewRefresh)
    window.addEventListener('pageshow', scheduleOverviewRefresh)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    if (isGuest) {
      return () => {
        cancelled = true
        window.removeEventListener('focus', scheduleOverviewRefresh)
        window.removeEventListener('pageshow', scheduleOverviewRefresh)
        document.removeEventListener('visibilitychange', handleVisibilityChange)
        if (refreshTimer !== null) {
          window.clearTimeout(refreshTimer)
        }
      }
    }

    let channelDisposed = false
    let hasConnected = false

    const channel = supabase
      .channel(
        `bank-page-live-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'bank_transactions'
        },
        scheduleOverviewRefresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'transactions'
        },
        scheduleOverviewRefresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'accounts'
        },
        scheduleOverviewRefresh
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'income_suppliers'
        },
        scheduleOverviewRefresh
      )
      .subscribe((status) => {
        if (cancelled || channelDisposed) {
          return
        }

        if (status === 'SUBSCRIBED') {
          if (hasConnected) scheduleOverviewRefresh()
          hasConnected = true
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          console.warn(`Bank realtime subscription status: ${status}`)
        }
      })

    return () => {
      cancelled = true
      channelDisposed = true
      window.removeEventListener('focus', scheduleOverviewRefresh)
      window.removeEventListener('pageshow', scheduleOverviewRefresh)
      document.removeEventListener('visibilitychange', handleVisibilityChange)

      if (refreshTimer !== null) {
        window.clearTimeout(refreshTimer)
      }

      void supabase.removeChannel(channel)
    }
  }, [isGuest])

  const totalSummary = useMemo(() => {
    if (overview?.totals) return overview.totals

    const summaries = overview?.summaries ?? []

    return summaries.reduce(
      (total, summary) => ({
        balance: total.balance + summary.balance,
        disbursementIncome:
          total.disbursementIncome + summary.disbursementIncome,
        transferIncome: total.transferIncome + summary.transferIncome,
        transferExpense: total.transferExpense + summary.transferExpense
      }),
      {
        balance: 0,
        disbursementIncome: 0,
        transferIncome: 0,
        transferExpense: 0
      }
    )
  }, [overview])

  const historySummary = useMemo(
    () =>
      overview?.summaries.find(
        (summary) => summary.account.id === historyAccountId
      ) ?? null,
    [historyAccountId, overview]
  )

  const historyTotal = historyPageData?.total ?? 0
  const historyTotalPages = Math.max(
    1,
    Math.ceil(historyTotal / HISTORY_PAGE_SIZE)
  )
  const historyTransactions = historyPageData?.transactions ?? []
  const historyPages = getPaginationPages(historyPage, historyTotalPages)

  const senderAccounts = useMemo(() => {
    if (!overview) {
      return {
        holding: [] as BankAccount[],
        priority: [] as BankAccount[],
        others: [] as BankAccount[]
      }
    }

    const holding: BankAccount[] = []
    const priority: BankAccount[] = []
    const others: BankAccount[] = []

    for (const account of overview.accounts) {
      if (account.is_holding_destination) {
        holding.push(account)
        continue
      }

      if (isPriorityAccount(account, PRIORITY_OWNERS)) {
        priority.push(account)
        continue
      }

      others.push(account)
    }

    const sortByName = (a: BankAccount, b: BankAccount) =>
      getAccountDisplayName(a).localeCompare(getAccountDisplayName(b), 'id', {
        sensitivity: 'base'
      })

    holding.sort(sortByName)
    others.sort(sortByName)

    priority.sort((a, b) => {
      const aIndex = PRIORITY_OWNERS.indexOf(
        getAccountDisplayName(a)
          .trim()
          .toUpperCase() as (typeof PRIORITY_OWNERS)[number]
      )
      const bIndex = PRIORITY_OWNERS.indexOf(
        getAccountDisplayName(b)
          .trim()
          .toUpperCase() as (typeof PRIORITY_OWNERS)[number]
      )

      if (aIndex !== bIndex) return aIndex - bIndex

      return sortByName(a, b)
    })

    return { holding, priority, others }
  }, [overview])

  const registeredRecipientAccounts = useMemo(() => {
    if (!overview || !transferForm.accountId) return []

    if (transferForm.destinationMode === 'holding') {
      return getRecipientAccounts(
        overview.accounts,
        transferForm.accountId,
        'holding',
        PRIORITY_OWNERS
      )
    }

    if (transferForm.destinationMode === 'priority') {
      return getRecipientAccounts(
        overview.accounts,
        transferForm.accountId,
        'priority',
        PRIORITY_OWNERS
      )
    }

    return []
  }, [overview, transferForm.accountId, transferForm.destinationMode])

  const senderBalance = useMemo(
    () => getSenderBalance(overview, transferForm.accountId),
    [overview, transferForm.accountId]
  )

  const isRegisteredMode =
    transferForm.destinationMode === 'holding' ||
    transferForm.destinationMode === 'priority'

  const hasDestination = isRegisteredMode
    ? Boolean(transferForm.recipientAccountId)
    : transferForm.destinationMode === 'free'
      ? Boolean(transferForm.recipientName.trim())
      : false

  const recipientSuggestions = useMemo(() => {
    const query = recipientQuery.trim().toLowerCase()

    return recipientHistory
      .filter((item) => !query || item.label.toLowerCase().includes(query))
      .slice(0, MAX_AUTOCOMPLETE_RESULTS)
  }, [recipientHistory, recipientQuery])

  const paymentSuggestions = useMemo(() => {
    const query = paymentQuery.trim().toLowerCase()

    return paymentHistory
      .filter((item) => !query || item.toLowerCase().includes(query))
      .slice(0, MAX_AUTOCOMPLETE_RESULTS)
  }, [paymentHistory, paymentQuery])

  useEffect(() => {
    if (!historyAccountId || !historySummary) return

    let cancelled = false

    void getBankHistoryPage(
      historyAccountId,
      historyPage,
      HISTORY_PAGE_SIZE,
      historySummary.balance,
      undefined,
      historySearchQuery
    )
      .then((data) => {
        if (cancelled) return

        setHistoryPageData(data)
        setHistoryError('')
      })
      .catch((error: unknown) => {
        if (cancelled) return

        console.error(error)
        setHistoryPageData(null)
        setHistoryError(
          error instanceof Error
            ? error.message
            : 'Gagal memuat riwayat rekening.'
        )
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [historyAccountId, historyPage, historySummary, historySearchQuery])

  useEffect(() => {
    if (!isCreateModalOpen) return

    let cancelled = false

    void Promise.all([
      getRecipientHistory(BANK_MODULE_START_DATE),
      getPaymentHistory(BANK_MODULE_START_DATE)
    ])
      .then(([recipientData, paymentData]) => {
        if (cancelled) return

        setRecipientHistory(recipientData)
        setPaymentHistory(paymentData)
      })
      .catch((error: unknown) => {
        console.error(error)
      })

    return () => {
      cancelled = true
    }
  }, [isCreateModalOpen])

  function openExportModal() {
    setExportStartDate(BANK_MODULE_START_DATE)
    setExportEndDate(getTodayLocal())
    setExportError('')
    setIsExportModalOpen(true)
  }

  function closeExportModal() {
    if (exportLoading) return

    setIsExportModalOpen(false)
    setExportError('')
  }

  async function handleExportBankTransactions() {
    if (exportLoading) return

    setExportError('')

    if (!exportStartDate || !exportEndDate) {
      setExportError('Pilih tanggal awal dan tanggal akhir export.')
      return
    }

    if (exportStartDate < BANK_MODULE_START_DATE) {
      setExportError(
        'Data Transaksi Bank tersedia mulai ' +
          formatDate(BANK_MODULE_START_DATE) +
          '.'
      )
      return
    }

    if (exportStartDate > exportEndDate) {
      setExportError('Tanggal awal tidak boleh melewati tanggal akhir.')
      return
    }

    if (exportEndDate > getTodayLocal()) {
      setExportError('Tanggal akhir tidak boleh melewati hari ini.')
      return
    }

    setExportLoading(true)

    try {
      await exportBankTransactions(exportStartDate, exportEndDate)
      setIsExportModalOpen(false)
    } catch (error: unknown) {
      console.error(error)
      setExportError(
        error instanceof Error
          ? error.message
          : 'Gagal mengekspor transaksi bank.'
      )
    } finally {
      setExportLoading(false)
    }
  }

  function resetAutocomplete() {
    setRecipientQuery('')
    setPaymentQuery('')
    setRecipientAutocompleteOpen(false)
    setPaymentAutocompleteOpen(false)
  }

  function openHistory(accountId: string) {
    setHistoryLoading(true)
    setHistoryAccountId(accountId)
    setHistoryPage(1)
    setHistoryPageData(null)
    setHistoryError('')
    setHistorySearchOpen(false)
    setHistorySearchQuery('')
  }

  function closeHistory() {
    setHistoryAccountId(null)
    setHistoryPage(1)
    setHistoryPageData(null)
    setHistoryError('')
    setHistorySearchOpen(false)
    setHistorySearchQuery('')
  }

  function openCreateModal() {
    setEditingTransactionId(null)
    setEditingTransactionCreatedBy('')
    setTransferForm(createEmptyTransferForm())
    setCreateError('')
    resetAutocomplete()
    setIsCreateModalOpen(true)
  }

  function openEditModal(transaction: BankTransaction) {
    const editMode: TransferDestinationMode = transaction.recipient_account_id
      ? transaction.recipient
        ? transaction.recipient.is_holding_destination
          ? 'holding'
          : isPriorityAccount(transaction.recipient, PRIORITY_OWNERS)
            ? 'priority'
            : 'holding'
        : 'holding'
      : 'free'

    setHistoryAccountId(null)
    setEditingTransactionId(transaction.id)
    setEditingTransactionCreatedBy(transaction.created_by ?? '')
    setTransferForm({
      transactionDate: transaction.transaction_date,
      accountId: transaction.account_id,
      destinationMode: editMode,
      recipientAccountId: transaction.recipient_account_id ?? '',
      recipientName: transaction.recipient_name ?? '',
      transferAmount: formatIntegerInput(String(transaction.transfer_amount)),
      adminFee: formatIntegerInput(String(transaction.admin_fee)),
      paymentFor: transaction.payment_for ?? ''
    })
    setRecipientQuery(transaction.recipient_name ?? '')
    setPaymentQuery(transaction.payment_for ?? '')
    setRecipientAutocompleteOpen(false)
    setPaymentAutocompleteOpen(false)
    setCreateError('')
    setIsCreateModalOpen(true)
  }

  function closeCreateModal() {
    if (isSavingTransaction) return

    setIsCreateModalOpen(false)
    setEditingTransactionId(null)
    setEditingTransactionCreatedBy('')
    setCreateError('')
    resetAutocomplete()
  }

  function handleSenderChange(accountId: string) {
    setTransferForm((current) => ({
      ...current,
      accountId,
      destinationMode: '',
      recipientAccountId: '',
      recipientName: '',
      transferAmount: '',
      adminFee: '',
      paymentFor: ''
    }))

    resetAutocomplete()
  }

  function handleDestinationModeChange(mode: TransferDestinationMode) {
    setTransferForm((current) => ({
      ...current,
      destinationMode: mode,
      recipientAccountId: '',
      recipientName: ''
    }))

    resetAutocomplete()
  }

  function handleRegisteredRecipientChange(recipientAccountId: string) {
    const recipient = registeredRecipientAccounts.find(
      (account) => account.id === recipientAccountId
    )

    setTransferForm((current) => ({
      ...current,
      recipientAccountId,
      recipientName: recipient ? getAccountDisplayName(recipient) : ''
    }))

    setPaymentQuery('')
    setPaymentAutocompleteOpen(false)
  }

  function handleFreeRecipientChange(value: string) {
    setTransferForm((current) => ({
      ...current,
      recipientAccountId: '',
      recipientName: value
    }))

    setRecipientQuery(value)
    setRecipientAutocompleteOpen(true)
  }

  function selectRecipientSuggestion(option: RecipientHistoryOption) {
    setTransferForm((current) => ({
      ...current,
      recipientAccountId: '',
      recipientName: option.value
    }))

    setRecipientQuery(option.value)
    setRecipientAutocompleteOpen(false)
  }

  function selectPaymentSuggestion(value: string) {
    setTransferForm((current) => ({
      ...current,
      paymentFor: value
    }))

    setPaymentQuery(value)
    setPaymentAutocompleteOpen(false)
  }

  async function handleSaveTransaction() {
    if (isSavingTransaction || !user) return

    setCreateError('')

    if (!transferForm.accountId) {
      setCreateError('Pilih rekening pengirim.')
      return
    }

    if (!hasDestination) {
      setCreateError('Pilih atau isi tujuan transfer.')
      return
    }

    const transferAmount = parseIntegerInput(transferForm.transferAmount)
    const adminFee = parseIntegerInput(transferForm.adminFee)

    if (!Number.isFinite(transferAmount) || transferAmount <= 0) {
      setCreateError('Nominal transfer harus lebih dari 0.')
      return
    }

    if (!Number.isFinite(adminFee) || adminFee < 0) {
      setCreateError('Biaya admin tidak boleh negatif.')
      return
    }

    setIsSavingTransaction(true)

    try {
      const payload = {
        transaction_date: transferForm.transactionDate,
        account_id: transferForm.accountId,
        recipient_account_id:
          isRegisteredMode && transferForm.recipientAccountId
            ? transferForm.recipientAccountId
            : null,
        recipient_name: transferForm.recipientName.trim(),
        transfer_amount: transferAmount,
        admin_fee: adminFee,
        payment_for: transferForm.paymentFor.trim(),
        transfer_type: 'normal' as const,
        created_by: editingTransactionId
          ? editingTransactionCreatedBy || user.id
          : user.id
      }

      if (editingTransactionId) {
        await updateBankTransaction(editingTransactionId, payload)
      } else {
        await createBankTransaction(payload)
      }

      const refreshedOverview = await getBankOverview()

      setOverview(refreshedOverview)
      closeCreateModal()
    } catch (error: unknown) {
      console.error(error)

      setCreateError(
        error instanceof Error
          ? error.message
          : editingTransactionId
            ? 'Gagal mengubah transfer.'
            : 'Gagal menyimpan transfer.'
      )
    } finally {
      setIsSavingTransaction(false)
    }
  }

  async function handleDeleteTransaction(transaction: BankTransaction) {
    if (isDeletingTransaction) return

    const confirmed = window.confirm(
      `Hapus transfer ${formatCurrency(Number(transaction.transfer_amount) || 0)}?\n\nTindakan ini tidak dapat dibatalkan.`
    )

    if (!confirmed) return

    setIsDeletingTransaction(true)

    try {
      await deleteBankTransaction(transaction.id)

      if (editingTransactionId === transaction.id) {
        closeCreateModal()
      }

      const refreshedOverview = await getBankOverview()
      setOverview(refreshedOverview)
      setHistoryPage(1)
    } catch (error: unknown) {
      console.error(error)
      window.alert(
        error instanceof Error ? error.message : 'Gagal menghapus transfer.'
      )
    } finally {
      setIsDeletingTransaction(false)
    }
  }

  return (
    <>
      <div className="bank-page">
        {loading ? (
          <div className="bank-loading-layout" role="status" aria-label="Memuat data rekening dan transaksi" aria-busy="true">
            <div className="bank-summary-grid">
              {Array.from({ length: 4 }, (_, i) => <article className="bank-summary-card" key={i}><Skeleton className="bank-skeleton-label" /><Skeleton className="bank-skeleton-value" /><Skeleton className="bank-skeleton-caption" /></article>)}
            </div>
            <section className="bank-accounts-panel">
              <Skeleton className="bank-skeleton-heading" />
              {Array.from({ length: 5 }, (_, row) => <div className="bank-skeleton-row" key={row}>{Array.from({ length: 5 }, (_, col) => <Skeleton key={col} />)}</div>)}
            </section>
          </div>
        ) : errorMessage ? (
          <section className="bank-accounts-panel">
            <div className="bank-empty bank-error">{errorMessage}</div>
          </section>
        ) : (
          <>
            <section className="bank-summary-grid">
              <article className="bank-summary-card income">
                <span>Total pencairan masuk</span>
                <strong>
                  {formatCurrency(totalSummary.disbursementIncome)}
                </strong>
                <small>dari pencairan dashboard</small>
              </article>

              <article className="bank-summary-card transfer-in">
                <span>Total transfer masuk</span>
                <strong>{formatCurrency(totalSummary.transferIncome)}</strong>
                <small>dari transfer antar rekening</small>
              </article>

              <article className="bank-summary-card expense">
                <span>Total transfer keluar</span>
                <strong>{formatCurrency(totalSummary.transferExpense)}</strong>
                <small>termasuk biaya admin</small>
              </article>

              <article className="bank-summary-card balance">
                <span>Total saldo akhir</span>
                <strong>{formatCurrency(totalSummary.balance)}</strong>
                <small>(saldo awal + masuk) - keluar</small>
              </article>
            </section>

            <section className="bank-accounts-panel">
              <div className="bank-panel-header">
                <div className="bank-panel-heading">
                  <h2>Rekening</h2>
                  <p>{isGuest ? 'Ringkasan nominal rekening penampung dan prioritas.' : 'Klik Riwayat untuk melihat detail per rekening.'}</p>
                </div>

                <div className="bank-account-tools">
                  <label
                    className="bank-account-search"
                    htmlFor="bank-account-search"
                  >
                    <Search aria-hidden="true" />
                    <input
                      id="bank-account-search"
                      type="search"
                      value={accountSearch}
                      onChange={(event) => setAccountSearch(event.target.value)}
                      placeholder="Cari rekening"
                      aria-label="Cari rekening"
                      autoComplete="off"
                    />
                  </label>

                  <span className="bank-count">
                    {overview?.summaries.length ?? 0} rekening
                  </span>

                  <span className="bank-period-label">
                    Periode Pencairan: 20 Juli 2026 – H+2 Hari
                  </span>

                  {canExportBankTransactions ? (
                    <button
                      type="button"
                      className="bank-secondary-button bank-export-button"
                      onClick={openExportModal}
                    >
                      <Download aria-hidden="true" />
                      Export Excel
                    </button>
                  ) : null}

                  {canCreateTransaction ? (
                    <button
                      type="button"
                      className="bank-primary-button"
                      onClick={openCreateModal}
                      disabled={!overview?.accounts.length}
                    >
                      + Transfer
                    </button>
                  ) : null}
                </div>
              </div>

              {overview?.summaries.length ? (
                (() => {
                  const query = accountSearch.trim().toLowerCase()
                  const availableSummaries = isGuest
                    ? overview.summaries.filter(
                        (summary) =>
                          summary.account.is_holding_destination ||
                          isPriorityAccount(summary.account, PRIORITY_OWNERS)
                      )
                    : overview.summaries
                  const filteredSummaries = query
                    ? availableSummaries.filter((summary) => {
                        const account = summary.account
                        const searchable = [
                          account.name,
                          getAccountDisplayName(account),
                          account.bank,
                          account.account_number ?? ''
                        ]
                          .join(' ')
                          .toLowerCase()

                        return searchable.includes(query)
                      })
                    : availableSummaries

                  const groups = getAccountGroups(filteredSummaries)
                  const renderGroupRows = (
                    title: string,
                    items: BankAccountSummary[],
                    accountType: 'holding' | 'priority' | 'others'
                  ) => {
                    if (!items.length) return null

                    return (
                      <>
                        <tr
                          className={`bank-account-group-row bank-account-group-row--${accountType}`}
                        >
                          <th colSpan={isGuest ? 6 : 7}>
                            <div className="bank-account-group-title">
                              <span>{title}</span>
                              <small>{items.length} rekening</small>
                            </div>
                          </th>
                        </tr>

                        {items.map((summary) => (
                          <AccountTableRow
                            key={summary.account.id}
                            summary={summary}
                            accountType={accountType}
                            onOpenHistory={() =>
                              openHistory(summary.account.id)
                            }
                            isGuest={isGuest}
                          />
                        ))}
                      </>
                    )
                  }

                  if (!filteredSummaries.length) {
                    return (
                      <div className="bank-account-search-empty">
                        Tidak ada rekening yang cocok dengan pencarian.
                      </div>
                    )
                  }

                  return (
                    <div className="bank-account-table-wrap">
                      <table className="bank-account-table">
                        <colgroup>
                          <col className="bank-account-col--name" />
                          <col className="bank-account-col--number" />
                          <col className="bank-account-col--number" />
                          <col className="bank-account-col--number" />
                          <col className="bank-account-col--number" />
                          <col className="bank-account-col--number" />
                          {!isGuest ? <col className="bank-account-col--action" /> : null}
                        </colgroup>

                        <thead>
                          <tr>
                            <th scope="col">Rekening</th>
                            <th scope="col">Saldo awal</th>
                            <th scope="col">Pencairan masuk</th>
                            <th scope="col">Transfer masuk</th>
                            <th scope="col">Transfer keluar</th>
                            <th scope="col">Saldo akhir</th>
                            {!isGuest ? <th scope="col">Aksi</th> : null}
                          </tr>
                        </thead>

                        <tbody>
                          {renderGroupRows(
                            'Rekening penampung',
                            groups.holding,
                            'holding'
                          )}
                          {renderGroupRows(
                            'Rekening prioritas',
                            groups.priority,
                            'priority'
                          )}
                          {!isGuest
                            ? renderGroupRows(
                                'Rekening Lainnya',
                                groups.others,
                                'others'
                              )
                            : null}
                        </tbody>
                      </table>
                    </div>
                  )
                })()
              ) : (
                <div className="bank-empty">
                  Tidak ada rekening yang tersedia.
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {isExportModalOpen ? (
        <div
          className="bank-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeExportModal()
          }}
        >
          <section
            className="bank-export-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="bank-export-title"
          >
            <header className="bank-export-modal-header">
              <div>
                <span>Export</span>
                <h2 id="bank-export-title">Transaksi bank</h2>
              </div>

              <button
                type="button"
                className="bank-modal-close"
                onClick={closeExportModal}
                disabled={exportLoading}
                aria-label="Tutup export"
              >
                <X aria-hidden="true" />
              </button>
            </header>

            <div className="bank-export-modal-content">
              <p className="bank-export-description">
                Pilih periode yang mau dicek. Tanggal di Excel mengikuti tanggal
                transaksi yang tercatat, bukan tanggal saat data dimasukkan. Untuk
                transfer bank, tanggal mengikuti field Tanggal di form ini; untuk
                RAB - Pencairan, tanggal mengikuti tanggal program.
              </p>

              <div className="bank-export-date-grid">
                <SingleDatePicker
                  label="Dari tanggal"
                  value={exportStartDate}
                  minDate={BANK_MODULE_START_DATE}
                  maxDate={getTodayLocal()}
                  disabled={exportLoading}
                  onChange={(value) => {
                    setExportStartDate(value)

                    if (value > exportEndDate) {
                      setExportEndDate(value)
                    }
                  }}
                />

                <SingleDatePicker
                  label="Sampai tanggal"
                  value={exportEndDate}
                  minDate={BANK_MODULE_START_DATE}
                  maxDate={getTodayLocal()}
                  disabled={exportLoading}
                  onChange={(value) => {
                    setExportEndDate(value)

                    if (value < exportStartDate) {
                      setExportStartDate(value)
                    }
                  }}
                />
              </div>

              <div className="bank-export-info-grid">
                <div>
                  <strong>Sheet yang dibuat</strong>
                  <span>Semua mutasi</span>
                  <span>Transaksi masuk</span>
                  <span>Transaksi keluar</span>
                </div>

                <div>
                  <strong>Informasi</strong>
                  <span>Saldo setelah transaksi</span>
                  <span>Biaya admin</span>
                  <span>Tanggal transaksi sesuai sumber data</span>
                </div>
              </div>

              {exportError ? (
                <div className="bank-form-error" role="alert">
                  {exportError}
                </div>
              ) : null}
            </div>

            <footer className="bank-form-actions bank-export-modal-actions">
              <button
                type="button"
                className="bank-secondary-button"
                disabled={exportLoading}
                onClick={closeExportModal}
              >
                Batal
              </button>

              <button
                type="button"
                className="bank-primary-button"
                disabled={exportLoading}
                onClick={() => void handleExportBankTransactions()}
              >
                <Download aria-hidden="true" />
                {exportLoading ? 'Membuat Excel...' : 'Download Excel'}
              </button>
            </footer>
          </section>
        </div>
      ) : null}

      {isCreateModalOpen ? (
        <div
          className="bank-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeCreateModal()
          }}
        >
          <section
            className="bank-form-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="bank-transfer-title"
          >
            <header className="bank-history-modal-header">
              <div>
                <h2 id="bank-transfer-title">
                  {editingTransactionId
                    ? 'Edit Transaksi Bank'
                    : 'Tambah Transaksi Bank'}
                </h2>
                <p>
                  {editingTransactionId
                    ? 'Ubah detail transaksi bank sesuai transaksi awal.'
                    : 'Catat transfer antar rekening atau transfer ke penerima bebas.'}
                </p>
              </div>

              <button
                type="button"
                className="bank-modal-close"
                onClick={closeCreateModal}
                disabled={isSavingTransaction}
                aria-label="Tutup form"
              >
                <X aria-hidden="true" />
              </button>
            </header>

            <div className="bank-form-content">
              <div className="bank-form-grid">
                <div className="bank-date-field">
                  <span>Tanggal</span>
                  <SingleDatePicker
                  label="Tanggal"
                  value={transferForm.transactionDate}
                  minDate={BANK_MODULE_START_DATE}
                  maxDate={getTodayLocal()}
                  disabled={isSavingTransaction}
                  onChange={(value) =>
                    setTransferForm((current) => ({
                      ...current,
                      transactionDate: value
                    }))
                  }
                  />
                </div>

                <label>
                  <span>Nama pengirim</span>
                  <select
                    value={transferForm.accountId}
                    disabled={
                      isSavingTransaction || Boolean(editingTransactionId)
                    }
                    onChange={(event) => handleSenderChange(event.target.value)}
                  >
                    <option value="">Pilih pengirim</option>

                    {senderAccounts.holding.length ? (
                      <optgroup label="Rekening penampung">
                        {senderAccounts.holding.map((account) => (
                          <option key={account.id} value={account.id}>
                            {getAccountLabel(account)}
                          </option>
                        ))}
                      </optgroup>
                    ) : null}

                    {senderAccounts.priority.length ? (
                      <optgroup label="Rekening prioritas">
                        {senderAccounts.priority.map((account) => (
                          <option key={account.id} value={account.id}>
                            {getAccountLabel(account)}
                          </option>
                        ))}
                      </optgroup>
                    ) : null}

                    {senderAccounts.others.length ? (
                      <optgroup label="Rekening Lainnya">
                        {senderAccounts.others.map((account) => (
                          <option key={account.id} value={account.id}>
                            {getAccountLabel(account)}
                          </option>
                        ))}
                      </optgroup>
                    ) : null}
                  </select>
                </label>

                <label>
                  <span>Tujuan transfer</span>
                  <select
                    value={transferForm.destinationMode}
                    disabled={
                      isSavingTransaction ||
                      Boolean(editingTransactionId) ||
                      !transferForm.accountId
                    }
                    onChange={(event) =>
                      handleDestinationModeChange(
                        event.target.value as TransferDestinationMode
                      )
                    }
                  >
                    <option value="">
                      {transferForm.accountId
                        ? 'Pilih Tujuan Transfer'
                        : 'Pilih Pengirim terlebih dahulu'}
                    </option>
                    <option value="holding">Rekening penampung</option>
                    <option value="priority">Rekening prioritas</option>
                    <option value="free">Transfer biasa</option>
                  </select>
                </label>

                <label>
                  <span>Saldo pengirim</span>
                  <input
                    type="text"
                    value={
                      transferForm.accountId
                        ? formatCurrency(senderBalance)
                        : ''
                    }
                    placeholder="Saldo Pengirim"
                    disabled
                    className="bank-balance-field"
                  />
                </label>

                <label className="bank-transfer-destination-field">
                  <span>
                    {transferForm.destinationMode === 'priority'
                      ? 'Rekening prioritas'
                      : 'Rekening penampung'}
                  </span>
                  <select
                    value={transferForm.recipientAccountId}
                    disabled={
                      isSavingTransaction ||
                      Boolean(editingTransactionId) ||
                      !transferForm.accountId ||
                      !isRegisteredMode
                    }
                    onChange={(event) =>
                      handleRegisteredRecipientChange(event.target.value)
                    }
                  >
                    <option value="">
                      {!transferForm.destinationMode
                        ? 'Pilih Tujuan Transfer terlebih dahulu'
                        : transferForm.destinationMode === 'priority'
                          ? 'Pilih rekening prioritas'
                          : 'Pilih rekening penampung'}
                    </option>

                    {registeredRecipientAccounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {getAccountLabel(account)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="bank-autocomplete">
                  <span>Nama penerima</span>
                  <input
                    type="text"
                    value={transferForm.recipientName}
                    readOnly={isRegisteredMode}
                    disabled={
                      isSavingTransaction ||
                      (Boolean(editingTransactionId) && isRegisteredMode) ||
                      !transferForm.accountId ||
                      (!isRegisteredMode &&
                        transferForm.destinationMode !== 'free')
                    }
                    placeholder={
                      isRegisteredMode
                        ? 'Nama penerima otomatis'
                        : 'Ketik nama penerima'
                    }
                    onChange={(event) => {
                      if (isRegisteredMode) return
                      handleFreeRecipientChange(event.target.value)
                    }}
                    onFocus={() => {
                      if (transferForm.destinationMode === 'free') {
                        setRecipientAutocompleteOpen(true)
                      }
                    }}
                    onBlur={() =>
                      window.setTimeout(
                        () => setRecipientAutocompleteOpen(false),
                        120
                      )
                    }
                    className={isRegisteredMode ? 'bank-recipient-locked' : ''}
                  />

                  {transferForm.destinationMode === 'free' &&
                  recipientAutocompleteOpen &&
                  recipientSuggestions.length ? (
                    <div className="bank-autocomplete-menu">
                      {recipientSuggestions.map((item) => (
                        <button
                          key={`${item.value}-${item.label}`}
                          type="button"
                          className="bank-autocomplete-item"
                          onMouseDown={(event) => {
                            event.preventDefault()
                            selectRecipientSuggestion(item)
                          }}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </label>

                <label className="bank-autocomplete">
                  <span>Keperluan</span>
                  <input
                    type="text"
                    value={transferForm.paymentFor}
                    disabled={!hasDestination || isSavingTransaction}
                    placeholder="Contoh: transfer dana supplier"
                    onChange={(event) => {
                      setTransferForm((current) => ({
                        ...current,
                        paymentFor: event.target.value
                      }))
                      setPaymentQuery(event.target.value)
                      setPaymentAutocompleteOpen(true)
                    }}
                    onFocus={() => setPaymentAutocompleteOpen(true)}
                    onBlur={() =>
                      window.setTimeout(
                        () => setPaymentAutocompleteOpen(false),
                        120
                      )
                    }
                  />

                  {paymentAutocompleteOpen && paymentSuggestions.length ? (
                    <div className="bank-autocomplete-menu">
                      {paymentSuggestions.map((item) => (
                        <button
                          key={item}
                          type="button"
                          className="bank-autocomplete-item"
                          onMouseDown={(event) => {
                            event.preventDefault()
                            selectPaymentSuggestion(item)
                          }}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </label>

                <label>
                  <span>Nominal transfer</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={transferForm.transferAmount}
                    disabled={!hasDestination || isSavingTransaction}
                    placeholder="0"
                    onChange={(event) =>
                      setTransferForm((current) => ({
                        ...current,
                        transferAmount: formatIntegerInput(event.target.value)
                      }))
                    }
                  />
                </label>

                <label className="bank-admin-row-field">
                  <span>Biaya admin</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={transferForm.adminFee}
                    disabled={!hasDestination || isSavingTransaction}
                    placeholder="0"
                    onChange={(event) =>
                      setTransferForm((current) => ({
                        ...current,
                        adminFee: formatIntegerInput(event.target.value)
                      }))
                    }
                  />
                </label>

                <div className="bank-form-actions">
                  <button
                    type="button"
                    className="bank-secondary-button"
                    disabled={isSavingTransaction}
                    onClick={closeCreateModal}
                  >
                    Batal
                  </button>

                  <button
                    type="button"
                    className="bank-primary-button"
                    disabled={
                      isSavingTransaction ||
                      !transferForm.accountId ||
                      !hasDestination ||
                      !transferForm.transferAmount
                    }
                    onClick={() => void handleSaveTransaction()}
                  >
                    {isSavingTransaction
                      ? 'Menyimpan...'
                      : editingTransactionId
                        ? 'Simpan Perubahan'
                        : 'Simpan Transaksi'}
                  </button>
                </div>
              </div>
              {createError ? (
                <div className="bank-form-error" role="alert">
                  {createError}
                </div>
              ) : null}
            </div>
          </section>
        </div>
      ) : null}

      {!isGuest && historySummary && historyAccountId ? (
        <div
          className="bank-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeHistory()
          }}
        >
          <section
            className="bank-history-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="bank-history-title"
          >
            <header className="bank-history-modal-header">
              <div>
                <h2 id="bank-history-title">Riwayat rekening</h2>
                <p>
                  {historySummary.account.name}
                  {' • '}
                  {historySummary.account.bank}
                  {' • '}
                  {historySummary.account.account_number || '—'}
                  {' • '}
                  Periode 20 Juli 2026 – H+2 Hari
                </p>
              </div>

              <div className="bank-history-header-actions">
                {canSearchAccountHistory ? (
                  <button
                    type="button"
                    className={`bank-history-search-toggle${historySearchOpen ? ' is-active' : ''}`}
                    onClick={() => {
                      setHistorySearchOpen((open) => {
                        if (open) {
                          setHistorySearchQuery('')
                          setHistoryPage(1)
                        }
                        return !open
                      })
                    }}
                    aria-label={historySearchOpen ? 'Tutup pencarian transaksi' : 'Cari transaksi'}
                    title="Cari transaksi"
                    aria-expanded={historySearchOpen}
                  >
                    <Search aria-hidden="true" />
                    <span>Cari</span>
                  </button>
                ) : null}
                <button
                  type="button"
                  className="bank-modal-close"
                  onClick={closeHistory}
                  aria-label="Tutup history"
                >
                  <X aria-hidden="true" />
                </button>
              </div>
            </header>

            {canSearchAccountHistory && historySearchOpen ? (
              <div className="bank-history-search">
                <Search aria-hidden="true" />
                <input
                  type="search"
                  value={historySearchQuery}
                  onChange={(event) => {
                    setHistorySearchQuery(event.target.value)
                    setHistoryPage(1)
                    setHistoryLoading(true)
                  }}
                  placeholder="Cari keperluan, penerima, rekening"
                  aria-label="Cari transaksi berdasarkan keperluan, catatan, atau rekening tujuan"
                  autoFocus
                />
                {historySearchQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      setHistorySearchQuery('')
                      setHistoryPage(1)
                      setHistoryLoading(true)
                    }}
                    aria-label="Hapus pencarian"
                  >
                    <X aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            ) : null}

            <div className="bank-history-summary">
              <div className="bank-history-current">
                <span>Saldo saat ini</span>
                <BankHistoryAmount
                  text={formatCurrency(historySummary.balance)}
                  className="bank-history-current-balance"
                  alwaysShowTooltip
                />
              </div>

              <div className="bank-history-stats">
                {Number(historySummary.account.opening_balance) !== 0 ? (
                  <div className="bank-history-stat">
                    <span>Saldo awal</span>
                    <BankHistoryAmount
                      text={formatCurrency(
                        Number(historySummary.account.opening_balance)
                      )}
                      alwaysShowTooltip
                    />
                  </div>
                ) : null}

                {historySummary.disbursementIncome !== 0 ? (
                  <div className="bank-history-stat">
                    <span>Pencairan masuk</span>
                    <BankHistoryAmount
                      text={formatCurrency(historySummary.disbursementIncome)}
                      className="bank-income"
                      alwaysShowTooltip
                    />
                  </div>
                ) : null}

                {historySummary.transferIncome !== 0 ? (
                  <div className="bank-history-stat">
                    <span>Transfer masuk</span>
                    <BankHistoryAmount
                      text={formatCurrency(historySummary.transferIncome)}
                      className="bank-income"
                      alwaysShowTooltip
                    />
                  </div>
                ) : null}

                {historySummary.transferExpense !== 0 ? (
                  <div className="bank-history-stat">
                    <span>Transfer keluar</span>
                    <BankHistoryAmount
                      text={formatCurrency(historySummary.transferExpense)}
                      className="bank-expense"
                      alwaysShowTooltip
                    />
                  </div>
                ) : null}
              </div>
            </div>

            <div className="bank-history-content">
              {historyLoading ? (
                <div className="bank-empty">Memuat riwayat rekening...</div>
              ) : historyError ? (
                <div className="bank-error">{historyError}</div>
              ) : historyTransactions.length === 0 ? (
                <div className="bank-empty">
                  {historySearchQuery.trim()
                    ? 'Tidak ada transaksi yang cocok dengan pencarian.'
                    : 'Tidak ada transaksi pada periode ini.'}
                </div>
              ) : (
                historyTransactions.map((item) => {
                  if (item.kind === 'income') {
                    const transaction = item.transaction
                    const title = transaction.kitchen_name
                      ? `Pencairan ${transaction.kitchen_name}`
                      : 'Transfer Lainnya'
                    const isGas =
                      transaction.flow_type === 'gas' ||
                      transaction.flow_type === 'neutral'
                    const badge = isGas ? 'OPS - Arutala' : 'RAB - Pencairan'
                    const badgeClass = isGas
                      ? 'bank-history-badge bank-history-badge--gas'
                      : 'bank-history-badge bank-history-badge--rab'

                    return (
                      <article
                        className="bank-history-row incoming"
                        key={`income-${transaction.id}`}
                      >
                        <div className="bank-history-main">
                          <div className="bank-history-top">
                            <BankHistoryHoverText text={title} />
                            <span className={badgeClass}>
                              {badge}
                            </span>
                          </div>

                          <div className="bank-history-meta">
                            {formatDateTime(transaction.created_at)}
                            {' • '}
                            Tanggal transaksi{' '}
                            {formatDate(transaction.transaction_date)}
                          </div>

                          {transaction.note?.trim() ? (
                            <div className="bank-history-purpose">
                              Catatan:{' '}
                              <strong>{transaction.note.trim()}</strong>
                            </div>
                          ) : null}
                        </div>

                        <div className="bank-history-values">
                          <BankHistoryAmount
                            text={`+${formatCurrency(transaction.amount)}`}
                            className="bank-income"
                          />

                          <p className="bank-history-balance">
                            Saldo akhir: {formatCurrency(item.runningBalance)}
                          </p>
                        </div>
                      </article>
                    )
                  }

                  const transaction = item.transaction
                  const incoming = item.direction === 'in'
                  const transferAmount =
                    Number(transaction.transfer_amount) || 0
                  const adminFee = Number(transaction.admin_fee) || 0
                  const total = transferAmount + adminFee

                  return (
                    <article
                      className={`bank-history-row ${
                        incoming ? 'incoming' : 'outgoing'
                      }`}
                      key={`bank-${item.direction}-${transaction.id}`}
                    >
                      <div className="bank-history-main">
                        <div className="bank-history-top">
                          <BankHistoryHoverText
                            text={getPartnerName(transaction, incoming)}
                          />
                          <span
                            className={`bank-history-badge ${
                              incoming ? 'incoming' : 'outgoing'
                            }`}
                          >
                            {incoming ? 'Transfer masuk' : 'Transfer keluar'}
                          </span>
                        </div>

                        <div className="bank-history-meta">
                          {formatDateTime(transaction.created_at)}
                        </div>

                        {transaction.payment_for?.trim() ? (
                          <div className="bank-history-purpose">
                            Keperluan:{' '}
                            <strong>{transaction.payment_for.trim()}</strong>
                          </div>
                        ) : null}
                      </div>

                      <div className="bank-history-values">
                        <BankHistoryAmount
                          text={`${incoming ? '+' : '-'}${formatCurrency(
                            incoming ? transferAmount : total
                          )}`}
                          className={incoming ? 'bank-income' : 'bank-expense'}
                        />

                        {!incoming && adminFee > 0 ? (
                          <p>Admin: {formatCurrency(adminFee)}</p>
                        ) : null}

                        <p className="bank-history-balance">
                          Saldo akhir: {formatCurrency(item.runningBalance)}
                        </p>

                        {canCreateTransaction ? (
                          <div className="bank-history-actions">
                            <button
                              type="button"
                              className="bank-history-action edit"
                              disabled={isDeletingTransaction}
                              onClick={() => openEditModal(transaction)}
                            >
                              <Pencil aria-hidden="true" />
                              Edit
                            </button>

                            <button
                              type="button"
                              className="bank-history-action delete"
                              disabled={isDeletingTransaction}
                              onClick={() =>
                                void handleDeleteTransaction(transaction)
                              }
                            >
                              <Trash2 aria-hidden="true" />
                              Hapus
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </article>
                  )
                })
              )}
            </div>

            {historyTotal > 0 ? (
              <footer className="bank-history-pagination">
                <span className="bank-history-pagination-info">
                  Menampilkan {(historyPage - 1) * HISTORY_PAGE_SIZE + 1}–
                  {Math.min(historyPage * HISTORY_PAGE_SIZE, historyTotal)} dari{' '}
                  {historyTotal} transaksi
                </span>

                <div className="bank-history-pagination-buttons">
                  <button
                    type="button"
                    className="bank-history-page"
                    disabled={historyPage === 1 || historyLoading}
                    onClick={() =>
                      setHistoryPage((current) => Math.max(1, current - 1))
                    }
                    aria-label="Halaman sebelumnya"
                  >
                    ←
                  </button>

                  {historyPages.map((pageItem, index) =>
                    pageItem === 'ellipsis' ? (
                      <button
                        key={`ellipsis-${index}`}
                        type="button"
                        className="bank-history-page"
                        disabled
                        aria-hidden="true"
                      >
                        …
                      </button>
                    ) : (
                      <button
                        key={pageItem}
                        type="button"
                        className={`bank-history-page ${
                          pageItem === historyPage ? 'active' : ''
                        }`}
                        disabled={historyLoading}
                        onClick={() => setHistoryPage(pageItem)}
                        aria-current={
                          pageItem === historyPage ? 'page' : undefined
                        }
                      >
                        {pageItem}
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    className="bank-history-page"
                    disabled={
                      historyPage === historyTotalPages || historyLoading
                    }
                    onClick={() =>
                      setHistoryPage((current) =>
                        Math.min(historyTotalPages, current + 1)
                      )
                    }
                    aria-label="Halaman berikutnya"
                  >
                    →
                  </button>
                </div>
              </footer>
            ) : null}
          </section>
        </div>
      ) : null}
    </>
  )
}
