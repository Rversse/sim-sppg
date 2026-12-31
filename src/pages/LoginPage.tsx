import { CustomSelect } from '@/components/ui/custom-select'
import { useEffect, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import appBrandIcon from '../../fav.svg'
import { Navigate, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth/use-auth'
import { useToast } from '@/features/ui/toast-context'
import { getFunctionErrorMessage, loginWithUsername } from '@/features/auth/auth-service'
import { supabase } from '@/lib/supabase'

type LoginRole = 'admin' | 'accountant' | 'koperasi' | 'operator'
type KitchenOption = { id: string; name: string }
const ROLE_USERNAME: Record<Exclude<LoginRole, 'accountant'>, string> = { admin: 'admin', koperasi: 'koperasi', operator: 'operator' }
const PASSWORD_PATTERN = /^(?:\d{8}|(?=.*[A-Za-z])(?=.*\d)[\x21-\x7E]{8,16})$/

export function LoginPage() {
  const navigate = useNavigate()
  const { user, isLoading } = useAuth()
  const { error: toastError } = useToast()
  const [role, setRole] = useState<LoginRole | ''>('')
  const [kitchens, setKitchens] = useState<KitchenOption[]>([])
  const [kitchenId, setKitchenId] = useState('')
  const [loadingKitchens, setLoadingKitchens] = useState(true)
  const [kitchenLoadError, setKitchenLoadError] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoggingIn, setIsLoggingIn] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  // Prefetch kitchens on page mount so the list is ready when Akuntan is selected.
  useEffect(() => {
    let active = true
    setLoadingKitchens(true)
    void supabase.functions.invoke('maker-auth', { body: { action: 'list_kitchens' } })
      .then(({ data, error }) => {
        if (error || data?.error) throw new Error(data?.error ?? error?.message ?? 'Daftar dapur gagal dimuat.')
        if (!active) return
        const items = (data?.kitchens ?? []) as KitchenOption[]
        setKitchens(items)
        setKitchenId((current) => current || items[0]?.id || '')
        setKitchenLoadError('')
      })
      .catch((cause) => {
        if (active) setKitchenLoadError(cause instanceof Error ? cause.message : 'Daftar dapur gagal dimuat.')
      })
      .finally(() => {
        if (active) setLoadingKitchens(false)
      })
    return () => { active = false }
  }, [])

  if (isLoading) return <main className="login-page"><section className="login-loading login-session-skeleton" aria-live="polite" aria-busy="true" aria-label="Memuat sesi"><div className="login-skeleton-card"><Skeleton className="login-skeleton-mark" /><Skeleton className="login-skeleton-title" /><Skeleton className="login-skeleton-subtitle" /><Skeleton className="login-skeleton-input" /><Skeleton className="login-skeleton-submit" /></div></section></main>
  if (user) return <Navigate to={user.role === 'accountant' ? '/maker-pencairan' : user.role === 'viewer' ? '/bank' : user.role === 'koperasi' ? '/real-import' : '/dashboard'} replace />

  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isLoggingIn) return
    if (!role) {
      setErrorMessage('Pilih User terlebih dahulu.')
      return
    }
    if (!PASSWORD_PATTERN.test(password)) {
      setErrorMessage(role === 'accountant'
        ? 'Password Akuntan harus 8–16 karakter, minimal satu huruf dan satu angka, tanpa spasi.'
        : 'Password harus 8–16 karakter, minimal satu huruf dan satu angka. PIN lama 8 digit tetap berlaku selama transisi.')
      return
    }
    if (role === 'accountant' && !kitchenId) { setErrorMessage('Pilih dapur terlebih dahulu.'); return }
    setErrorMessage('')
    setIsLoggingIn(true)
    try {
      let username: string
      if (role === 'accountant') {
        const { data, error } = await supabase.functions.invoke('maker-auth', { body: { action: 'migrate_accountant_login', kitchen_id: kitchenId, password } })
        if (error) throw new Error(await getFunctionErrorMessage(error, 'Layanan login Akuntan sedang bermasalah. Coba lagi.'))
        if (data?.error || !data?.ok || !data?.username) throw new Error(data?.error ?? 'Login Akuntan gagal.')
        username = String(data.username)
      } else username = ROLE_USERNAME[role]
      const session = await loginWithUsername(username, password)
      const { data: profile, error: profileError } = await supabase.from('profiles').select('role,username').eq('id', session.user.id).single()
      if (profileError || !profile || profile.role !== role || profile.username !== username) {
        await supabase.auth.signOut()
        throw new Error('Role akun tidak sesuai. Login dibatalkan.')
      }
      navigate(profile.role === 'accountant' ? '/maker-pencairan' : profile.role === 'koperasi' ? '/real-import' : '/dashboard', { replace: true })
    } catch (cause) {
      console.error('Login failed:', cause)
      const message = cause instanceof Error ? cause.message : 'Login gagal.'
      setErrorMessage(message)
      toastError('Login gagal', message)
      setPassword('')
    } finally { setIsLoggingIn(false) }
  }

  function changeRole(nextRole: LoginRole | '') {
    setRole(nextRole); setPassword(''); setShowPassword(false)
    setErrorMessage(nextRole === 'accountant' && !loadingKitchens && !kitchens.length
      ? (kitchenLoadError || 'Belum ada akun dapur Akuntan yang aktif.')
      : '')
    setKitchenId(nextRole === 'accountant' ? (kitchens[0]?.id ?? '') : '')
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-header">
          <div className="login-brand-mark" aria-hidden="true"><img src={appBrandIcon} alt="" /></div>
          <h1>Sistem Informasi SPPG</h1>
        </div>
        <div className="login-account-grid" role="group" aria-label="Pilih User">
          {([
            ['admin', 'Admin'],
            ['accountant', 'Akuntan'],
            ['koperasi', 'Koperasi'],
            ['operator', 'Operator'],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className="login-account-button"
              aria-pressed={role === value}
              disabled={isLoggingIn}
              onClick={() => changeRole(value)}
            >
              {label}
            </button>
          ))}
        </div>
        {role && <form className="login-pin-field" onSubmit={(event) => void login(event)}>
          <div className={'login-fields-grid' + (role === 'accountant' ? ' login-fields-grid--accountant' : ' login-fields-grid--single')}>
            {role === 'accountant' && <div className="login-field-item">
              <label htmlFor="login-kitchen">Dapur</label>
              <CustomSelect aria-label="Dapur" id="login-kitchen" value={kitchenId} disabled={loadingKitchens || isLoggingIn || !kitchens.length} onChange={(event) => { setKitchenId(event.target.value); setErrorMessage('') }} className="login-pin-input">
                {loadingKitchens && <option value="">Memuat dapur...</option>}
                {!loadingKitchens && !kitchens.length && <option value="">{kitchenLoadError ? 'Gagal memuat dapur' : 'Tidak ada dapur aktif'}</option>}
                {kitchens.map((kitchen) => <option key={kitchen.id} value={kitchen.id}>{kitchen.name}</option>)}
              </CustomSelect>
            </div>}
            <div className="login-field-item login-password-field">
              <label htmlFor="password">Password</label>
              <div className="login-password-control">
                <input id="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" maxLength={16} placeholder="8–16 karakter" value={password} disabled={isLoggingIn} onChange={(event) => { setPassword(event.target.value.replace(/\s/g, '').slice(0, 16)); setErrorMessage('') }} className="login-pin-input" />
                <button
                  type="button"
                  className="login-password-toggle"
                  onClick={() => setShowPassword((visible) => !visible)}
                  disabled={isLoggingIn}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  title={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                >
                  {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                </button>
              </div>
            </div>
          </div>
          <Button type="submit" disabled={isLoggingIn || !password.length || (role === 'accountant' && (!kitchenId || loadingKitchens))} className="login-submit-button w-full">{isLoggingIn ? 'Memproses...' : 'Masuk'}</Button>
        </form>}
        {errorMessage && <p role="alert" className="login-error">{errorMessage}</p>}
      </section>
    </main>
  )
}
