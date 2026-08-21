import "server-only";

import { getPublicConfigError, publicSupabaseUrl } from "./publicConfig";

export const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";

export function getServerConfigError() {
  const publicError = getPublicConfigError();
  if (publicError) return publicError;

  if (!serviceRoleKey || serviceRoleKey === "your-service-role-key") {
    return "Missing SUPABASE_SERVICE_ROLE_KEY";
  }

  return null;
}
