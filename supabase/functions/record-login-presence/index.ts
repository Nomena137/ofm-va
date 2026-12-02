import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const allowedOrigins = new Set([
  "https://nomena137.github.io",
  "http://127.0.0.1:8766",
  "http://localhost:8766",
]);
const countryRefreshMs = 15 * 60 * 1000;

function respond(request: Request, body: unknown, status: number) {
  const origin = request.headers.get("Origin") ?? "";
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: {
      "Access-Control-Allow-Origin": allowedOrigins.has(origin) ? origin : "null",
      "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Cache-Control": "no-store",
      "Content-Type": "application/json",
      "Vary": "Origin",
    },
  });
}

async function lookupCountry(request: Request): Promise<string | null> {
  const forwardedIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwardedIp || request.headers.get("cf-connecting-ip")?.trim() || "";
  if (!ip || !/^[0-9a-fA-F.:]+$/.test(ip)) return null;

  try {
    const response = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/country/`, {
      headers: { Accept: "text/plain" },
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return null;
    const countryCode = (await response.text()).trim().toUpperCase();
    return /^[A-Z]{2}$/.test(countryCode) ? countryCode : null;
  } catch {
    return null;
  }
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return respond(request, {}, 204);
  if (request.method !== "POST") return respond(request, { error: "Méthode non autorisée." }, 405);

  const origin = request.headers.get("Origin") ?? "";
  if (!allowedOrigins.has(origin)) return respond(request, { error: "Origine non autorisée." }, 403);

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return respond(request, { error: "Connexion requise." }, 401);
  }
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error("Presence tracking is missing a required Supabase environment variable.");
    return respond(request, { error: "Le suivi de présence n’est pas disponible." }, 503);
  }

  const accessToken = authorization.slice("Bearer ".length);
  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: authData, error: authError } = await authClient.auth.getUser();
  if (authError || !authData.user) return respond(request, { error: "Connexion requise." }, 401);

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const userId = authData.user.id;

  try {
    const { data: previousPresence, error: readError } = await adminClient
      .from("login_presence")
      .select("country_code,country_checked_at")
      .eq("user_id", userId)
      .maybeSingle();
    if (readError) throw readError;

    const now = new Date();
    const lastCountryCheck = previousPresence?.country_checked_at
      ? new Date(previousPresence.country_checked_at).getTime()
      : 0;
    const shouldRefreshCountry = now.getTime() - lastCountryCheck >= countryRefreshMs;
    const countryCode = shouldRefreshCountry
      ? await lookupCountry(request)
      : previousPresence?.country_code ?? null;

    const { error: writeError } = await adminClient.from("login_presence").upsert({
      user_id: userId,
      country_code: countryCode,
      country_checked_at: shouldRefreshCountry ? now.toISOString() : previousPresence?.country_checked_at,
      last_seen_at: now.toISOString(),
    }, { onConflict: "user_id" });
    if (writeError) throw writeError;

    return respond(request, { ok: true, countryAvailable: Boolean(countryCode) }, 200);
  } catch {
    console.error("Could not update login presence.");
    return respond(request, { error: "La présence n’a pas pu être actualisée." }, 500);
  }
});
