import { useEffect, useRef, useState } from 'react'
import appBrandIcon from '../../fav.svg'
import { Navigate, useNavigate } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth/use-auth'
import { useToast } from '@/features/ui/toast-context'
import { loginWithUsername } from '@/features/auth/auth-service'

type LoginUsername = 'admin' | 'operator' | 'koperasi'
const PASSWORD_PATTERN = /^(?:\d{8}|(?=.*[A-Za-z])(?=.*\d)[\x21-\x7E]{8,16})$/

const accounts: Array<{ username: LoginUsername; label: string }> = [
  { username: 'admin', label: 'Admin' },
  { username: 'koperasi', label: 'Koperasi' },
  { username: 'operator', label: 'Operator' }
]

export function LoginPage() {
  const navigate = useNavigate()
  const { user, isLoading } = useAuth()
  const { error: toastError } = useToast()
  const [selectedUsername, setSelectedUsername] = useState<LoginUsername | null>(null)
  const [password, setPassword] = useState('')
  const [isLoggingIn, setIsLoggingIn] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const passwordInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (selectedUsername) passwordInputRef.current?.focus()
  }, [selectedUsername])

  if (isLoading) {
    return (
      <main className="login-page">
        <section className="login-loading login-session-skeleton" aria-live="polite" aria-busy="true" aria-label="Memuat sesi">
          <div className="login-skeleton-card">
            <Skeleton className="login-skeleton-mark" />
            <Skeleton className="login-skeleton-title" />
            <Skeleton className="login-skeleton-subtitle" />
            <div className="login-skeleton-buttons">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} />)}</div>
            <Skeleton className="login-skeleton-input" />
            <Skeleton className="login-skeleton-submit" />
          </div>
        </section>
      </main>
    )
  }

  if (user) {
    return <Navigate to={user.role === 'viewer' ? '/bank' : user.role === 'koperasi' ? '/real-import' : '/dashboard'} replace />
  }

  async function login(username: LoginUsername, value?: string) {
    if (isLoggingIn || !value || !PASSWORD_PATTERN.test(value)) return
    setErrorMessage('')
    setIsLoggingIn(true)
    try {
      await loginWithUsername(username, value)
      navigate(username === 'koperasi' ? '/real-import' : '/dashboard', { replace: true })
    } catch (error) {
      console.error('Login failed:', error)
      const message = 'Username atau password salah'
      setErrorMessage(message)
      toastError('Login gagal', message)
      setPassword('')
    } finally {
      setIsLoggingIn(false)
    }
  }

  function handleAccountChange(username: LoginUsername) {
    if (isLoggingIn) return
    setSelectedUsername(username)
    setPassword('')
    setErrorMessage('')
  }

  function handlePasswordChange(value: string) {
    if (!selectedUsername) return
    const sanitized = value.replace(/\s/g, '').slice(0, 16)
    setErrorMessage('')
    setPassword(sanitized)
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-header">
          <div className="login-brand-mark" aria-hidden="true">
            <img src={appBrandIcon} alt="" />
          </div>
          <h1>Sistem Informasi SPPG</h1>
          <p>Pilih akun untuk masuk</p>
        </div>

        <div className="login-account-grid" aria-label="Pilihan akun">
          {accounts.map((account) => (
            <Button
              key={account.username}
              type="button"
              variant={selectedUsername === account.username ? 'default' : 'outline'}
              disabled={isLoggingIn}
              onClick={() => handleAccountChange(account.username)}
              className="login-account-button"
            >
              {account.label}
            </Button>
          ))}
        </div>

        {selectedUsername && (
          <form className="login-pin-field" onSubmit={(event) => { event.preventDefault(); void login(selectedUsername, password) }}>
            <label htmlFor="password">Password</label>
            <input
              ref={passwordInputRef}
              id="password"
              type="password"
              autoComplete="current-password"
              maxLength={16}
              value={password}
              disabled={isLoggingIn}
              onChange={(event) => handlePasswordChange(event.target.value)}
              className="login-pin-input"
              aria-describedby="password-hint"
            />
            <p id="password-hint" className="login-pin-hint">
              Password 8–16 karakter, minimal huruf dan angka. PIN lama 8 digit tetap berlaku selama transisi.
            </p>
            <Button type="submit" disabled={isLoggingIn || !PASSWORD_PATTERN.test(password)} className="w-full">{isLoggingIn ? 'Memproses...' : 'Masuk'}</Button>
          </form>
        )}

        {errorMessage && <p role="alert" className="login-error">{errorMessage}</p>}
      </section>
    </main>
  )
}
