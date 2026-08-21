import { NextRequest, NextResponse } from "next/server";
import { isAuthFailure, requireAdmin } from "@/lib/adminAuth";

type ProfileRow = {
  user_id: string;
  display_name: string | null;
  daily_calorie_goal: number | null;
  goal: string | null;
  onboarding_completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export async function GET(request: NextRequest) {
  const admin = await requireAdmin(request, "support");
  if (isAuthFailure(admin)) return admin;

  const search = request.nextUrl.searchParams.get("q")?.trim().toLowerCase() ?? "";
  const page = Math.max(Number(request.nextUrl.searchParams.get("page") ?? "1"), 1);
  const perPage = Math.min(Math.max(Number(request.nextUrl.searchParams.get("perPage") ?? "40"), 10), 100);

  const { data: usersData, error: usersError } = await admin.supabase.auth.admin.listUsers({
    page,
    perPage
  });

  if (usersError) return NextResponse.json({ error: usersError.message }, { status: 500 });

  const users = usersData.users.filter((user) => {
    if (!search) return true;
    return (
      user.id.toLowerCase().includes(search) ||
      user.email?.toLowerCase().includes(search) ||
      String(user.user_metadata?.display_name ?? "").toLowerCase().includes(search)
    );
  });

  const userIds = users.map((user) => user.id);
  const { data: profiles, error: profilesError } = userIds.length
    ? await admin.supabase
        .from("profiles")
        .select("user_id, display_name, daily_calorie_goal, goal, onboarding_completed_at, created_at, updated_at")
        .in("user_id", userIds)
    : { data: [], error: null };

  if (profilesError) return NextResponse.json({ error: profilesError.message }, { status: 500 });

  const profilesByUser = new Map((profiles as ProfileRow[]).map((profile) => [profile.user_id, profile]));

  return NextResponse.json({
    page,
    perPage,
    total: usersData.total,
    users: users.map((user) => ({
      id: user.id,
      email: user.email,
      created_at: user.created_at,
      last_sign_in_at: user.last_sign_in_at,
      confirmed_at: user.confirmed_at,
      profile: profilesByUser.get(user.id) ?? null
    }))
  });
}
