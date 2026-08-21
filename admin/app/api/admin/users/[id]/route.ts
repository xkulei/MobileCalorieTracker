import { NextRequest, NextResponse } from "next/server";
import { isAuthFailure, requireAdmin } from "@/lib/adminAuth";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin(request, "support");
  if (isAuthFailure(admin)) return admin;

  const { id } = await context.params;

  const [
    authUser,
    profile,
    meals,
    mealCount,
    weights,
    targetAdjustments,
    reminders,
    customFoods,
    recentFoods,
    templates,
    auditLogs
  ] = await Promise.all([
    admin.supabase.auth.admin.getUserById(id),
    admin.supabase.from("profiles").select("*").eq("user_id", id).maybeSingle(),
    admin.supabase
      .from("meals")
      .select("id, meal_type, total_calories, total_protein, total_carbs, total_fat, date, created_at, meal_items(food_name, quantity, serving_size, calories, protein, carbs, fat)")
      .eq("user_id", id)
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(20),
    admin.supabase.from("meals").select("id", { count: "exact", head: true }).eq("user_id", id),
    admin.supabase.from("weight_checkins").select("*").eq("user_id", id).order("date", { ascending: false }).limit(20),
    admin.supabase
      .from("calorie_target_adjustments")
      .select("*")
      .eq("user_id", id)
      .order("effective_date", { ascending: false })
      .limit(20),
    admin.supabase.from("reminder_preferences").select("*").eq("user_id", id).maybeSingle(),
    admin.supabase.from("custom_foods").select("id", { count: "exact", head: true }).eq("user_id", id),
    admin.supabase.from("recent_foods").select("id", { count: "exact", head: true }).eq("user_id", id),
    admin.supabase.from("meal_templates").select("id", { count: "exact", head: true }).eq("user_id", id),
    admin.supabase.from("profile_audit_logs").select("*").eq("user_id", id).order("created_at", { ascending: false }).limit(20)
  ]);

  const failed = [
    authUser,
    profile,
    meals,
    mealCount,
    weights,
    targetAdjustments,
    reminders,
    customFoods,
    recentFoods,
    templates,
    auditLogs
  ].find((result) => result.error);

  if (failed?.error) {
    return NextResponse.json({ error: failed.error.message }, { status: 500 });
  }

  return NextResponse.json({
    user: authUser.data.user,
    profile: profile.data,
    meals: meals.data ?? [],
    mealCount: mealCount.count ?? 0,
    weights: weights.data ?? [],
    targetAdjustments: targetAdjustments.data ?? [],
    reminders: reminders.data,
    contentCounts: {
      customFoods: customFoods.count ?? 0,
      recentFoods: recentFoods.count ?? 0,
      mealTemplates: templates.count ?? 0
    },
    auditLogs: auditLogs.data ?? []
  });
}
