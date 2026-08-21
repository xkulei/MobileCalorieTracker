import { NextRequest, NextResponse } from "next/server";
import { getServerConfigError } from "./config";
import { createSupabaseAdmin } from "./supabaseAdmin";

export type AdminRole = "owner" | "support" | "analyst";

export type AdminContext = {
  supabase: ReturnType<typeof createSupabaseAdmin>;
  user: {
    id: string;
    email?: string;
  };
  role: AdminRole;
};

const roleRank: Record<AdminRole, number> = {
  analyst: 1,
  support: 2,
  owner: 3
};

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function requireAdmin(
  request: NextRequest,
  minimumRole: AdminRole = "analyst"
): Promise<AdminContext | NextResponse> {
  const configError = getServerConfigError();
  if (configError) return jsonError(configError, 500);

  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!token) return jsonError("Missing bearer token", 401);

  const supabase = createSupabaseAdmin();
  const { data: authData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !authData.user) return jsonError("Invalid session", 401);

  const { data: adminUser, error: adminError } = await supabase
    .from("admin_users")
    .select("role")
    .eq("user_id", authData.user.id)
    .maybeSingle();

  if (adminError) return jsonError(adminError.message, 500);
  if (!adminUser?.role) return jsonError("This account is not an admin", 403);

  const role = adminUser.role as AdminRole;
  if (roleRank[role] < roleRank[minimumRole]) return jsonError("Insufficient admin role", 403);

  return {
    supabase,
    user: {
      id: authData.user.id,
      email: authData.user.email
    },
    role
  };
}

export function isAuthFailure(value: AdminContext | NextResponse): value is NextResponse {
  return value instanceof NextResponse;
}
