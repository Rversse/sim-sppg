import { useState } from 'react'
import appBrandIcon from '../../fav.svg'
import { Navigate, useNavigate } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth/use-auth'
import { useToast } from '@/features/ui/toast-context'
import { loginWithUsername } from '@/features/auth/auth-service'
import { supabase } from '@/lib/supabase'

const PASSWORD_PATTERN = /^(?:\d{8}|(?=.*[A-Za-z])(?=.*\d)[\x21-\x7E]{8,16})$/

export function LoginPage() {
  const navigate = useNavigate()
  const { user, isLoading } = useAuth()
  const { error: toastError } = useToast()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [isLoggingIn, setIsLoggingIn] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  if (isLoading) {
    return (
      <main className="login-page">
        <section className="login-loading login-session-skeleton" aria-live="polite" aria-busy="true" aria-label="Memuat sesi">
          <div className="login-skeleton-card">
            <Skeleton className="login-skeleton-mark" />
            <Skeleton className="login-skeleton-title" />
            <Skeleton className="login-skeleton-subtitle" />
            <Skeleton className="login-skeleton-input" />
            <Skeleton className="login-skeleton-submit" />
          </div>
        </section>
      </main>
    )
  }

  if (user) {
    return <Navigate to={user.role === 'accountant' ? '/maker-pencairan' : user.role === 'viewer' ? '/bank' : user.role === 'koperasi' ? '/real-import' : '/dashboard'} replace />
  }

  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const cleanUsername = username.trim().toLowerCase()
    if (isLoggingIn || !cleanUsername || !PASSWORD_PATTERN.test(password)) return
    setErrorMessage('')
    setIsLoggingIn(true)
    try {
      let session
      try {
        session = await loginWithUsername(cleanUsername, password)
      } catch (primaryError) {
        const { data: migration, error: migrationError } = await supabase.functions.invoke('maker-auth', {
          body: { action: 'migrate_accountant_login', username: cleanUsername, password }
        })
        if (migrationError || migration?.error || !migration?.ok) throw primaryError
        session = await loginWithUsername(cleanUsername, password)
      }
      const { data: profile, error: profileError } = await supabase
        .from('profiles').select('role').eq('id', session.user.id).single()
      if (profileError || !profile) throw new Error('Profil akun tidak dapat diverifikasi')
      if (profile.role === 'accountant') {
        const { data, error: invokeError } = await supabase.functions.invoke('maker-auth', {
          body: { action: 'sso_exchange' },
          headers: { Authorization: `Bearer ${session.access_token}` }
        })
        if (invokeError || data?.error || !data?.access_token) throw new Error(data?.error ?? invokeError?.message ?? 'Gagal membuka Maker-Pencairan')
        window.sessionStorage.setItem('maker-session-token', data.access_token)
        navigate('/maker-pencairan', { replace: true })
      } else {
        navigate(profile.role === 'koperasi' ? '/real-import' : profile.role === 'viewer' ? '/bank' : '/dashboard', { replace: true })
      }
    } catch (error) {
      console.error('Login failed:', error)
      const message = error instanceof Error && error.message !== 'Username atau password salah' ? error.message : 'Username atau password salah'
      setErrorMessage(message)
      toastError('Login gagal', message)
      setPassword('')
    } finally {
      setIsLoggingIn(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-header">
          <div className="login-brand-mark" aria-hidden="true"><img src={appBrandIcon} alt="" /></div>
          <h1>Sistem Informasi SPPG</h1>
          <p>Masuk menggunakan username dan password</p>
        </div>
        <form className="login-pin-field" onSubmit={(event) => void login(event)}>
          <label htmlFor="username">Username</label>
          <input id="username" type="text" autoComplete="username" maxLength={120} value={username} disabled={isLoggingIn} onChange={(event) => { setUsername(event.target.value); setErrorMessage('') }} className="login-pin-input" />
          <label htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete="current-password" maxLength={16} value={password} disabled={isLoggingIn} onChange={(event) => { setPassword(event.target.value.replace(/\s/g, '').slice(0, 16)); setErrorMessage('') }} className="login-pin-input" />
          <p className="login-pin-hint">Password 8–16 karakter, minimal huruf dan angka. PIN lama 8 digit tetap berlaku selama transisi.</p>
          <Button type="submit" disabled={isLoggingIn || !username.trim() || !PASSWORD_PATTERN.test(password)} className="w-full">{isLoggingIn ? 'Memproses...' : 'Masuk'}</Button>
        </form>
        {errorMessage && <p role="alert" className="login-error">{errorMessage}</p>}
      </section>
    </main>
  )
}
