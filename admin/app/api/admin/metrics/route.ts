import { NextRequest, NextResponse } from "next/server";
import { daysAgo, dateKeyDaysAgo, percentage, todayDateKey } from "@/lib/date";
import { isAuthFailure, requireAdmin } from "@/lib/adminAuth";

export async function GET(request: NextRequest) {
  const admin = await requireAdmin(request);
  if (isAuthFailure(admin)) return admin;

  const today = todayDateKey();
  const sevenDaysAgo = daysAgo(7);
  const sevenDateKey = dateKeyDaysAgo(6);

  const [
    profiles,
    onboarded,
    mealsToday,
    mealsWeek,
    weightWeek,
    errorsDay,
    aiErrorsDay,
    rateLimitDay,
    customFoods,
    templates
  ] = await Promise.all([
    admin.supabase.from("profiles").select("id", { count: "exact", head: true }),
    admin.supabase.from("profiles").select("id", { count: "exact", head: true }).not("onboarding_completed_at", "is", null),
    admin.supabase.from("meals").select("id", { count: "exact", head: true }).eq("date", today),
    admin.supabase.from("meals").select("id", { count: "exact", head: true }).gte("date", sevenDateKey),
    admin.supabase.from("weight_checkins").select("id", { count: "exact", head: true }).gte("created_at", sevenDaysAgo),
    admin.supabase.from("error_events").select("id", { count: "exact", head: true }).gte("created_at", daysAgo(1)),
    admin.supabase
      .from("error_events")
      .select("id", { count: "exact", head: true })
      .eq("source", "analyze-food")
      .gte("created_at", daysAgo(1)),
    admin.supabase
      .from("request_rate_limits")
      .select("id", { count: "exact", head: true })
      .eq("endpoint", "analyze-food")
      .gte("created_at", daysAgo(1)),
    admin.supabase.from("custom_foods").select("id", { count: "exact", head: true }),
    admin.supabase.from("meal_templates").select("id", { count: "exact", head: true })
  ]);

  const failed = [
    profiles,
    onboarded,
    mealsToday,
    mealsWeek,
    weightWeek,
    errorsDay,
    aiErrorsDay,
    rateLimitDay,
    customFoods,
    templates
  ].find((result) => result.error);

  if (failed?.error) {
    return NextResponse.json({ error: failed.error.message }, { status: 500 });
  }

  const profileCount = profiles.count ?? 0;
  const onboardedCount = onboarded.count ?? 0;

  return NextResponse.json({
    users: profileCount,
    onboardedUsers: onboardedCount,
    onboardingRate: percentage(onboardedCount, profileCount),
    mealsToday: mealsToday.count ?? 0,
    mealsLast7Days: mealsWeek.count ?? 0,
    weightCheckinsLast7Days: weightWeek.count ?? 0,
    errorsLast24Hours: errorsDay.count ?? 0,
    aiErrorsLast24Hours: aiErrorsDay.count ?? 0,
    analyzeFoodRequestsLast24Hours: rateLimitDay.count ?? 0,
    customFoods: customFoods.count ?? 0,
    mealTemplates: templates.count ?? 0
  });
}
