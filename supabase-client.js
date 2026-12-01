import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./config.js";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export function isSupabaseConfigured() {
  return !SUPABASE_URL.includes("YOUR-PROJECT")
    && !SUPABASE_ANON_KEY.includes("YOUR-SUPABASE");
}

export function pageUrl(fileName) {
  return new URL(fileName, window.location.href).toString();
}
