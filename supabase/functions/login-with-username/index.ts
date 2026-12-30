import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from "npm:@supabase/supabase-js@2"

const allowedOrigins = new Set([
  "https://rversse.github.io",
  "http://localhost:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
])

function getCorsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get("origin")
  return {
    "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin) ? origin : "https://rversse.github.io",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  }
}

Deno.serve(async (request) => {
  const corsHeaders = getCorsHeaders(request)
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders })
  if (request.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers: corsHeaders })

  try {
    const { username, password: rawPassword, pin: legacyPin } = await request.json()
    const cleanUsername = String(username ?? "").trim().toLowerCase()
    const password = String(rawPassword ?? legacyPin ?? "")
    const validPassword = /^\d{8}$/.test(password) ||
      /^(?=.*[A-Za-z])(?=.*\d)[\x21-\x7E]{8,16}$/.test(password)

    if (!cleanUsername || !validPassword) {
      return Response.json({ error: "Username atau password salah" }, { status: 401, headers: corsHeaders })
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!
    const adminClient = createClient(supabaseUrl, serviceRoleKey)
    const authClient = createClient(supabaseUrl, anonKey)

    const { data: profile, error: profileError } = await adminClient
      .from("profiles").select("id, username")
      .eq("username", cleanUsername).maybeSingle()

    if (profileError || !profile) {
      return Response.json({ error: "Username atau password salah" }, { status: 401, headers: corsHeaders })
    }

    const { data: authUser, error: userError } = await adminClient.auth.admin.getUserById(profile.id)
    if (userError || !authUser.user?.email) {
      return Response.json({ error: "Username atau password salah" }, { status: 401, headers: corsHeaders })
    }

    const { data, error: loginError } = await authClient.auth.signInWithPassword({
      email: authUser.user.email,
      password,
    })

    if (loginError || !data.session) {
      return Response.json({ error: "Username atau password salah" }, { status: 401, headers: corsHeaders })
    }

    return Response.json({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    }, { headers: corsHeaders })
  } catch {
    return Response.json({ error: "Username atau password salah" }, { status: 401, headers: corsHeaders })
  }
})
