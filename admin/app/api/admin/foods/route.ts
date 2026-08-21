import { NextRequest, NextResponse } from "next/server";
import { isAuthFailure, requireAdmin } from "@/lib/adminAuth";

function normalizeFoodPayload(input: Record<string, unknown>) {
  return {
    name: String(input.name ?? "").trim(),
    calories_per_100g: Number(input.calories_per_100g ?? 0),
    protein_per_100g: Number(input.protein_per_100g ?? 0),
    carbs_per_100g: Number(input.carbs_per_100g ?? 0),
    fat_per_100g: Number(input.fat_per_100g ?? 0),
    serving_unit: String(input.serving_unit ?? "100g").trim() || "100g"
  };
}

function validateFoodPayload(food: ReturnType<typeof normalizeFoodPayload>) {
  if (!food.name || food.name.length > 120) return "Food name must be between 1 and 120 characters";
  if (!Number.isFinite(food.calories_per_100g) || food.calories_per_100g < 0 || food.calories_per_100g > 5000) {
    return "Calories must be between 0 and 5000";
  }
  for (const key of ["protein_per_100g", "carbs_per_100g", "fat_per_100g"] as const) {
    if (!Number.isFinite(food[key]) || food[key] < 0 || food[key] > 1000) {
      return `${key} must be a positive nutrition value`;
    }
  }
  return null;
}

export async function GET(request: NextRequest) {
  const admin = await requireAdmin(request, "support");
  if (isAuthFailure(admin)) return admin;

  const search = request.nextUrl.searchParams.get("q")?.trim();
  const limit = Math.min(Math.max(Number(request.nextUrl.searchParams.get("limit") ?? "80"), 20), 200);

  let query = admin.supabase
    .from("foods")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (search) query = query.ilike("name", `%${search}%`);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ foods: data ?? [] });
}

export async function POST(request: NextRequest) {
  const admin = await requireAdmin(request, "owner");
  if (isAuthFailure(admin)) return admin;

  const payload = normalizeFoodPayload(await request.json());
  const validationError = validateFoodPayload(payload);
  if (validationError) return NextResponse.json({ error: validationError }, { status: 400 });

  const { data, error } = await admin.supabase.from("foods").insert(payload).select("*").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await admin.supabase.from("admin_audit_logs").insert({
    admin_user_id: admin.user.id,
    action: "food.insert",
    target_table: "foods",
    target_id: data.id,
    after: data
  });

  return NextResponse.json({ food: data });
}
