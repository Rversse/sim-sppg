import type { Session } from '@supabase/supabase-js'

import { supabase } from '@/lib/supabase'

type LoginUsername = string

type LoginResponse = {
  access_token: string
  refresh_token: string
}

export async function getFunctionErrorMessage(error: unknown, fallback: string): Promise<string> {
  if (error && typeof error === 'object') {
    const candidate = error as { context?: unknown; message?: string }
    if (candidate.context instanceof Response) {
      try {
        const body = await candidate.context.clone().json() as { error?: unknown; message?: unknown }
        if (typeof body.error === 'string' && body.error.trim()) return body.error
        if (typeof body.message === 'string' && body.message.trim()) return body.message
      } catch {
        // Fall through to a safe, user-facing message.
      }
    }
    if (typeof candidate.message === 'string' && candidate.message && !candidate.message.includes('non-2xx status code')) {
      return candidate.message
    }
  }
  return fallback
}

export async function loginWithUsername(
  username: LoginUsername,
  password: string
): Promise<Session> {
  const { data, error } = await supabase.functions.invoke<LoginResponse>(
    'login-with-username',
    { body: { username, password } }
  )

  if (error) {
    throw new Error(await getFunctionErrorMessage(error, 'Layanan login sedang bermasalah. Coba lagi.'))
  }
  if (!data?.access_token || !data.refresh_token) {
    throw new Error('Username atau password salah')
  }

  const { data: sessionData, error: sessionError } =
    await supabase.auth.setSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token
    })

  if (sessionError || !sessionData.session) {
    throw new Error('Gagal membuat sesi login')
  }

  return sessionData.session
}
