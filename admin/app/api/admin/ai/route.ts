import { NextRequest, NextResponse } from "next/server";
import { daysAgo } from "@/lib/date";
import { isAuthFailure, requireAdmin } from "@/lib/adminAuth";

export async function GET(request: NextRequest) {
  const admin = await requireAdmin(request, "analyst");
  if (isAuthFailure(admin)) return admin;

  const since = request.nextUrl.searchParams.get("since") ?? daysAgo(7);

  const [requestEvents, errors, latestErrors] = await Promise.all([
    admin.supabase
      .from("request_rate_limits")
      .select("id, subject, endpoint, created_at")
      .eq("endpoint", "analyze-food")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(300),
    admin.supabase
      .from("error_events")
      .select("id", { count: "exact", head: true })
      .eq("source", "analyze-food")
      .gte("created_at", since),
    admin.supabase
      .from("error_events")
      .select("*")
      .eq("source", "analyze-food")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(30)
  ]);

  const failed = [requestEvents, errors, latestErrors].find((result) => result.error);
  if (failed?.error) return NextResponse.json({ error: failed.error.message }, { status: 500 });

  const perDay = new Map<string, number>();
  for (const event of requestEvents.data ?? []) {
    const key = event.created_at.slice(0, 10);
    perDay.set(key, (perDay.get(key) ?? 0) + 1);
  }

  const subjects = new Map<string, number>();
  for (const event of requestEvents.data ?? []) {
    const key = event.subject || "unknown";
    subjects.set(key, (subjects.get(key) ?? 0) + 1);
  }

  return NextResponse.json({
    requests: requestEvents.data?.length ?? 0,
    errors: errors.count ?? 0,
    perDay: Array.from(perDay.entries()).map(([date, count]) => ({ date, count })),
    topSubjects: Array.from(subjects.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([subject, count]) => ({ subject, count })),
    latestErrors: latestErrors.data ?? []
  });
}
