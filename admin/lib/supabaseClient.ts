"use client";

import { createClient } from "@supabase/supabase-js";
import { publicSupabaseKey, publicSupabaseUrl } from "./publicConfig";

const safeSupabaseUrl = publicSupabaseUrl || "http://localhost";
const safeSupabaseKey = publicSupabaseKey || "missing-publishable-key";

export const supabaseBrowser = createClient(safeSupabaseUrl, safeSupabaseKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true
  }
});
