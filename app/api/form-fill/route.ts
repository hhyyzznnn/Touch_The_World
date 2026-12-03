/**
 * AI 서류 작성 — 선생님용 공개판(베타, 2026-12-03). 회원 로그인 필요.
 * AI 비용·악용을 막으려고 회원·IP별 하루 횟수를 제한한다. 문의(inquiryId)는 쓸 수 없다.
 */
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-user";
import { getClientIP } from "@/lib/rate-limit";
import { handleFormFill } from "@/lib/form-fill/handler";

export const runtime = "nodejs";
export const maxDuration = 120;

const DAY = 24 * 60 * 60 * 1000;
const USER_DAILY_LIMIT = 10;
const IP_DAILY_LIMIT = 20;

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "로그인 후 이용할 수 있습니다." }, { status: 401 });
  return handleFormFill(request, {
    allowInquiry: false,
    actor: `user:${user.id}`,
    analyzeLimits: [
      { key: `form-fill-user:${user.id}`, limit: USER_DAILY_LIMIT, windowMs: DAY },
      { key: `form-fill-ip:${getClientIP(request)}`, limit: IP_DAILY_LIMIT, windowMs: DAY },
    ],
  });
}
