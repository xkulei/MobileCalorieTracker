import { createClient } from "@supabase/supabase-js";
import { publicSupabaseUrl } from "./publicConfig";
import { serviceRoleKey } from "./config";

export function createSupabaseAdmin() {
  return createClient(publicSupabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
}
