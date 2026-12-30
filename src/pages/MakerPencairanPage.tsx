import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import MakerWorkspace from '@/features/maker-pencairan/App'
import { useAuth } from '@/features/auth/use-auth'
import { loginWithUsername } from '@/features/auth/auth-service'
import { supabase } from '@/lib/supabase'

import '@/features/maker-pencairan/styles/theme.css'
import '@/features/maker-pencairan/styles/components.css'
import '@/features/maker-pencairan/styles/forms.css'
import '@/features/maker-pencairan/styles/responsive.css'
import '@/features/maker-pencairan/styles/features/workspace.css'
import '@/features/maker-pencairan/styles/interaction-contract.css'
import '@/features/maker-pencairan/styles/typography.css'
import '@/features/maker-pencairan/styles/enterprise-modules.css'
import '@/features/maker-pencairan/styles/features/history.css'
import '@/features/maker-pencairan/styles/features/admin.css'
import '@/features/maker-pencairan/styles/features/date-range-picker.css'
import '@/features/maker-pencairan/styles/skeleton.css'

const AdminPanel = lazy(() => import('@/features/maker-pencairan/AdminPanel'))

type MakerView = 'workspace' | 'ops-real' | 'history' | 'admin'
const LEGACY_MAKER_VIEW_PATHS: Record<string, string> = {
  workspace: '/maker-pencairan',
  'ops-real': '/maker-pencairan/ops-real',
  history: '/maker-pencairan/riwayat',
  admin: '/maker-pencairan/admin'
}
const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d)[\x21-\x7E]{8,16}$/

function MakerCredentialChange({ token, username, onComplete }: { token: string; username: string; onComplete: () => void }) {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!PASSWORD_PATTERN.test(password)) {
      setErrorMessage('Password harus 8–16 karakter, minimal huruf dan angka, tanpa spasi.')
      return
    }
    if (password !== confirmation) {
      setErrorMessage('Konfirmasi password belum sama.')
      return
    }
    setBusy(true)
    setErrorMessage('')
    try {
      const { data, error } = await supabase.functions.invoke('maker-auth', {
        body: { action: 'change_password', new_password: password, confirm_password: confirmation },
        headers: { Authorization: `Bearer ${token}` }
      })
      if (error || data?.error || data?.ok !== true) {
        throw new Error(data?.error ?? error?.message ?? 'Password belum berhasil diganti.')
      }
      // Updating the Auth password invalidates the old access/refresh session.
      // Re-authenticate immediately so Maker credential checks use a fresh JWT.
      try {
        await loginWithUsername(username, password)
      } catch {
        throw new Error('Password berhasil diubah, tetapi sesi baru belum terbentuk. Muat ulang halaman lalu login kembali dengan password baru.')
      }
      onComplete()
    } catch (cause) {
      setErrorMessage(cause instanceof Error ? cause.message : 'Password belum berhasil diganti.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mp-auth-screen flex min-h-[65vh] items-center justify-center px-4 py-8 text-white">
      <div className="mp-auth-card w-full max-w-md rounded-2xl border border-slate-700/70 bg-slate-900/85 p-6 shadow-xl sm:p-8">
        <p className="mp-auth-subtitle text-xs font-semibold uppercase tracking-[0.18em] text-teal-300">Keamanan akun</p>
        <h2 className="mp-auth-title mt-2 text-2xl font-bold">Buat password baru</h2>
        <p className="mp-auth-hint mt-2 text-sm text-slate-400">Password akun ini direset oleh Admin. Buat password baru untuk melanjutkan ke Maker-Pencairan.</p>
        <form onSubmit={(event) => void submit(event)} className="mt-6 space-y-4">
          <label className="block text-sm font-medium text-slate-300">Password baru
            <input type="password" autoComplete="new-password" minLength={8} maxLength={16} placeholder="8–16 karakter" required value={password} onChange={(event) => { setPassword(event.target.value.slice(0, 16)); setErrorMessage('') }} className="mp-auth-password-input mt-1.5 h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white" />
          </label>
          <label className="block text-sm font-medium text-slate-300">Ulangi password baru
            <input type="password" autoComplete="new-password" minLength={8} maxLength={16} placeholder="Ulangi password baru" required value={confirmation} onChange={(event) => { setConfirmation(event.target.value.slice(0, 16)); setErrorMessage('') }} className="mp-auth-password-input mt-1.5 h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white" />
          </label>
          {errorMessage && <p role="alert" className="mp-auth-error rounded-lg border border-rose-800/60 bg-rose-950/40 p-3 text-sm text-rose-200">{errorMessage}</p>}
          <button type="submit" disabled={busy || !PASSWORD_PATTERN.test(password) || confirmation !== password} className="mp-auth-submit h-11 w-full rounded-lg text-sm font-semibold disabled:opacity-40">{busy ? 'Menyimpan...' : 'Simpan Password'}</button>
        </form>
      </div>
    </section>
  )
}

export function MakerPencairanPage() {
  const { user, session } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [credentialStatus, setCredentialStatus] = useState<'checking' | 'ready' | 'change-required' | 'error'>('checking')
  const [credentialError, setCredentialError] = useState('')
  const [retryStatusCheck, setRetryStatusCheck] = useState(0)
  const normalizedPath = location.pathname.endsWith('/') ? location.pathname.slice(0, -1) : location.pathname
  const legacyRequestedView = searchParams.get('view')
  const view: MakerView = normalizedPath === '/maker-pencairan/admin'
    ? 'admin'
    : normalizedPath === '/maker-pencairan/ops-real'
      ? 'ops-real'
      : normalizedPath === '/maker-pencairan/riwayat'
        ? 'history'
        : 'workspace'
  const isAdmin = user?.role === 'admin'
  const token = session?.access_token
  const previewUserId = searchParams.get('preview_user')
  const previewKitchenId = searchParams.get('preview_kitchen')
  const previewName = searchParams.get('preview_name') ?? 'Akuntan'
  const isAccountantPreview = Boolean(isAdmin && previewUserId && previewKitchenId)

  useEffect(() => {
    if (normalizedPath !== '/maker-pencairan' || !legacyRequestedView) return
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('view')
    const hasPreview = nextParams.has('preview_user') && nextParams.has('preview_kitchen')
    const targetPath = hasPreview ? '/maker-pencairan/preview' : LEGACY_MAKER_VIEW_PATHS[legacyRequestedView] ?? '/maker-pencairan'
    const query = nextParams.toString()
    navigate({ pathname: targetPath, search: query ? `?${query}` : '' }, { replace: true })
  }, [normalizedPath, legacyRequestedView, searchParams, navigate])

  useEffect(() => {
    if (normalizedPath === '/maker-pencairan/preview' && (!previewUserId || !previewKitchenId)) {
      navigate('/maker-pencairan/admin', { replace: true })
    }
  }, [normalizedPath, previewUserId, previewKitchenId, navigate])

  useEffect(() => {
    if (!token || (user?.role !== 'admin' && user?.role !== 'accountant')) return
    let active = true
    const checkCredential = async () => {
      try {
        const { data, error } = await supabase.functions.invoke('maker-auth', {
          body: { action: 'credential_status' },
          headers: { Authorization: `Bearer ${token}` }
        })
        if (error || data?.error || !data?.user || !data?.access_token) {
          throw new Error(data?.error ?? error?.message ?? 'Profil Maker tidak dapat diverifikasi.')
        }
        if (data.user.role !== user.role) throw new Error('Role akun SIM-SPPG tidak cocok dengan profil Maker.')
        if (active) setCredentialStatus(data.must_change_credential ? 'change-required' : 'ready')
      } catch (cause) {
        if (active) {
          setCredentialError(cause instanceof Error ? cause.message : 'Status credential Maker gagal diverifikasi.')
          setCredentialStatus('error')
        }
      }
    }
    void checkCredential()
    return () => { active = false }
  }, [token, user?.role, retryStatusCheck])

  if (!token || (user?.role !== 'admin' && user?.role !== 'accountant')) {
    return <Navigate to="/unauthorized" replace />
  }

  if (credentialStatus === 'checking') {
    return <div className="app-page-loading" role="status" aria-label="Memeriksa akses modul Maker"><div className="app-page-loading-bar" /><div className="app-page-loading-bar app-page-loading-bar--short" /></div>
  }

  if (credentialStatus === 'error') {
    return (
      <div className="rounded-xl border border-rose-800/60 bg-rose-950/30 p-5 text-sm text-rose-100" role="alert">
        <p className="font-semibold">Akses Maker-Pencairan belum dapat diverifikasi.</p>
        <p className="mt-2 text-rose-200">{credentialError}</p>
        <button type="button" className="mt-4 rounded-lg border border-rose-700 px-3 py-2" onClick={() => { setCredentialStatus('checking'); setRetryStatusCheck((value) => value + 1) }}>Coba lagi</button>
      </div>
    )
  }

  if (credentialStatus === 'change-required') {
    return <MakerCredentialChange
      token={token}
      username={user.role === 'admin' ? 'admin' : session?.user.email ?? ''}
      onComplete={() => setCredentialStatus('ready')}
    />
  }

  if (view === 'admin') {
    if (!isAdmin) return <Navigate to="/maker-pencairan" replace />
    return (
      <div className="mp-native-module mp-command-page-container mp-command-admin">
        <Suspense fallback={<div className="app-page-loading" role="status" aria-label="Memuat panel admin" />}>
          <AdminPanel
            token={token}
            onPreviewAccount={(account) => navigate(
              `/maker-pencairan/preview?preview_user=${encodeURIComponent(account.user_id)}&preview_kitchen=${encodeURIComponent(account.kitchen.id)}&preview_name=${encodeURIComponent(`${account.display_name} · ${account.kitchen.name}`)}`
            )}
          />
        </Suspense>
      </div>
    )
  }

  return (
    <div className="mp-native-module mp-command-page-container mp-command-workspace">
      {isAccountantPreview && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-600/50 bg-amber-950/30 p-3 text-sm text-amber-100" role="status">
          <div>
            <strong className="block">MODE PRATINJAU AKUNTAN — BACA SAJA</strong>
            <span className="text-xs text-amber-200/80">{previewName}</span>
          </div>
          <button type="button" onClick={() => navigate('/maker-pencairan/admin')} className="rounded-lg border border-amber-600/60 px-3 py-2 text-xs font-semibold">Keluar dari Pratinjau</button>
        </div>
      )}
      <div inert={isAccountantPreview || undefined} className={isAccountantPreview ? 'mp-accountant-preview-readonly' : undefined} aria-label={isAccountantPreview ? 'Pratinjau Akuntan baca saja' : undefined}>
        <MakerWorkspace
          fixedKitchen={!isAdmin || isAccountantPreview}
          fixedKitchenId={isAccountantPreview ? previewKitchenId ?? undefined : undefined}
          readOnlyPreview={isAccountantPreview}
          token={token}
          role={isAdmin && !isAccountantPreview ? 'admin' : 'accountant'}
          page={view}
          onNavigate={(nextView) => navigate({
            workspace: '/maker-pencairan',
            'ops-real': '/maker-pencairan/ops-real',
            history: '/maker-pencairan/riwayat',
            admin: '/maker-pencairan/admin'
          }[nextView])}
        />
      </div>
      {isAccountantPreview && <p className="mt-3 text-center text-xs text-amber-300">Pratinjau tidak mengubah transaksi, riwayat, maupun data dapur.</p>}
    </div>
  )
}
