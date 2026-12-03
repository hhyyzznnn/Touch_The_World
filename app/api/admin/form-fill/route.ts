/** AI 서류 작성 — 관리자용 (문의를 근거 자료로 쓸 수 있음). 처리는 lib/form-fill/handler.ts */
import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { getClientIP } from "@/lib/rate-limit";
import { handleFormFill } from "@/lib/form-fill/handler";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(request: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ error: "권한이 없습니다." }, { status: 401 });
  return handleFormFill(request, {
    allowInquiry: true,
    actor: "admin",
    analyzeLimits: [{ key: `form-fill:${getClientIP(request)}`, limit: 30, windowMs: 60 * 60 * 1000 }],
  });
}
