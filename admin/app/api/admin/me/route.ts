import { NextRequest, NextResponse } from "next/server";
import { isAuthFailure, requireAdmin } from "@/lib/adminAuth";

export async function GET(request: NextRequest) {
  const admin = await requireAdmin(request);
  if (isAuthFailure(admin)) return admin;

  return NextResponse.json({
    user: admin.user,
    role: admin.role
  });
}
