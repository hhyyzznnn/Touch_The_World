/**
 * AI 서류 작성 — 선생님용 공개판(베타, 2026-12-03). 회원 로그인 필수, 로그인하지 않으면 쓸 수 없다.
 * AI 비용·악용을 막으려고 회원 하루 5번(DB 기록, 한국 시간 0시 기준)·IP 하루 10번으로 제한한다. 문의(inquiryId)는 쓸 수 없다.
 */
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-user";
import { getClientIP } from "@/lib/rate-limit";
import { handleFormFill } from "@/lib/form-fill/handler";
import { releaseUsage, reserveUsage } from "@/lib/form-fill/usage";

export const runtime = "nodejs";
export const maxDuration = 120;

const DAY = 24 * 60 * 60 * 1000;
const IP_DAILY_LIMIT = 10;

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "로그인 후 이용할 수 있습니다." }, { status: 401 });
  return handleFormFill(request, {
    allowInquiry: false,
    actor: `user:${user.id}`,
    analyzeLimits: [{ key: `form-fill-ip:${getClientIP(request)}`, limit: IP_DAILY_LIMIT, windowMs: DAY }],
    reserve: async () => {
      const r = await reserveUsage(user.id);
      return r && { remaining: r.remaining, release: () => releaseUsage(r.id) };
    },
  });
}
