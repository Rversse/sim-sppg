import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://rversse.github.io",
  "http://localhost:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
]);
const encoder = new TextEncoder();
const cors = (request: Request): HeadersInit => {
  const origin = request.headers.get("origin");
  return {
    "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin) ? origin : "https://rversse.github.io",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Pragma": "no-cache",
  };
};
const reply = (request: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: cors(request) });
const sha256 = async (value: string) =>
  btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)))))
    .replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const b64url = (bytes: Uint8Array) => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
};
async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 310_000 }, material, 256);
  return `pbkdf2_sha256$310000$${b64url(salt)}$${b64url(new Uint8Array(bits))}`;
}
function bearer(request: Request): string {
  const value = request.headers.get("authorization") ?? "";
  return value.startsWith("Bearer ") ? value.slice(7).trim() : "";
}
async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2_sha256") return false;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 300_000 || iterations > 1_000_000) return false;
  try {
    const decode = (value: string) => {
      const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
      const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
      return Uint8Array.from(binary, (char) => char.charCodeAt(0));
    };
    const salt = decode(parts[2]);
    const expected = decode(parts[3]);
    if (salt.length < 16 || expected.length < 32 || expected.length > 64) return false;
    const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, material, expected.length * 8);
    const actual = new Uint8Array(bits);
    let diff = 0;
    for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ expected[i];
    return diff === 0;
  } catch { return false; }
}
Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors(request) });
  if (request.method !== "POST") return reply(request, { error: "Method not allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return reply(request, { error: "Service unavailable" }, 503);
  const db = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });

  try {
    const token = bearer(request);
    if (token.length < 40 || token.length > 4096) return reply(request, { error: "Unauthorized" }, 401);
    const tokenHash = await sha256(token);
    const { data: session, error: sessionError } = await db.from("maker_sessions")
      .select("id,maker_user_id").eq("token_hash", tokenHash).is("revoked_at", null)
      .gt("expires_at", new Date().toISOString()).maybeSingle();
    if (sessionError) return reply(request, { error: "Session service unavailable" }, 503);
    let makerUserId: string | null = session?.maker_user_id ?? null;
    if (!makerUserId) {
      const { data: authData, error: authError } = await db.auth.getUser(token);
      if (authError || !authData.user) return reply(request, { error: "Unauthorized" }, 401);
      const { data: centralProfile, error: centralProfileError } = await db.from("profiles")
        .select("id,role").eq("id", authData.user.id).maybeSingle();
      if (centralProfileError) return reply(request, { error: "Profile service unavailable" }, 503);
      if (!centralProfile || centralProfile.role !== "admin") return reply(request, { error: "Forbidden" }, 403);
      const { data: linked, error: linkedError } = await db.from("maker_profiles")
        .select("user_id").eq("auth_user_id", authData.user.id).maybeSingle();
      if (linkedError) return reply(request, { error: "Profile service unavailable" }, 503);
      makerUserId = linked?.user_id ?? null;
    }
    if (!makerUserId) return reply(request, { error: "Maker identity is not linked" }, 403);

    const { data: admin, error: adminError } = await db.from("maker_profiles")
      .select("user_id,role,is_active").eq("user_id", makerUserId).maybeSingle();
    if (adminError) return reply(request, { error: "Profile service unavailable" }, 503);
    if (!admin?.is_active || admin.role !== "admin") return reply(request, { error: "Forbidden" }, 403);

    const body = await request.json();
    const action = String(body?.action ?? "");

    if (action === "list") {
      const [profilesResult, assignmentsResult, credentialsResult, kitchensResult, activeKitchensResult, loginLocksResult, gajiRulesResult] = await Promise.all([
        db.from("maker_profiles").select("user_id,display_name,accountant_name,accountant_name_source,role,is_active,auth_user_id,created_at,updated_at").eq("role", "accountant").order("display_name"),
        db.from("maker_assignments").select("id,maker_user_id,kitchen_id,assigned_by,created_at"),
        db.from("maker_credentials").select("maker_user_id,login_identifier,must_change_credential,credential_updated_at"),
        db.from("kitchens").select("id,name,is_active").order("name"),
        db.from("kitchens").select("id,name,is_active").eq("is_active", true).order("name"),
        db.from("maker_kitchen_login_locks").select("kitchen_id,failed_attempts,locked_at,last_failed_at,unlocked_at,unlocked_by"),
        db.from("kitchen_operational_account_rules").select("kitchen_id,owner_name,updated_at").eq("rule_type", "gaji_akuntan").eq("is_active", true).order("updated_at", { ascending: false }),
      ]);
      if (profilesResult.error || assignmentsResult.error || credentialsResult.error || kitchensResult.error || activeKitchensResult.error || loginLocksResult.error || gajiRulesResult.error) {
        return reply(request, { error: "Unable to load account data" }, 503);
      }
      const assignedKitchenIds = new Set((assignmentsResult.data ?? []).map((row) => row.kitchen_id));
      const credentialByUser = new Map((credentialsResult.data ?? []).map((row) => [row.maker_user_id, row]));
      const kitchenById = new Map((kitchensResult.data ?? []).map((row) => [row.id, row]));
      const assignmentByUser = new Map((assignmentsResult.data ?? []).map((row) => [row.maker_user_id, row]));
      const gajiNameByKitchen = new Map<string, string>();
      for (const rule of gajiRulesResult.data ?? []) {
        const ownerName = String(rule.owner_name ?? "").trim();
        if (ownerName && !gajiNameByKitchen.has(rule.kitchen_id)) gajiNameByKitchen.set(rule.kitchen_id, ownerName);
      }
      const accountants = (profilesResult.data ?? []).map((profile) => {
        const credential = credentialByUser.get(profile.user_id);
        const assignment = assignmentByUser.get(profile.user_id);
        const kitchen = assignment ? kitchenById.get(assignment.kitchen_id) ?? null : null;
        return {
          ...profile,
          auth_linked: Boolean(profile.auth_user_id),
          email: credential?.login_identifier ?? null,
          must_change_credential: credential?.must_change_credential ?? false,
          credential_updated_at: credential?.credential_updated_at ?? null,
          kitchen: kitchen ? {
            id: kitchen.id, name: kitchen.name, is_active: kitchen.is_active,
            sim_sppg_accountant_name: gajiNameByKitchen.get(kitchen.id) ?? null,
          } : null,
          sim_sppg_accountant_name: kitchen ? gajiNameByKitchen.get(kitchen.id) ?? null : null,
          resolved_accountant_name: profile.accountant_name_source === "manual"
            ? profile.accountant_name
            : kitchen ? gajiNameByKitchen.get(kitchen.id) ?? null : null,
        };
      });
      const loginLocks = new Map((loginLocksResult.data ?? []).map((row) => [row.kitchen_id, row]));
      const accountantsWithLock = accountants.map((account) => ({
        ...account,
        login_lock: account.kitchen ? loginLocks.get(account.kitchen.id) ?? null : null,
      }));
      const availableKitchens = (activeKitchensResult.data ?? [])
        .filter((kitchen) => kitchen.name !== "Sukaraharja" && !assignedKitchenIds.has(kitchen.id))
        .map((kitchen) => ({ ...kitchen, sim_sppg_accountant_name: gajiNameByKitchen.get(kitchen.id) ?? null }));
      return reply(request, {
        ok: true,
        accountants: accountantsWithLock,
        assignments: assignmentsResult.data ?? [],
        kitchens: activeKitchensResult.data ?? [],
        available_kitchens: availableKitchens,
      });
    }

    if (action === "unlock_kitchen_login") {
      const kitchenId = String(body?.kitchen_id ?? "");
      if (!/^[0-9a-f-]{36}$/i.test(kitchenId)) return reply(request, { error: "Dapur tidak valid" }, 400);
      const { data: kitchen, error: kitchenError } = await db.from("kitchens")
        .select("id,name").eq("id", kitchenId).maybeSingle();
      if (kitchenError) return reply(request, { error: "Unable to load kitchen" }, 503);
      if (!kitchen) return reply(request, { error: "Dapur tidak ditemukan" }, 404);
      const { error: unlockError } = await db.from("maker_kitchen_login_locks").upsert({
        kitchen_id: kitchenId,
        failed_attempts: 0,
        locked_at: null,
        last_failed_at: null,
        unlocked_at: new Date().toISOString(),
        unlocked_by: admin.user_id,
        updated_at: new Date().toISOString(),
      }, { onConflict: "kitchen_id" });
      if (unlockError) return reply(request, { error: "Gagal membuka blokir login dapur" }, 503);
      return reply(request, { ok: true, kitchen: { id: kitchen.id, name: kitchen.name } });
    }

    if (action === "create_account") {
      const kitchenId = String(body?.kitchen_id ?? "");
      const password = String(body?.password ?? "");
      const accountantNameSource = String(body?.accountant_name_source ?? "sim_sppg");
      const accountantName = String(body?.accountant_name ?? "").trim().replace(/\s+/g, " ");
      if (!/^[0-9a-f-]{36}$/i.test(kitchenId)) return reply(request, { error: "Pilih dapur yang valid" }, 400);
      if (!["sim_sppg", "manual"].includes(accountantNameSource)) return reply(request, { error: "Sumber Nama Akuntan tidak valid" }, 400);
      if (accountantNameSource === "manual" && (accountantName.length < 2 || accountantName.length > 80)) return reply(request, { error: "Nama Akuntan wajib 2–80 karakter untuk mode Manual" }, 400);
      if (! /^(?=.*[A-Za-z])(?=.*\d)[\x21-\x7E]{8,16}$/.test(password)) return reply(request, { error: "Password harus 8–16 karakter tanpa spasi" }, 400);

      if (accountantNameSource === "sim_sppg") {
        const { data: sourceName, error: sourceNameError } = await db.from("kitchen_operational_account_rules")
          .select("owner_name").eq("kitchen_id", kitchenId).eq("rule_type", "gaji_akuntan")
          .eq("is_active", true).order("updated_at", { ascending: false }).limit(1).maybeSingle();
        if (sourceNameError) return reply(request, { error: "Nama Akuntan dari Data Rekening gagal diperiksa" }, 503);
        if (!sourceName?.owner_name?.trim()) return reply(request, { error: "Nama Gaji Akuntan di SIM-SPPG belum tersedia. Pilih sumber Manual dan isi Nama Akuntan." }, 409);
      }

      const { data: kitchen, error: kitchenError } = await db.from("kitchens")
        .select("id,name,is_active").eq("id", kitchenId).eq("is_active", true).maybeSingle();
      if (kitchenError) return reply(request, { error: "Unable to validate kitchen" }, 503);
      if (!kitchen) return reply(request, { error: "Dapur tidak ditemukan atau sudah nonaktif" }, 404);

      const slug = kitchen.name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
        .toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.+|\.+$/g, "");
      if (!slug) return reply(request, { error: "Nama dapur tidak dapat dijadikan identitas login" }, 400);
      const email = `akuntan.${slug}@internal.com`;
      const displayName = `Akuntan ${kitchen.name}`;

      const { data: existingAssignment, error: assignmentCheckError } = await db.from("maker_assignments")
        .select("id").eq("kitchen_id", kitchenId).maybeSingle();
      if (assignmentCheckError) return reply(request, { error: "Unable to check kitchen account" }, 503);
      if (existingAssignment) return reply(request, { error: "Dapur ini sudah memiliki akun Accountant" }, 409);
      const { data: existingCredential, error: credentialCheckError } = await db.from("maker_credentials")
        .select("maker_user_id").eq("login_identifier", email).maybeSingle();
      if (credentialCheckError) return reply(request, { error: "Unable to check login identifier" }, 503);
      if (existingCredential) return reply(request, { error: "Email login dapur ini sudah digunakan" }, 409);

      // Provision the shared SIM-SPPG identity first; roll back all created records
      // if any Maker-side step fails so the account is never left half-created.
      const { data: authCreated, error: authCreateError } = await db.auth.admin.createUser({
        email, password, email_confirm: true,
        user_metadata: { username: email, role: "accountant", created_from: "maker_admin_accounts" },
      });
      if (authCreateError || !authCreated.user) {
        return reply(request, { error: authCreateError?.message?.toLowerCase().includes("already")
          ? "Identitas login SIM-SPPG sudah digunakan"
          : "Akun login SIM-SPPG gagal dibuat" }, authCreateError?.message?.toLowerCase().includes("already") ? 409 : 503);
      }
      const authUserId = authCreated.user.id;
      const rollbackAuth = async () => {
        await db.from("profiles").delete().eq("id", authUserId);
        await db.auth.admin.deleteUser(authUserId);
      };
      const { error: simProfileError } = await db.from("profiles").insert({
        id: authUserId, username: email, role: "accountant",
      });
      if (simProfileError) {
        await rollbackAuth();
        return reply(request, { error: "Profil SIM-SPPG gagal dibuat" }, 503);
      }

      const { data: profile, error: profileError } = await db.from("maker_profiles")
        .insert({ role: "accountant", display_name: displayName, accountant_name: accountantNameSource === "manual" ? accountantName : null, accountant_name_source: accountantNameSource, is_active: true, auth_user_id: authUserId })
        .select("user_id,display_name,role,is_active,created_at").single();
      if (profileError || !profile) {
        await rollbackAuth();
        return reply(request, { error: "Unable to create account" }, 503);
      }

      const rollbackMaker = async () => {
        await db.from("maker_profiles").delete().eq("user_id", profile.user_id);
        await rollbackAuth();
      };
      const credentialHash = await hashPassword(password);
      const { error: credentialError } = await db.from("maker_credentials").insert({
        maker_user_id: profile.user_id,
        login_identifier: email,
        credential_type: "accountant_password",
        credential_hash: credentialHash,
        hash_algorithm: "pbkdf2_sha256",
        must_change_credential: true,
      });
      if (credentialError) {
        await rollbackMaker();
        return reply(request, { error: credentialError.code === "23505" ? "Email login sudah digunakan" : "Unable to save account credential" }, credentialError.code === "23505" ? 409 : 503);
      }

      const { error: assignmentError } = await db.from("maker_assignments").insert({
        maker_user_id: profile.user_id,
        kitchen_id: kitchen.id,
        assigned_by: admin.user_id,
      });
      if (assignmentError) {
        await rollbackMaker();
        return reply(request, { error: assignmentError.code === "23505" ? "Dapur sudah memiliki akun Accountant" : "Unable to save kitchen assignment" }, assignmentError.code === "23505" ? 409 : 503);
      }
      return reply(request, {
        ok: true,
        accountant: profile,
        email,
        kitchen: { id: kitchen.id, name: kitchen.name },
        must_change_credential: true,
      });
    }

    if (action === "update_accountant_name") {
      const userId = String(body?.user_id ?? "");
      const accountantNameSource = String(body?.accountant_name_source ?? "manual");
      const accountantName = String(body?.accountant_name ?? "").trim().replace(/\s+/g, " ");
      if (!/^[0-9a-f-]{36}$/i.test(userId) || !["sim_sppg", "manual"].includes(accountantNameSource)) {
        return reply(request, { error: "Sumber Nama Akuntan tidak valid" }, 400);
      }
      if (accountantNameSource === "manual" && (accountantName.length < 2 || accountantName.length > 80)) {
        return reply(request, { error: "Nama Akuntan harus 2–80 karakter untuk mode Manual" }, 400);
      }
      const { data: target, error: targetError } = await db.from("maker_profiles")
        .select("user_id,role,accountant_name").eq("user_id", userId).maybeSingle();
      if (targetError) return reply(request, { error: "Unable to load account" }, 503);
      if (!target || target.role !== "accountant") return reply(request, { error: "Accountant tidak ditemukan" }, 404);
      if (accountantNameSource === "sim_sppg") {
        const { data: assignment, error: assignmentError } = await db.from("maker_assignments")
          .select("kitchen_id").eq("maker_user_id", userId).maybeSingle();
        if (assignmentError) return reply(request, { error: "Assignment akun tidak dapat diperiksa" }, 503);
        if (!assignment?.kitchen_id) return reply(request, { error: "Akun belum memiliki dapur" }, 409);
        const { data: sourceName, error: sourceNameError } = await db.from("kitchen_operational_account_rules")
          .select("owner_name").eq("kitchen_id", assignment.kitchen_id).eq("rule_type", "gaji_akuntan")
          .eq("is_active", true).order("updated_at", { ascending: false }).limit(1).maybeSingle();
        if (sourceNameError) return reply(request, { error: "Nama Akuntan dari Data Rekening gagal diperiksa" }, 503);
        if (!sourceName?.owner_name?.trim()) return reply(request, { error: "Nama Gaji Akuntan di SIM-SPPG belum tersedia. Pilih sumber Manual dan isi Nama Akuntan." }, 409);
      }
      const { error: updateError } = await db.from("maker_profiles").update({
        accountant_name: accountantNameSource === "manual" ? accountantName : (target.accountant_name ?? null),
        accountant_name_source: accountantNameSource,
        updated_at: new Date().toISOString(),
      }).eq("user_id", userId);
      if (updateError) return reply(request, { error: "Gagal menyimpan Nama Akuntan" }, 503);
      return reply(request, { ok: true, user_id: userId, accountant_name_source: accountantNameSource, accountant_name: accountantNameSource === "manual" ? accountantName : null });
    }

    if (action === "set_account_status") {
      const userId = String(body?.user_id ?? "");
      const isActive = body?.is_active;
      if (!/^[0-9a-f-]{36}$/i.test(userId) || typeof isActive !== "boolean") return reply(request, { error: "Invalid account status request" }, 400);
      const { data: target, error: targetError } = await db.from("maker_profiles")
        .select("user_id,role,is_active").eq("user_id", userId).maybeSingle();
      if (targetError) return reply(request, { error: "Unable to load account" }, 503);
      if (!target || target.role !== "accountant") return reply(request, { error: "Accountant tidak ditemukan" }, 404);
      if (isActive) {
        const { data: assignment, error: assignmentError } = await db.from("maker_assignments")
          .select("kitchen_id").eq("maker_user_id", userId).maybeSingle();
        if (assignmentError) return reply(request, { error: "Unable to validate kitchen assignment" }, 503);
        if (!assignment) return reply(request, { error: "Akun belum memiliki assignment dapur" }, 409);
        const { data: kitchen, error: kitchenError } = await db.from("kitchens")
          .select("id").eq("id", assignment.kitchen_id).eq("is_active", true).maybeSingle();
        if (kitchenError) return reply(request, { error: "Unable to validate kitchen status" }, 503);
        if (!kitchen) return reply(request, { error: "Dapur tidak aktif; akun tidak dapat diaktifkan" }, 409);
      }
      const { error: updateError } = await db.from("maker_profiles").update({ is_active: isActive, updated_at: new Date().toISOString() }).eq("user_id", userId);
      if (updateError) return reply(request, { error: "Unable to update account status" }, 503);
      if (!isActive) {
        const { error: revokeError } = await db.from("maker_sessions").update({ revoked_at: new Date().toISOString(), revoke_reason: "account_deactivated" }).eq("maker_user_id", userId).is("revoked_at", null);
        if (revokeError) return reply(request, { error: "Account deactivated but session revocation failed; retry revocation" }, 503);
      }
      return reply(request, { ok: true, user_id: userId, is_active: isActive });
    }

    const resetAccountantCredential = async (
      target: { user_id: string; display_name: string; auth_user_id?: string | null },
      password: string
    ): Promise<{ status: "reset" | "failed"; error?: string; warning?: string }> => {
      const now = new Date().toISOString();
      const { data: credential, error: credentialReadError } = await db.from("maker_credentials")
        .select("login_identifier,credential_hash,hash_algorithm,credential_type,must_change_credential,credential_version,failed_attempts,locked_until,credential_updated_at")
        .eq("maker_user_id", target.user_id).maybeSingle();
      if (credentialReadError || !credential) {
        return { status: "failed", error: "Credential akun tidak dapat dimuat" };
      }
      const loginIdentifier = String(credential.login_identifier ?? "").trim().toLowerCase();
      if (!/^akuntan\\.[a-z0-9.]+@internal\\.com$/.test(loginIdentifier)) {
        return { status: "failed", error: "Identitas login Akuntan tidak valid" };
      }

      let authUserId = target.auth_user_id ?? null;
      let createdAuthIdentity = false;
      if (!authUserId) {
        const { data: created, error: createError } = await db.auth.admin.createUser({
          email: loginIdentifier,
          password,
          email_confirm: true,
          user_metadata: { username: loginIdentifier, role: "accountant", created_from: "maker_admin_bulk_reset" },
        });
        if (createError || !created.user) {
          return {
            status: "failed",
            error: createError?.message?.toLowerCase().includes("already")
              ? "Email login sudah dipakai identitas lain; perlu pemeriksaan Admin"
              : "Identitas login SIM-SPPG gagal dibuat",
          };
        }
        authUserId = created.user.id;
        createdAuthIdentity = true;

        const { error: profileInsertError } = await db.from("profiles").insert({
          id: authUserId,
          username: loginIdentifier,
          role: "accountant",
        });
        if (profileInsertError) {
          await db.auth.admin.deleteUser(authUserId);
          return { status: "failed", error: "Profil login SIM-SPPG gagal dibuat" };
        }

        const { data: linked, error: linkError } = await db.from("maker_profiles")
          .update({ auth_user_id: authUserId, updated_at: now })
          .eq("user_id", target.user_id).is("auth_user_id", null)
          .select("user_id").maybeSingle();
        if (linkError || !linked) {
          await db.from("profiles").delete().eq("id", authUserId);
          await db.auth.admin.deleteUser(authUserId);
          return { status: "failed", error: "Identitas SIM-SPPG gagal ditautkan ke akun Maker" };
        }
      } else {
        const { data: simProfile, error: simProfileError } = await db.from("profiles")
          .select("id,username,role").eq("id", authUserId).maybeSingle();
        if (simProfileError || !simProfile || simProfile.role !== "accountant" || simProfile.username !== loginIdentifier) {
          return { status: "failed", error: "Profil login SIM-SPPG tidak cocok dengan akun Maker" };
        }
      }

      const nextHash = await hashPassword(password);
      const nextVersion = Number(credential.credential_version ?? 0) + 1;
      const credentialPatch = {
        credential_hash: nextHash,
        hash_algorithm: "pbkdf2_sha256",
        credential_type: "accountant_password",
        must_change_credential: true,
        credential_version: nextVersion,
        failed_attempts: 0,
        locked_until: null,
        credential_updated_at: now,
      };
      const { error: credentialUpdateError } = await db.from("maker_credentials")
        .update(credentialPatch).eq("maker_user_id", target.user_id);
      if (credentialUpdateError) {
        if (createdAuthIdentity && authUserId) {
          await db.from("maker_profiles").update({ auth_user_id: null, updated_at: now })
            .eq("user_id", target.user_id).eq("auth_user_id", authUserId);
          await db.from("profiles").delete().eq("id", authUserId);
          await db.auth.admin.deleteUser(authUserId);
        }
        return { status: "failed", error: "Password Maker gagal diperbarui" };
      }

      if (!createdAuthIdentity && authUserId) {
        const { error: authUpdateError } = await db.auth.admin.updateUserById(authUserId, { password });
        if (authUpdateError) {
          const { error: rollbackError } = await db.from("maker_credentials").update({
            credential_hash: credential.credential_hash,
            hash_algorithm: credential.hash_algorithm,
            credential_type: credential.credential_type,
            must_change_credential: credential.must_change_credential,
            credential_version: credential.credential_version,
            failed_attempts: credential.failed_attempts,
            locked_until: credential.locked_until,
            credential_updated_at: credential.credential_updated_at,
          }).eq("maker_user_id", target.user_id);
          return {
            status: "failed",
            error: rollbackError
              ? "Sinkronisasi password Auth gagal dan pemulihan credential perlu diperiksa Admin"
              : "Password SIM-SPPG gagal diperbarui; credential Maker lama dipulihkan",
          };
        }
      }

      const { error: revokeError } = await db.from("maker_sessions").update({
        revoked_at: now, revoke_reason: "bulk_credential_reset",
      }).eq("maker_user_id", target.user_id).is("revoked_at", null);
      const { data: assignment, error: assignmentError } = await db.from("maker_assignments")
        .select("kitchen_id").eq("maker_user_id", target.user_id).maybeSingle();
      let warning: string | undefined;
      if (revokeError) warning = "Password direset, tetapi sesi Maker lama gagal dicabut";
      if (assignmentError) warning = [warning, "Penugasan dapur gagal diperiksa untuk membuka blokir login"].filter(Boolean).join("; ");
      if (assignment?.kitchen_id) {
        const { error: lockError } = await db.from("maker_kitchen_login_locks").upsert({
          kitchen_id: assignment.kitchen_id,
          failed_attempts: 0,
          locked_at: null,
          last_failed_at: null,
          unlocked_at: now,
          unlocked_by: makerUserId,
        }, { onConflict: "kitchen_id" });
        if (lockError) warning = [warning, "Blokir login dapur gagal dibuka otomatis"].filter(Boolean).join("; ");
      }
      return { status: "reset", ...(warning ? { warning } : {}) };
    };

    if (action === "reset_password") {
      const userId = String(body?.user_id ?? "");
      const password = String(body?.password ?? "");
      if (!/^[0-9a-f-]{36}$/i.test(userId) || !/^(?=.*[A-Za-z])(?=.*\\d)[\\x21-\\x7E]{8,16}$/.test(password)) {
        return reply(request, { error: "Password harus 8–16 karakter tanpa spasi" }, 400);
      }
      const { data: target, error: targetError } = await db.from("maker_profiles")
        .select("user_id,display_name,role,is_active,auth_user_id").eq("user_id", userId).maybeSingle();
      if (targetError) return reply(request, { error: "Unable to load account" }, 503);
      if (!target || target.role !== "accountant") return reply(request, { error: "Accountant tidak ditemukan" }, 404);
      const result = await resetAccountantCredential(target, password);
      if (result.status === "failed") return reply(request, { error: result.error ?? "Reset password gagal" }, 503);
      return reply(request, { ok: true, must_change_credential: true, auth_linked: true, ...(result.warning ? { warning: result.warning } : {}) });
    }

    if (action === "reset_all_accountant_passwords") {
      const requested = Array.isArray(body?.credentials) ? body.credentials as Array<{ user_id?: unknown; password?: unknown }> : [];
      if (!requested.length) return reply(request, { error: "Daftar password sementara unik tidak boleh kosong" }, 400);
      const credentialsById = new Map<string, string>();
      const uniquePasswords = new Set<string>();
      for (const item of requested) {
        const userId = String(item?.user_id ?? "");
        const password = String(item?.password ?? "");
        if (!/^[0-9a-f-]{36}$/i.test(userId) || !/^(?=.*[A-Za-z])(?=.*\\d)[\\x21-\\x7E]{8,16}$/.test(password)) {
          return reply(request, { error: "Setiap Akuntan harus memiliki password unik 8–16 karakter" }, 400);
        }
        if (credentialsById.has(userId) || uniquePasswords.has(password)) {
          return reply(request, { error: "Password sementara harus berbeda untuk setiap akun Akuntan" }, 400);
        }
        credentialsById.set(userId, password);
        uniquePasswords.add(password);
      }

      const { data: targets, error: targetError } = await db.from("maker_profiles")
        .select("user_id,display_name,auth_user_id").eq("role", "accountant").eq("is_active", true).order("display_name");
      if (targetError) return reply(request, { error: "Daftar akun Akuntan tidak dapat dimuat" }, 503);
      const activeTargets = targets ?? [];
      if (credentialsById.size !== activeTargets.length || activeTargets.some((target) => !credentialsById.has(target.user_id))) {
        return reply(request, { error: "Daftar password tidak cocok dengan seluruh akun Akuntan aktif. Muat ulang daftar akun dan coba lagi." }, 409);
      }

      const results: Array<{ user_id: string; display_name: string; status: "reset" | "failed"; error?: string; warning?: string }> = [];
      for (const target of activeTargets) {
        const result = await resetAccountantCredential(target, credentialsById.get(target.user_id)!);
        results.push({ user_id: target.user_id, display_name: target.display_name, ...result });
      }
      const resetCount = results.filter((item) => item.status === "reset").length;
      const failedCount = results.length - resetCount;
      return reply(request, {
        ok: failedCount === 0,
        total: results.length,
        reset_count: resetCount,
        linked_count: resetCount,
        failed_count: failedCount,
        must_change_credential: true,
        unique_passwords: true,
        results,
      });
    }

    if (action === "change_password") {
      const newPassword = String(body?.new_password ?? "");
      const oldPassword = String(body?.old_password ?? "");
      if (!/^(?=.*[A-Za-z])(?=.*\\d)[\\x21-\\x7E]{8,16}$/.test(newPassword)) return reply(request, { error: "Password harus 8–16 karakter, minimal huruf dan angka, tanpa spasi" }, 400);
      const { data: credential, error: credentialError } = await db.from("maker_credentials")
        .select("credential_hash,must_change_credential,credential_version").eq("maker_user_id", admin.user_id).maybeSingle();
      if (credentialError || !credential) return reply(request, { error: "Unable to load credential" }, 503);
      if (!credential.must_change_credential && !(await verifyPassword(oldPassword, credential.credential_hash))) {
        return reply(request, { error: "Password lama tidak sesuai" }, 401);
      }
      const nextHash = await hashPassword(newPassword);
      const { error: updateError } = await db.from("maker_credentials").update({
        credential_hash: nextHash, credential_type: "admin_password", hash_algorithm: "pbkdf2_sha256",
        must_change_credential: false, credential_version: credential.credential_version + 1,
        failed_attempts: 0, locked_until: null, credential_updated_at: new Date().toISOString(),
      }).eq("maker_user_id", admin.user_id);
      if (updateError) return reply(request, { error: "Unable to change password" }, 503);
      if (session?.id) {
        const { error: revokeError } = await db.from("maker_sessions").update({
          revoked_at: new Date().toISOString(), revoke_reason: "password_changed",
        }).eq("maker_user_id", admin.user_id).neq("id", session.id).is("revoked_at", null);
        if (revokeError) return reply(request, { error: "Password changed but other sessions could not be revoked" }, 503);
      }
      return reply(request, { ok: true, must_change_credential: false });
    }

    return reply(request, { error: "Unknown action" }, 400);
  } catch {
    return reply(request, { error: "Request could not be processed" }, 400);
  }
});