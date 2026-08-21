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

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin(request, "owner");
  if (isAuthFailure(admin)) return admin;

  const { id } = await context.params;
  const payload = normalizeFoodPayload(await request.json());
  if (!payload.name || payload.name.length > 120) {
    return NextResponse.json({ error: "Food name must be between 1 and 120 characters" }, { status: 400 });
  }

  const before = await admin.supabase.from("foods").select("*").eq("id", id).maybeSingle();
  if (before.error) return NextResponse.json({ error: before.error.message }, { status: 500 });
  if (!before.data) return NextResponse.json({ error: "Food not found" }, { status: 404 });

  const { data, error } = await admin.supabase.from("foods").update(payload).eq("id", id).select("*").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await admin.supabase.from("admin_audit_logs").insert({
    admin_user_id: admin.user.id,
    action: "food.update",
    target_table: "foods",
    target_id: id,
    before: before.data,
    after: data
  });

  return NextResponse.json({ food: data });
}
