import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Check, Info, TriangleAlert } from 'lucide-react'

import {
  ToastContext,
  type ToastContextValue,
  type ToastItem,
  type ToastOptions
} from './toast-context'

const DEFAULT_DURATION = 3200

let nextToastId = 1

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const timeoutRefs = useRef(new Map<number, ReturnType<typeof window.setTimeout>>())

  const dismiss = useCallback((id: number) => {
    const timeoutId = timeoutRefs.current.get(id)
    if (timeoutId !== undefined) {
      window.clearTimeout(timeoutId)
      timeoutRefs.current.delete(id)
    }

    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  useEffect(() => {
    const timeouts = timeoutRefs.current

    return () => {
      timeouts.forEach((timeoutId) => window.clearTimeout(timeoutId))
      timeouts.clear()
    }
  }, [])

  const showToast = useCallback(
    (options: ToastOptions) => {
      const id = nextToastId++
      const toast: ToastItem = {
        ...options,
        variant: options.variant ?? 'info',
        duration: options.duration ?? DEFAULT_DURATION,
        id
      }

      setToasts((current) => [...current, toast])

      if ((toast.duration ?? 0) > 0) {
        const timeoutId = window.setTimeout(() => {
          timeoutRefs.current.delete(id)
          dismiss(id)
        }, toast.duration)
        timeoutRefs.current.set(id, timeoutId)
      }

      return id
    },
    [dismiss]
  )

  const success = useCallback(
    (title: string, message?: string) =>
      showToast({ title, message, variant: 'success' }),
    [showToast]
  )

  const error = useCallback(
    (title: string, message?: string) =>
      showToast({ title, message, variant: 'error' }),
    [showToast]
  )

  const info = useCallback(
    (title: string, message?: string) =>
      showToast({ title, message, variant: 'info' }),
    [showToast]
  )

  const warning = useCallback(
    (title: string, message?: string) =>
      showToast({ title, message, variant: 'warning' }),
    [showToast]
  )

  const value = useMemo<ToastContextValue>(
    () => ({
      showToast,
      success,
      error,
      info,
      warning,
      dismiss
    }),
    [showToast, success, error, info, warning, dismiss]
  )

  return (
    <ToastContext.Provider value={value}>
      {children}

      <div className="app-toast-region" aria-live="polite" aria-atomic="true">
        {toasts.map((toast) => (
          <article
            key={toast.id}
            className={`app-toast app-toast-${toast.variant}`}
            role={toast.variant === 'error' ? 'alert' : 'status'}
          >
            <div className="app-toast-indicator" aria-hidden="true">
              {toast.variant === 'success' ? (
                <Check size={16} strokeWidth={1.5} />
              ) : toast.variant === 'error' || toast.variant === 'warning' ? (
                <TriangleAlert size={16} strokeWidth={1.5} />
              ) : (
                <Info size={16} strokeWidth={1.5} />
              )}
            </div>

            <div className="app-toast-content">
              <strong>{toast.title}</strong>
              {toast.message ? <p>{toast.message}</p> : null}
            </div>

            <button
              type="button"
              className="app-toast-close"
              onClick={() => dismiss(toast.id)}
              aria-label="Tutup notifikasi"
            >
              ×
            </button>
          </article>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
