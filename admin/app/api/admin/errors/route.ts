import { NextRequest, NextResponse } from "next/server";
import { isAuthFailure, requireAdmin } from "@/lib/adminAuth";

export async function GET(request: NextRequest) {
  const admin = await requireAdmin(request, "analyst");
  if (isAuthFailure(admin)) return admin;

  const level = request.nextUrl.searchParams.get("level");
  const source = request.nextUrl.searchParams.get("source");
  const limit = Math.min(Math.max(Number(request.nextUrl.searchParams.get("limit") ?? "80"), 20), 200);

  let query = admin.supabase
    .from("error_events")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (level && level !== "all") query = query.eq("level", level);
  if (source) query = query.ilike("source", `%${source}%`);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ errors: data ?? [] });
}
