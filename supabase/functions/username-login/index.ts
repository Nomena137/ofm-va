import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const allowedOrigins = new Set([
  "https://nomena137.github.io",
  "http://127.0.0.1:8766",
  "http://localhost:8766",
]);
const usernamePattern = /^[a-z0-9][a-z0-9._]{1,22}[a-z0-9]$/;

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

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return respond(request, {}, 204);
  if (request.method !== "POST") return respond(request, { error: "Méthode non autorisée." }, 405);

  const origin = request.headers.get("Origin") ?? "";
  if (!allowedOrigins.has(origin)) return respond(request, { error: "Origine non autorisée." }, 403);

  let payload: { username?: unknown; password?: unknown };
  try {
    payload = await request.json();
  } catch {
    return respond(request, { error: "Identifiant ou mot de passe incorrect." }, 400);
  }

  const username = typeof payload.username === "string" ? payload.username.trim().toLowerCase() : "";
  const password = typeof payload.password === "string" ? payload.password : "";
  if (!usernamePattern.test(username) || !password || password.length > 1024) {
    return respond(request, { error: "Identifiant ou mot de passe incorrect." }, 400);
  }
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error("Username login is missing a required Supabase environment variable.");
    return respond(request, { error: "La connexion par nom d’utilisateur n’est pas disponible." }, 503);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  try {
    const { data: profile, error: profileError } = await adminClient
      .from("profiles")
      .select("id")
      .eq("username", username)
      .maybeSingle();
    if (profileError || !profile) {
      return respond(request, { error: "Identifiant ou mot de passe incorrect." }, 401);
    }

    const { data: userResult, error: userError } = await adminClient.auth.admin.getUserById(profile.id);
    const email = userResult.user?.email;
    if (userError || !email) {
      return respond(request, { error: "Identifiant ou mot de passe incorrect." }, 401);
    }

    const { data, error } = await authClient.auth.signInWithPassword({ email, password });
    if (error || !data.session) {
      return respond(request, { error: "Identifiant ou mot de passe incorrect." }, 401);
    }

    return respond(request, {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    }, 200);
  } catch {
    console.error("Username login request failed.");
    return respond(request, { error: "La connexion est momentanément indisponible." }, 500);
  }
});
