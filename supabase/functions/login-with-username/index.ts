import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from "npm:@supabase/supabase-js@2"

const allowedOrigins = new Set(["https://rversse.github.io","http://localhost:5173","http://localhost:5174","http://127.0.0.1:5173","http://127.0.0.1:5174"])
function headers(request: Request): Record<string, string> {
  const origin = request.headers.get("origin")
  return { "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin) ? origin : "https://rversse.github.io", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin", "Content-Type": "application/json", "Cache-Control": "no-store" }
}
function response(request: Request, body: unknown, status = 200) { return new Response(JSON.stringify(body), { status, headers: headers(request) }) }

Deno.serve(async (request) => {
  const cors = headers(request)
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors })
  if (request.method !== "POST") return response(request, { error: "Method not allowed" }, 405)
  try {
    const body = await request.json()
    const username = String(body?.username ?? "").trim().toLowerCase()
    const password = String(body?.password ?? body?.pin ?? "")
    const validPassword = /^\d{8}$/.test(password) || /^(?=.*[A-Za-z])(?=.*\d)[\x21-\x7E]{8,16}$/.test(password)
    if (!username || !validPassword) return response(request, { error: "Username atau password salah" }, 401)

    const url = Deno.env.get("SUPABASE_URL")!
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!
    const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })
    const auth = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } })

    const { data: profile, error: profileError } = await admin.from("profiles").select("id,username,role").eq("username", username).maybeSingle()
    if (profileError) return response(request, { error: "Layanan login sementara tidak tersedia" }, 503)

    if (!profile) {
      // Validate the existing Maker password through Maker's own rate-limited
      // login flow before creating the matching SIM-SPPG Auth identity.
      const { data: credential, error: credentialError } = await admin.from("maker_credentials")
        .select("maker_user_id").eq("login_identifier", username).eq("credential_type", "accountant_password").maybeSingle()
      if (credentialError || !credential) return response(request, { error: "Username atau password salah" }, 401)
      const { data: makerProfile, error: makerProfileError } = await admin.from("maker_profiles")
        .select("user_id,is_active,role,auth_user_id").eq("user_id", credential.maker_user_id).maybeSingle()
      if (makerProfileError || !makerProfile?.is_active || makerProfile.role !== "accountant") return response(request, { error: "Akun Akuntan tidak aktif atau tidak valid" }, 403)
      const { data: assignment, error: assignmentError } = await admin.from("maker_assignments")
        .select("kitchen_id").eq("maker_user_id", makerProfile.user_id).maybeSingle()
      if (assignmentError || !assignment) return response(request, { error: "Penugasan dapur tidak ditemukan" }, 403)

      const makerLogin = await fetch(`${url}/functions/v1/maker-auth`, {
        method: "POST", headers: { "Content-Type": "application/json", "apikey": anonKey },
        body: JSON.stringify({ action: "login", role: "accountant", kitchen_id: assignment.kitchen_id, password }),
      })
      const makerResult = await makerLogin.json().catch(() => ({}))
      if (!makerLogin.ok || !makerResult?.access_token) return response(request, { error: makerResult?.error ?? "Username atau password salah" }, makerLogin.status || 401)

      let authUserId = makerProfile.auth_user_id as string | null
      if (!authUserId) {
        const { data: users, error: usersError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 })
        if (usersError) return response(request, { error: "Identitas login tidak dapat disiapkan" }, 503)
        const existing = users.users.find((user) => user.email?.toLowerCase() === username)
        if (existing) authUserId = existing.id
        else {
          const { data: created, error: createError } = await admin.auth.admin.createUser({ email: username, password, email_confirm: true, user_metadata: { source: "maker_accountant_migration" } })
          if (createError || !created.user) return response(request, { error: "Akun login tidak dapat dibuat. Hubungi Admin." }, 503)
          authUserId = created.user.id
        }
      } else {
        const { error } = await admin.auth.admin.updateUserById(authUserId, { password })
        if (error) return response(request, { error: "Kredensial login tidak dapat diselaraskan" }, 503)
      }

      const { error: insertError } = await admin.from("profiles").upsert({ id: authUserId, username, role: "accountant" }, { onConflict: "id" })
      if (insertError) return response(request, { error: "Profil login tidak dapat disiapkan" }, 503)
      const { error: linkError } = await admin.from("maker_profiles").update({ auth_user_id: authUserId }).eq("user_id", makerProfile.user_id)
      if (linkError) return response(request, { error: "Tautan akun Maker tidak dapat disimpan" }, 503)

      await fetch(`${url}/functions/v1/maker-auth`, {
        method: "POST", headers: { "Content-Type": "application/json", "apikey": anonKey, "Authorization": `Bearer ${makerResult.access_token}` },
        body: JSON.stringify({ action: "logout" }),
      }).catch(() => undefined)

      const { data: signedIn, error: signInError } = await auth.auth.signInWithPassword({ email: username, password })
      if (signInError || !signedIn.session) return response(request, { error: "Login gagal. Silakan coba kembali." }, 401)
      return response(request, { access_token: signedIn.session.access_token, refresh_token: signedIn.session.refresh_token })
    }

    let adminMakerUserId: string | null = null
    if (profile.role === "admin") {
      const { data: adminMakerProfile, error: adminMakerProfileError } = await admin.from("maker_profiles")
        .select("user_id").eq("auth_user_id", profile.id).eq("role", "admin").eq("is_active", true).maybeSingle()
      if (adminMakerProfileError || !adminMakerProfile) {
        return response(request, { error: "Akun Admin tidak dapat diverifikasi" }, 503)
      }
      adminMakerUserId = adminMakerProfile.user_id
      const { data: adminCredential, error: adminCredentialError } = await admin.from("maker_credentials")
        .select("failed_attempts,locked_until").eq("maker_user_id", adminMakerUserId)
        .eq("credential_type", "admin_password").maybeSingle()
      if (adminCredentialError || !adminCredential) {
        return response(request, { error: "Proteksi login Admin sementara tidak tersedia" }, 503)
      }
      const lockedUntil = adminCredential.locked_until ? Date.parse(adminCredential.locked_until) : 0
      if (lockedUntil > Date.now()) {
        return response(request, {
          error: "Login Admin dikunci sementara setelah 5 kali percobaan gagal. Coba lagi setelah 15 menit.",
          code: "ADMIN_LOGIN_LOCKED",
          retry_after_seconds: Math.ceil((lockedUntil - Date.now()) / 1000),
        }, 423)
      }
    }

    const { data: authUser, error: userError } = await admin.auth.admin.getUserById(profile.id)
    if (userError || !authUser.user?.email) return response(request, { error: "Username atau password salah" }, 401)
    const { data: signedIn, error: loginError } = await auth.auth.signInWithPassword({ email: authUser.user.email, password })
    if (loginError || !signedIn.session) {
      if (adminMakerUserId && (loginError?.status === 400 || loginError?.status === 401)) {
        const { data: lockResult, error: lockError } = await admin.rpc("maker_register_admin_login_failure").maybeSingle()
        if (lockError || !lockResult) {
          return response(request, { error: "Proteksi login Admin sementara tidak tersedia" }, 503)
        }
        if (lockResult.is_locked) {
          return response(request, {
            error: "Login Admin dikunci sementara setelah 5 kali percobaan gagal. Coba lagi setelah 15 menit.",
            code: "ADMIN_LOGIN_LOCKED",
            retry_after_seconds: 15 * 60,
          }, 423)
        }
        return response(request, {
          error: "Username atau password salah",
          attempts_remaining: Math.max(0, 5 - Number(lockResult.attempts ?? 0)),
        }, 401)
      }
      return response(request, { error: "Username atau password salah" }, loginError?.status === 429 ? 429 : 401)
    }
    if (adminMakerUserId) {
      const { error: clearAdminError } = await admin.rpc("maker_clear_admin_login_failures")
      if (clearAdminError) return response(request, { error: "Proteksi login Admin sementara tidak tersedia" }, 503)
    }

    // Recover safely from a partial first-login bridge (profile created but
    // maker_profiles link not yet written).
    if (profile.role === "accountant") {
      const { data: credential, error: credentialError } = await admin.from("maker_credentials")
        .select("maker_user_id").eq("login_identifier", username).eq("credential_type", "accountant_password").maybeSingle()
      if (credentialError || !credential) return response(request, { error: "Identitas Akuntan tidak dapat diverifikasi" }, 403)
      const { data: makerProfile, error: makerError } = await admin.from("maker_profiles")
        .select("user_id,auth_user_id,role,is_active").eq("user_id", credential.maker_user_id).maybeSingle()
      if (makerError || !makerProfile?.is_active || makerProfile.role !== "accountant") return response(request, { error: "Akun Akuntan tidak aktif atau tidak valid" }, 403)
      if (makerProfile.auth_user_id && makerProfile.auth_user_id !== profile.id) return response(request, { error: "Identitas Akuntan sudah terhubung ke akun lain" }, 403)
      if (!makerProfile.auth_user_id) {
        const { error: linkError } = await admin.from("maker_profiles").update({ auth_user_id: profile.id }).eq("user_id", makerProfile.user_id).is("auth_user_id", null)
        if (linkError) return response(request, { error: "Tautan akun Maker tidak dapat disimpan" }, 503)
      }
    }
    return response(request, { access_token: signedIn.session.access_token, refresh_token: signedIn.session.refresh_token })
  } catch {
    return response(request, { error: "Username atau password salah" }, 401)
  }
})
