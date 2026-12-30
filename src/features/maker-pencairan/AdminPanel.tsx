import './styles/features/admin.css'
import { useCallback, useEffect, useState } from 'react'
import SkeletonRows from './SkeletonRows'
import { supabase } from './lib/supabase'

type Kitchen = { id: string; name: string; is_active: boolean; sim_sppg_accountant_name?: string | null }
type Accountant = {
  user_id: string
  display_name: string
  accountant_name: string | null
  accountant_name_source: 'sim_sppg' | 'manual'
  sim_sppg_accountant_name: string | null
  resolved_accountant_name: string | null
  is_active: boolean
  email: string | null
  auth_linked: boolean
  must_change_credential: boolean
  credential_updated_at: string | null
  kitchen: Kitchen | null
  login_lock: { failed_attempts: number; locked_at: string | null; last_failed_at: string | null } | null
}
type AdminList = {
  accountants: Accountant[]
  available_kitchens: Kitchen[]
}
type CredentialNotice =
  | { title: string; kind: 'single'; kitchen: string; password: string }
  | { title: string; kind: 'bulk'; accounts: Array<{ kitchen: string; password: string }> }
const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d)[\x21-\x7E]{8,16}$/

async function adminRequest<T>(token: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('maker-admin-accounts', {
    body,
    headers: { Authorization: `Bearer ${token}` }
  })
  if (error || data?.error) throw new Error(data?.error ?? error?.message ?? 'Permintaan gagal.')
  return data as T
}

type DailyKitchenStatus = { id: string; name: string; submitted: boolean }
type DailyStatusResponse = {
  transaction_date: string
  kitchens: Array<{ id: string; name: string }>
  submitted_kitchen_ids: string[]
  monitoring: Array<{
    kitchen_id: string
    kpm_submitted: boolean
    ops_disbursement_count: number
    ops_disbursement_amount: number
    ops_real_submitted: boolean
    ops_real_amount: number
  }>
}

async function historyAdminRequest<T>(token: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('maker-history', {
    body,
    headers: { Authorization: `Bearer ${token}` }
  })
  if (error || data?.error) throw new Error(data?.error ?? error?.message ?? 'Status input gagal dimuat.')
  return data as T
}

function localDateIso() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function formatDailyDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
    .format(new Date(value + 'T12:00:00'))
}

function generatePassword(includeSymbols: boolean) {
  const letters = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ'
  const numbers = '23456789'
  const symbols = '!@#$%^&*()-_=+[]{}?'
  const pool = letters + numbers + (includeSymbols ? symbols : '')
  const randomIndex = (max: number) => {
    const buffer = new Uint32Array(1)
    crypto.getRandomValues(buffer)
    return buffer[0] % max
  }
  const chars = [letters[randomIndex(letters.length)], numbers[randomIndex(numbers.length)]]
  while (chars.length < 16) chars.push(pool[randomIndex(pool.length)])
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  return chars.join('')
}

function EyeIcon({ visible }: { visible: boolean }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />{visible && <path d="m4 4 16 16" />}</svg>
}

export default function AdminPanel({ token, onPreviewAccount }: { token: string; onPreviewAccount?: (account: { user_id: string; display_name: string; kitchen: Kitchen }) => void }) {
  const [activeTab, setActiveTab] = useState<'status' | 'accounts'>('status')
  const [data, setData] = useState<AdminList>({ accountants: [], available_kitchens: [] })
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [kitchenId, setKitchenId] = useState('')
  const [accountKitchenSelection, setAccountKitchenSelection] = useState('all')
  const [initialPassword, setInitialPassword] = useState('')
  const [initialAccountantName, setInitialAccountantName] = useState('')
  const [initialAccountantNameSource, setInitialAccountantNameSource] = useState<'sim_sppg' | 'manual'>('sim_sppg')
  const [accountantNameEdits, setAccountantNameEdits] = useState<Record<string, string>>({})
  const [accountantNameSourceEdits, setAccountantNameSourceEdits] = useState<Record<string, 'sim_sppg' | 'manual'>>({})
  const [showInitialPassword, setShowInitialPassword] = useState(false)
  const [includeSymbols, setIncludeSymbols] = useState(false)
  const [notice, setNotice] = useState<CredentialNotice | null>(null)
  const [toast, setToast] = useState('')
  const [dailyStatus, setDailyStatus] = useState<DailyKitchenStatus[]>([])
  const [dailyStatusDate, setDailyStatusDate] = useState(localDateIso())
  const [dailyStatusLoading, setDailyStatusLoading] = useState(true)
  const [dailyStatusError, setDailyStatusError] = useState('')
  const [monitoringStatus, setMonitoringStatus] = useState<DailyStatusResponse['monitoring']>([])

  const load = useCallback(async () => {
    await Promise.resolve()
    setRefreshing(true)
    setError('')
    try {
      const result = await adminRequest<AdminList & { ok: boolean }>(token, { action: 'list' })
      setData({ accountants: result.accountants ?? [], available_kitchens: result.available_kitchens ?? [] })
      setLastRefreshedAt(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }))
      setAccountantNameEdits(Object.fromEntries((result.accountants ?? []).map(account => [account.user_id, account.accountant_name ?? ''])))
      setAccountantNameSourceEdits(Object.fromEntries((result.accountants ?? []).map(account => [account.user_id, account.accountant_name_source ?? 'sim_sppg'])))
      setAccountKitchenSelection(current => {
        const accountKitchenIds = (result.accountants ?? []).map(account => account.kitchen?.id ?? 'unassigned')
        return current === 'all' || (current && accountKitchenIds.includes(current)) ? current : 'all'
      })
      setKitchenId((current) => current && result.available_kitchens.some((k) => k.id === current)
        ? current
        : result.available_kitchens[0]?.id ?? '')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar akun.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [token])

  useEffect(() => {
    const timer = window.setTimeout(() => { void load() }, 0)
    return () => window.clearTimeout(timer)
  }, [load])

  const loadDailyStatus = useCallback(async () => {
    setDailyStatusLoading(true)
    setDailyStatusError('')
    const transactionDate = dailyStatusDate
    try {
      const result = await historyAdminRequest<DailyStatusResponse>(token, {
        action: 'admin_daily_status',
        transaction_date: transactionDate
      })
      const submittedIds = new Set(result.submitted_kitchen_ids ?? [])
      setDailyStatus((result.kitchens ?? []).map(kitchen => ({
        ...kitchen,
        submitted: submittedIds.has(kitchen.id)
      })))
      setMonitoringStatus(result.monitoring ?? [])
    } catch (err) {
      setDailyStatusError(err instanceof Error ? err.message : 'Gagal memuat status input harian.')
    } finally {
      setDailyStatusLoading(false)
    }
  }, [token, dailyStatusDate])

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadDailyStatus() }, 0)
    return () => window.clearTimeout(timer)
  }, [loadDailyStatus])


  async function createAccount() {
    const kitchen = data.available_kitchens.find((item) => item.id === kitchenId)
    const accountantName = initialAccountantName.trim().replace(/\s+/g, ' ')
    if (!kitchen || (initialAccountantNameSource === 'sim_sppg' && !kitchen.sim_sppg_accountant_name) || (initialAccountantNameSource === 'manual' && (accountantName.length < 2 || accountantName.length > 80)) || !PASSWORD_PATTERN.test(initialPassword)) return
    setBusy('create')
    setError('')
    setMessage('')
    try {
      const result = await adminRequest<{ email: string; kitchen: Kitchen }>(token, {
        action: 'create_account',
        kitchen_id: kitchen.id,
        accountant_name_source: initialAccountantNameSource,
        accountant_name: initialAccountantNameSource === 'manual' ? accountantName : null,
        password: initialPassword
      })
      setNotice({ title: 'Akun berhasil dibuat', kind: 'single', kitchen: result.kitchen.name, password: initialPassword })
      setInitialPassword('')
      setInitialAccountantName('')
      setInitialAccountantNameSource('sim_sppg')
      setMessage(`Akun Akuntan ${kitchen.name} berhasil dibuat.`)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat akun.')
    } finally {
      setBusy('')
    }
  }

  async function updateAccountantName(account: Accountant) {
    const accountantNameSource = accountantNameSourceEdits[account.user_id] ?? account.accountant_name_source ?? 'sim_sppg'
    const accountantName = (accountantNameEdits[account.user_id] ?? '').trim().replace(/\s+/g, ' ')
    if (accountantNameSource === 'manual' && (accountantName.length < 2 || accountantName.length > 80)) {
      setError('Nama Akuntan manual harus 2–80 karakter.')
      return
    }
    setBusy(account.user_id)
    setError('')
    setMessage('')
    try {
      await adminRequest(token, {
        action: 'update_accountant_name',
        user_id: account.user_id,
        accountant_name_source: accountantNameSource,
        accountant_name: accountantNameSource === 'manual' ? accountantName : null
      })
      setMessage(`Sumber Nama Akuntan ${account.kitchen?.name ?? ''} berhasil diperbarui.`)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui Nama Akuntan.')
    } finally {
      setBusy('')
    }
  }

  async function resetPassword(account: Accountant) {
    const password = generatePassword(true)
    setBusy(account.user_id)
    setError('')
    setMessage('')
    try {
      await adminRequest(token, { action: 'reset_password', user_id: account.user_id, password })
      setNotice({ title: 'Password berhasil dibuat', kind: 'single', kitchen: account.kitchen?.name ?? account.display_name, password })
      setMessage(`Password akun ${account.display_name} berhasil direset. Sesi lama sudah dicabut.`)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mereset password.')
    } finally {
      setBusy('')
    }
  }

  async function resetAllAccountantPasswords() {
    const targets = data.accountants.filter(account => account.is_active)
    if (!targets.length) { setError("Tidak ada akun Akuntan aktif untuk direset."); return }
    if (targets.some(account => !account.kitchen)) {
      setError("Reset massal dibatalkan: ada akun Akuntan aktif yang belum memiliki penugasan dapur. Tetapkan dapur terlebih dahulu.")
      return
    }
    const confirmed = window.confirm(
      `Reset password untuk semua ${targets.length} akun Akuntan aktif? Setiap akun akan menerima password sementara yang BERBEDA dan wajib menggantinya saat login pertama.`
    )
    if (!confirmed) return

    const usedPasswords = new Set<string>()
    const credentials = targets.map(account => {
      let password = generatePassword(true)
      while (usedPasswords.has(password)) password = generatePassword(true)
      usedPasswords.add(password)
      return { user_id: account.user_id, password }
    })

    setBusy("bulk-reset"); setError(""); setMessage("")
    try {
      const result = await adminRequest<{
        total: number
        reset_count: number
        linked_count: number
        failed_count: number
        results: Array<{ user_id: string; display_name: string; status: "reset" | "failed"; error?: string; warning?: string }>
      }>(token, { action: "reset_all_accountant_passwords", credentials })

      const resultById = new Map(result.results.map(item => [item.user_id, item]))
      const deliveredCredentials = targets.flatMap(account => {
        if (resultById.get(account.user_id)?.status !== "reset") return []
        const credential = credentials.find(item => item.user_id === account.user_id)
        return credential ? [{
          kitchen: account.kitchen?.name ?? "Dapur tidak diketahui",
          password: credential.password
        }] : []
      })
      setNotice(deliveredCredentials.length ? {
        title: "Password sementara berhasil dibuat",
        kind: "bulk",
        accounts: deliveredCredentials
      } : null)
      setMessage(`Reset berhasil: ${result.reset_count}/${result.total} akun. ${result.linked_count} identitas login SIM-SPPG sudah disiapkan. Semua Akuntan wajib mengganti password saat login pertama.`)
      const failures = result.results.filter(item => item.status === "failed")
      const warnings = result.results.filter(item => item.warning)
      const resultDetails = [
        ...failures.map(item => `${item.display_name}: ${item.error ?? "Reset gagal"}`),
        ...warnings.map(item => `${item.display_name}: ${item.warning}`)
      ].join(" · ")
      await load()
      if (resultDetails) setError(current => current ? `${current} · ${resultDetails}` : resultDetails)
    } catch (err) { setError(err instanceof Error ? err.message : "Reset massal gagal.") }
    finally { setBusy("") }
  }
  async function unlockKitchenLogin(account: Accountant) {
    if (!account.kitchen) return
    setBusy(account.user_id)
    setError('')
    setMessage('')
    try {
      await adminRequest(token, { action: 'unlock_kitchen_login', kitchen_id: account.kitchen.id })
      setMessage('Blokir login dapur ' + account.kitchen.name + ' berhasil dibuka.')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuka blokir login.')
    } finally {
      setBusy('')
    }
  }

  async function setAccountStatus(account: Accountant, isActive: boolean) {
    setBusy(account.user_id)
    setError('')
    setMessage('')
    try {
      await adminRequest(token, { action: 'set_account_status', user_id: account.user_id, is_active: isActive })
      setMessage(isActive
        ? `Akun ${account.display_name} diaktifkan kembali.`
        : `Akun ${account.display_name} dinonaktifkan dan seluruh session dicabut.`)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status akun.')
    } finally {
      setBusy('')
    }
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setToast('Disalin ke clipboard.')
      window.setTimeout(() => setToast(''), 2400)
    } catch {
      setToast('Clipboard tidak tersedia. Salin teks secara manual.')
      window.setTimeout(() => setToast(''), 3000)
    }
  }

  const accountKitchenOptions = Array.from(new Map(
    data.accountants.map(account => {
      const id = account.kitchen?.id ?? 'unassigned'
      return [id, { id, name: account.kitchen?.name ?? 'Dapur belum ditetapkan' }] as const
    })
  ).values())
  const filteredAccounts = data.accountants.filter(account =>
    accountKitchenSelection === 'all' || (account.kitchen?.id ?? 'unassigned') === accountKitchenSelection
  )

  return (
    <section className="mp-admin-panel mx-auto w-full max-w-5xl space-y-5">
      {toast && <div role="status" className="mp-admin-toast fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-md rounded-xl border border-teal-700/60 bg-slate-900 px-4 py-3 text-sm text-teal-100 shadow-xl sm:bottom-5 sm:left-auto sm:right-5">{toast}</div>}
      {error && <div role="alert" className="rounded-xl border border-rose-700/60 bg-rose-950/40 p-3 text-sm text-rose-200">{error}</div>}
      {message && <div role="status" className="rounded-xl border border-emerald-700/50 bg-emerald-950/30 p-3 text-sm text-emerald-200">{message}</div>}

      <div role="tablist" aria-label="Bagian Admin Panel" className="grid grid-cols-2 gap-2 rounded-xl border border-slate-700/80 bg-slate-950/45 p-1.5">
        <button type="button" role="tab" aria-selected={activeTab === 'status'} onClick={() => setActiveTab('status')} className={`rounded-lg border px-3 py-2.5 text-sm font-semibold transition ${activeTab === 'status' ? 'border-blue-500/60 bg-blue-600 text-white' : 'border-transparent bg-transparent text-slate-400 hover:bg-slate-800 hover:text-white'}`}>
          Status Input Data
        </button>
        <button type="button" role="tab" aria-selected={activeTab === 'accounts'} onClick={() => setActiveTab('accounts')} className={`rounded-lg border px-3 py-2.5 text-sm font-semibold transition ${activeTab === 'accounts' ? 'border-blue-500/60 bg-blue-600 text-white' : 'border-transparent bg-transparent text-slate-400 hover:bg-slate-800 hover:text-white'}`}>
          Manajemen Akun
        </button>
      </div>
      {activeTab === 'status' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-700/75 bg-slate-950/45 p-3 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-white">Status Input Data</h4>
                <p className="mt-0.5 text-[10px] text-slate-400">{formatDailyDate(dailyStatusDate)} · {dailyStatus.filter(item => item.submitted).length} dari {dailyStatus.length} dapur sudah menyimpan Snapshot Maker</p>
              </div>
              <div className="flex items-center gap-2">
                <input type="date" aria-label="Tanggal monitoring" value={dailyStatusDate} onChange={event => setDailyStatusDate(event.target.value)} className="h-9 rounded-lg border border-slate-700 bg-slate-900 px-2 text-xs text-white" />
                <button type="button" onClick={() => void loadDailyStatus()} disabled={dailyStatusLoading} aria-label="Muat ulang status input" title="Muat ulang status" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-700 bg-slate-800/70 text-sm text-slate-200 disabled:opacity-40">↻</button>
              </div>
            </div>
            {dailyStatusError ? (
              <p role="alert" className="mt-3 rounded-lg border border-rose-800/50 bg-rose-950/20 px-3 py-2 text-xs text-rose-200">{dailyStatusError}</p>
            ) : dailyStatusLoading ? (
              <SkeletonRows count={3} className="mt-3" />
            ) : dailyStatus.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">Tidak ada dapur aktif.</p>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-3">
                {dailyStatus.map(kitchen => (
                  <div key={kitchen.id} className="flex min-w-0 items-center gap-2 rounded-lg border border-slate-800/80 bg-slate-900/45 px-3 py-2.5">
                    <span aria-label={kitchen.submitted ? 'Sudah simpan Snapshot Maker' : 'Belum simpan Snapshot Maker'} title={kitchen.submitted ? 'Sudah simpan Snapshot Maker' : 'Belum simpan Snapshot Maker'} className={`h-2.5 w-2.5 shrink-0 rounded-full ${kitchen.submitted ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                    <span className="truncate text-xs font-medium text-slate-200">{kitchen.name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-700/75 bg-slate-950/45 p-3 sm:p-4">
            <div className="mb-3">
              <h4 className="text-sm font-semibold text-white">Status KPM</h4>
              <p className="mt-0.5 text-[10px] text-slate-400">Pengisian KPM berdiri sendiri dan tidak bergantung pada OPS – Pencairan.</p>
            </div>
            {dailyStatusLoading ? <SkeletonRows count={3} /> : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {dailyStatus.map(kitchen => {
                  const item = monitoringStatus.find(status => status.kitchen_id === kitchen.id)
                  const weekend = [0, 6].includes(new Date(dailyStatusDate + 'T00:00:00Z').getUTCDay())
                  const filled = Boolean(item?.kpm_submitted)
                  return <div key={kitchen.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/45 px-3 py-2.5">
                    <span className="truncate text-xs font-medium text-slate-200">{kitchen.name}</span>
                    <span className={`shrink-0 rounded-md px-2 py-1 text-[10px] font-semibold ${weekend ? 'bg-slate-800 text-slate-400' : filled ? 'bg-emerald-950/70 text-emerald-300' : 'bg-rose-950/60 text-rose-300'}`}>{weekend ? 'Akhir pekan' : filled ? 'Sudah diisi' : 'Belum diisi'}</span>
                  </div>
                })}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-700/75 bg-slate-950/45 p-3 sm:p-4">
            <div className="mb-3">
              <h4 className="text-sm font-semibold text-white">OPS – Pencairan vs OPS – Pencairan Real</h4>
              <p className="mt-0.5 text-[10px] text-slate-400">Hanya transaksi SIM-SPPG bertipe OPS dengan rekening mapping OPS HARIAN (Akuntan, Aslap, PIC Yayasan) yang menjadi pemicu Ops Real.</p>
            </div>
            {dailyStatusLoading ? <SkeletonRows count={3} /> : (
              <div className="space-y-2">
                {dailyStatus.map(kitchen => {
                  const item = monitoringStatus.find(status => status.kitchen_id === kitchen.id)
                  const hasDisbursement = (item?.ops_disbursement_count ?? 0) > 0
                  const hasReal = Boolean(item?.ops_real_submitted)
                  const statusLabel = hasDisbursement ? (hasReal ? 'Real tersedia' : 'Perlu diperiksa') : (hasReal ? 'Real tanpa pemicu' : 'Tidak ada pemicu')
                  const statusClass = hasDisbursement ? (hasReal ? 'bg-emerald-950/70 text-emerald-300' : 'bg-amber-950/60 text-amber-200') : (hasReal ? 'bg-amber-950/60 text-amber-200' : 'bg-slate-800 text-slate-400')
                  return <div key={kitchen.id} className="rounded-lg border border-slate-800 bg-slate-900/45 px-3 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-200">{kitchen.name}</span>
                      <span className={`rounded-md px-2 py-1 text-[10px] font-semibold ${statusClass}`}>{statusLabel}</span>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-[10px] text-slate-400 sm:grid-cols-4">
                      <div><span className="block">OPS – Pencairan</span><strong className="mt-0.5 block text-xs text-slate-200">{item?.ops_disbursement_count ?? 0} transaksi</strong><strong className="block text-xs text-slate-200">Rp {new Intl.NumberFormat('id-ID').format(item?.ops_disbursement_amount ?? 0)}</strong></div>
                      <div><span className="block">OPS – Pencairan Real</span><strong className="mt-0.5 block text-xs text-slate-200">{hasReal ? 'Sudah diisi' : 'Belum diisi'}</strong><strong className="block text-xs text-slate-200">{hasReal ? 'Rp ' + new Intl.NumberFormat('id-ID').format(item?.ops_real_amount ?? 0) : '—'}</strong></div>
                    </div>
                    {hasDisbursement && !hasReal && <p className="mt-2 text-[10px] text-amber-200/90">Pengingat Admin: periksa apakah realisasi memang belum diisi atau memang tidak ada real.</p>}
                  </div>
                })}
              </div>
            )}
          </div>
        </div>
      )}
      {activeTab === 'accounts' && (
        <>
                <div className="mp-admin-card mp-admin-management-card rounded-2xl border border-slate-700/70 bg-slate-900/55 p-4 sm:p-5">
                  <div className="mb-4 flex items-center justify-between gap-3"><div><h3 className="font-semibold text-white">Manajemen Akuntan</h3><p className="mt-1 text-xs text-slate-400">Buat akun baru dan kelola kredensial dapur.</p>{lastRefreshedAt && <p className="mt-1 text-[10px] text-slate-500">Data diperbarui pukul {lastRefreshedAt}</p>}</div><button type="button" onClick={() => void load()} disabled={refreshing || Boolean(busy)} aria-label="Muat ulang daftar akun" title={refreshing ? "Memperbarui daftar akun" : "Muat ulang daftar akun"} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-600 bg-slate-800/70 text-slate-200 disabled:opacity-50">{refreshing ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" /> : "↻"}</button></div>
          
                  <h3 className="font-semibold text-white">Buat Akun</h3>
                  {loading ? <SkeletonRows count={2} className="mt-3" /> : data.available_kitchens.length === 0 ? (
                    <p className="mt-3 rounded-lg border border-slate-700 bg-slate-950/60 p-3 text-sm text-slate-400">Semua dapur aktif sudah memiliki akun Akuntan.</p>
                  ) : (
                    <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-[minmax(150px,0.7fr)_minmax(180px,0.9fr)_minmax(180px,0.9fr)_minmax(230px,1.2fr)_auto_auto] xl:items-end">
                      <label className="block text-xs font-medium text-slate-300">Dapur
                        <select value={kitchenId} onChange={(e) => setKitchenId(e.target.value)} className="mt-1.5 h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white">
                          {data.available_kitchens.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                        </select>
                      </label>
                      <label className="block text-xs font-medium text-slate-300">Sumber Nama Akuntan
                        <select value={initialAccountantNameSource} onChange={(e) => setInitialAccountantNameSource(e.target.value as 'sim_sppg' | 'manual')} className="mt-1.5 h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white">
                          <option value="sim_sppg">Data Rekening SIM-SPPG</option>
                          <option value="manual">Manual</option>
                        </select>
                      </label>
                      {initialAccountantNameSource === 'manual' ? (
                        <label className="block text-xs font-medium text-slate-300">Nama Akuntan
                          <input type="text" maxLength={80} value={initialAccountantName} onChange={(e) => setInitialAccountantName(e.target.value.slice(0, 80))} placeholder="Nama lengkap Akuntan" className="mt-1.5 h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white placeholder:text-slate-500" />
                        </label>
                      ) : (
                        <label className="block min-w-0 text-xs font-medium text-slate-300">Nama dari SIM-SPPG
                          <div className="mt-1.5 flex h-11 min-w-0 items-center rounded-lg border border-slate-700 bg-slate-950 px-3">
                            <span className="truncate text-sm font-semibold text-slate-200">{data.available_kitchens.find(k => k.id === kitchenId)?.sim_sppg_accountant_name ?? 'Belum tersedia · dapat diisi Manual'}</span>
                          </div>
                        </label>
                      )}
                      <label className="block text-xs font-medium text-slate-300">Password
                        <div className="mt-1.5 flex gap-2"><div className="relative min-w-0 flex-1"><input type={showInitialPassword ? 'text' : 'password'} autoComplete="new-password" maxLength={16} value={initialPassword} onChange={(e) => setInitialPassword(e.target.value.replace(/\s/g, '').slice(0, 16))} placeholder="Password (16 karakter)" className="h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 pr-12 text-sm text-white placeholder:text-slate-500 outline-none" /><button type="button" onClick={() => setShowInitialPassword((value) => !value)} aria-label={showInitialPassword ? 'Sembunyikan password' : 'Tampilkan password'} className="absolute inset-y-1 right-1 grid w-10 place-items-center rounded-md border-0 text-slate-300 shadow-none"><EyeIcon visible={showInitialPassword} /></button></div><button type="button" onClick={() => setInitialPassword(generatePassword(includeSymbols))} className="h-11 shrink-0 rounded-lg border border-emerald-700/70 px-3 text-xs font-semibold text-emerald-200">Acak</button></div>
                      </label>
                      <button type="button" aria-pressed={includeSymbols} onClick={() => setIncludeSymbols((value) => !value)} className={`h-11 rounded-lg border border-slate-600 px-3 text-xs font-semibold text-slate-300 transition ${includeSymbols ? 'bg-emerald-500/15' : 'bg-slate-800/70'}`}><span className="mr-1.5">{includeSymbols ? '✓' : '＋'}</span>Tambah Simbol</button>
                      <button type="button" data-button-kind="primary" disabled={!kitchenId || (initialAccountantNameSource === 'sim_sppg' && !data.available_kitchens.find(k => k.id === kitchenId)?.sim_sppg_accountant_name) || (initialAccountantNameSource === 'manual' && (initialAccountantName.trim().length < 2 || initialAccountantName.trim().length > 80)) || !PASSWORD_PATTERN.test(initialPassword) || Boolean(busy)} onClick={() => void createAccount()} className="h-11 min-w-24 rounded-lg px-5 text-sm font-semibold disabled:opacity-40">{busy === 'create' ? 'Membuat...' : 'Submit'}</button>
                    </div>
                  )}
                  
                </div>
          
                <div className="mp-admin-card mp-admin-list-card rounded-2xl border border-slate-700/80 bg-slate-900/70 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-white">Daftar Akun</h3>
                      <p className="mt-1 text-xs text-slate-400">{data.accountants.length} akun terdaftar</p>
                    </div>
                  </div>
                        {notice && (
                    <div className="mp-admin-credential-notice mt-4 rounded-2xl border border-teal-700/55 bg-teal-950/20 p-3 sm:p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-semibold text-emerald-100">{notice.title}</h3>
                        <div className="flex items-center gap-2">
                          <button type="button" onClick={() => void copy(notice.kind === 'single'
                            ? `Dapur: ${notice.kitchen}\\nPass: ${notice.password}`
                            : notice.accounts.map(account => `Dapur: ${account.kitchen}\\nPass: ${account.password}`).join('\\n\\n'))} className="rounded-lg border border-emerald-700/70 px-3 py-1.5 text-xs font-semibold text-emerald-100">{notice.kind === 'single' ? 'Salin' : 'Salin Semua'}</button>
                          <button type="button" onClick={() => setNotice(null)} className="rounded-lg border border-emerald-700/60 px-3 py-1.5 text-xs text-emerald-100">Tutup</button>
                        </div>
                      </div>
                      <div className="mt-3 space-y-2">
                        {notice.kind === 'single' ? (
                          <div className="rounded-lg bg-slate-950/80 px-3 py-2.5 font-mono text-sm text-white">
                            <p>Dapur: {notice.kitchen}</p>
                            <p>Pass: {notice.password}</p>
                          </div>
                        ) : notice.accounts.map(account => (
                          <div key={account.kitchen} className="rounded-lg bg-slate-950/80 px-3 py-2.5 font-mono text-sm text-white">
                            <p>Dapur: {account.kitchen}</p>
                            <p>Pass: {account.password}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                    {loading ? <p className="mt-4 text-sm text-slate-400">Memuat akun...</p> : data.accountants.length === 0 ? (
                    <p className="mt-4 rounded-lg border border-slate-700 bg-slate-950/60 p-3 text-sm text-slate-400">Belum ada akun Akuntan. Buat akun dari dapur aktif di atas.</p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      <div className="mb-4 rounded-xl border border-amber-700/50 bg-amber-950/15 p-3 sm:p-4">
                        <div className="mb-3"><h4 className="text-sm font-semibold text-amber-100">Reset Semua Password Akuntan</h4></div>
                        <button type="button" disabled={Boolean(busy) || !data.accountants.some(account => account.is_active)} onClick={() => void resetAllAccountantPasswords()} className="rounded-lg border border-amber-600/70 bg-amber-900/30 px-4 py-2.5 text-xs font-semibold text-amber-100 disabled:opacity-40">{busy === "bulk-reset" ? "Memproses..." : "Reset Semua"}</button>
                      </div>
                      <label className="block max-w-sm text-xs font-medium text-slate-300">
                        <select value={accountKitchenSelection} onChange={event => setAccountKitchenSelection(event.target.value)} aria-label="Filter akun berdasarkan dapur" className="mp-global-filter-control mp-admin-account-kitchen-select mt-1.5 w-full">
                          <option value="all">Semua Dapur ({data.accountants.length})</option>
                          {accountKitchenOptions.map(kitchen => <option key={kitchen.id} value={kitchen.id}>{kitchen.name}</option>)}
                        </select>
                      </label>
                      <div className="space-y-3">
                      {filteredAccounts.map((account) => (
                        <article key={account.user_id} className="rounded-xl border border-slate-700/80 bg-slate-950/55 p-3 sm:p-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h4 className="font-semibold text-white">{account.resolved_accountant_name || 'Akuntan belum terpetakan'}</h4>
                              <p className="mt-0.5 text-[10px] text-slate-400">{account.kitchen?.name ?? 'Dapur belum ditetapkan'}</p>
                              {!account.resolved_accountant_name && account.accountant_name_source === 'sim_sppg' && <p className="mt-1 text-[10px] text-amber-300">Nama belum tersedia dari SIM-SPPG · periksa mapping rekening Gaji Akuntan.</p>}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={account.is_active ? 'rounded-full border border-emerald-700/60 bg-emerald-950/40 px-2.5 py-1 text-[10px] text-emerald-300' : 'rounded-full border border-rose-700/60 bg-rose-950/40 px-2.5 py-1 text-[10px] text-rose-300'}>{account.is_active ? 'Aktif' : 'Nonaktif'}</span>
                              <span className={account.auth_linked ? 'rounded-full border border-emerald-700/60 bg-emerald-950/40 px-2.5 py-1 text-[10px] text-emerald-300' : 'rounded-full border border-amber-700/60 bg-amber-950/30 px-2.5 py-1 text-[10px] text-amber-200'}>{account.auth_linked ? 'Login SIM-SPPG aktif' : 'Perlu migrasi login'}</span>
                              {account.must_change_credential && <span className="rounded-full border border-amber-700/60 bg-amber-950/30 px-2.5 py-1 text-[10px] text-amber-200">Ganti password</span>}
                              {account.login_lock?.locked_at && <span className="rounded-full border border-rose-700/70 bg-rose-950/40 px-2.5 py-1 text-[10px] font-semibold text-rose-200">Login diblokir · 5/5</span>}
                              {!account.login_lock?.locked_at && Boolean(account.login_lock?.failed_attempts) && <span className="rounded-full border border-amber-700/60 bg-amber-950/30 px-2.5 py-1 text-[10px] text-amber-200">Percobaan gagal · {account.login_lock?.failed_attempts}/5</span>}
                            </div>
                          </div>
                          <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(180px,0.8fr)_minmax(220px,1fr)_auto] sm:items-end">
                            <label className="block text-xs font-medium text-slate-300">Sumber Nama Akuntan
                              <select value={accountantNameSourceEdits[account.user_id] ?? account.accountant_name_source ?? 'sim_sppg'} onChange={(e) => setAccountantNameSourceEdits(current => ({ ...current, [account.user_id]: e.target.value as 'sim_sppg' | 'manual' }))} className="mt-1.5 h-10 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs text-white">
                                <option value="sim_sppg">Data Rekening SIM-SPPG</option>
                                <option value="manual">Manual</option>
                              </select>
                            </label>
                            {(accountantNameSourceEdits[account.user_id] ?? account.accountant_name_source ?? 'sim_sppg') === 'manual' ? (
                              <label className="block text-xs font-medium text-slate-300">Nama Akuntan
                                <input type="text" maxLength={80} value={accountantNameEdits[account.user_id] ?? ''} onChange={(e) => setAccountantNameEdits(current => ({ ...current, [account.user_id]: e.target.value.slice(0, 80) }))} placeholder="Masukkan nama Akuntan" className="mt-1.5 h-10 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs text-white placeholder:text-slate-500" />
                              </label>
                            ) : (
                              <label className="block min-w-0 text-xs font-medium text-slate-300">Nama dari SIM-SPPG
                                <div className="mt-1.5 flex h-10 min-w-0 items-center rounded-lg border border-slate-700 bg-slate-900 px-3">
                                  <span className="truncate text-xs font-semibold text-slate-200">{account.sim_sppg_accountant_name || 'Belum tersedia di Data Rekening'}</span>
                                </div>
                              </label>
                            )}
                            <button type="button" disabled={Boolean(busy) || ((accountantNameSourceEdits[account.user_id] ?? account.accountant_name_source ?? 'sim_sppg') === 'sim_sppg' && !account.sim_sppg_accountant_name) || ((accountantNameSourceEdits[account.user_id] ?? account.accountant_name_source ?? 'sim_sppg') === account.accountant_name_source && ((accountantNameSourceEdits[account.user_id] ?? account.accountant_name_source) === 'sim_sppg' || (accountantNameEdits[account.user_id] ?? '').trim() === (account.accountant_name ?? ''))) || ((accountantNameSourceEdits[account.user_id] ?? account.accountant_name_source ?? 'sim_sppg') === 'manual' && (accountantNameEdits[account.user_id] ?? '').trim().length < 2)} onClick={() => void updateAccountantName(account)} aria-label={busy === account.user_id ? 'Menyimpan sumber nama' : 'Simpan sumber nama'} title={busy === account.user_id ? 'Menyimpan...' : 'Simpan sumber'} className="grid h-10 w-10 shrink-0 place-items-center self-end rounded-lg border border-cyan-700/70 text-cyan-200 transition hover:bg-cyan-950/40 disabled:opacity-40">
                              {busy === account.user_id ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" /> : <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 3h12l4 4v14H3V3h2Z" /><path d="M7 3v6h10V3M7 21v-8h10v8" /></svg>}
                            </button>
                          </div>
                          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(135px,0.85fr)_minmax(150px,1fr)_40px_auto_auto_auto] sm:items-end">
                            <label className="block min-w-0 text-xs font-medium text-slate-300">Sumber Nama Akuntan
                              <select value={accountantNameSourceEdits[account.user_id] ?? account.accountant_name_source ?? 'sim_sppg'} onChange={(e) => setAccountantNameSourceEdits(current => ({ ...current, [account.user_id]: e.target.value as 'sim_sppg' | 'manual' }))} className="mt-1.5 h-10 w-full min-w-0 rounded-lg border border-slate-700 bg-slate-900 px-2 text-xs text-white">
                                <option value="sim_sppg">Data Rekening SIM-SPPG</option>
                                <option value="manual">Manual</option>
                              </select>
                            </label>
                            {(accountantNameSourceEdits[account.user_id] ?? account.accountant_name_source ?? 'sim_sppg') === 'manual' ? (
                              <label className="block min-w-0 text-xs font-medium text-slate-300">Nama Akuntan
                                <input type="text" maxLength={80} value={accountantNameEdits[account.user_id] ?? ''} onChange={(e) => setAccountantNameEdits(current => ({ ...current, [account.user_id]: e.target.value.slice(0, 80) }))} placeholder="Nama Akuntan" className="mt-1.5 h-10 w-full min-w-0 rounded-lg border border-slate-700 bg-slate-900 px-2 text-xs text-white placeholder:text-slate-500" />
                              </label>
                            ) : (
                              <label className="block min-w-0 text-xs font-medium text-slate-300">Nama dari SIM-SPPG
                                <div className="mt-1.5 flex h-10 min-w-0 items-center rounded-lg border border-slate-700 bg-slate-900 px-2">
                                  <span className="truncate text-xs font-semibold text-slate-200">{account.sim_sppg_accountant_name || 'Belum tersedia di Data Rekening'}</span>
                                </div>
                              </label>
                            )}
                            <button type="button" disabled={Boolean(busy) || ((accountantNameSourceEdits[account.user_id] ?? account.accountant_name_source ?? 'sim_sppg') === 'sim_sppg' && !account.sim_sppg_accountant_name) || ((accountantNameSourceEdits[account.user_id] ?? account.accountant_name_source ?? 'sim_sppg') === account.accountant_name_source && ((accountantNameSourceEdits[account.user_id] ?? account.accountant_name_source) === 'sim_sppg' || (accountantNameEdits[account.user_id] ?? '').trim() === (account.accountant_name ?? ''))) || ((accountantNameSourceEdits[account.user_id] ?? account.accountant_name_source ?? 'sim_sppg') === 'manual' && (accountantNameEdits[account.user_id] ?? '').trim().length < 2)} onClick={() => void updateAccountantName(account)} aria-label="Simpan sumber nama" title="Simpan sumber" className="grid h-10 w-10 shrink-0 place-items-center self-end rounded-lg border border-cyan-700/70 text-cyan-200 transition hover:bg-cyan-950/40 disabled:opacity-40">
                              {busy === account.user_id ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" /> : <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 3h12l4 4v14H3V3h2Z" /><path d="M7 3v6h10V3M7 21v-8h10v8" /></svg>}
                            </button>
                            {onPreviewAccount && account.is_active && account.kitchen && <button type="button" disabled={Boolean(busy)} onClick={() => onPreviewAccount({ user_id: account.user_id, display_name: account.display_name, kitchen: account.kitchen! })} className="h-10 shrink-0 whitespace-nowrap rounded-lg border border-cyan-700/70 px-3 text-xs font-semibold text-cyan-200 disabled:opacity-40">Preview Akuntan</button>}
                            <button type="button" disabled={Boolean(busy) || !account.is_active} onClick={() => void resetPassword(account)} className="h-10 shrink-0 rounded-lg border border-amber-700/70 px-3 text-xs font-semibold text-amber-200 disabled:opacity-40">{busy === account.user_id ? 'Reset...' : 'Reset'}</button>
                            {account.login_lock?.locked_at && <button type="button" disabled={Boolean(busy)} onClick={() => void unlockKitchenLogin(account)} className="h-10 shrink-0 whitespace-nowrap rounded-lg border border-rose-700/70 px-3 text-xs font-semibold text-rose-200 disabled:opacity-40">Buka blokir</button>}
                            <button type="button" disabled={Boolean(busy)} onClick={() => void setAccountStatus(account, !account.is_active)} className="h-10 shrink-0 whitespace-nowrap rounded-lg border border-slate-600 px-3 text-xs font-semibold text-slate-200 disabled:opacity-40">{account.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button>
                          </div>
                        </article>
                      ))}
                      </div>
                    </div>
                  )}
                </div>
        </>
      )}




    </section>
  )
}
