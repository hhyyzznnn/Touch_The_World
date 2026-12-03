/**
 * AI 서류 작성(선생님용) 하루 사용 횟수 — DB에 기록해 서버가 여러 대여도 정확히 센다 (2026-12-03).
 * 하루는 한국 시간 0시 기준. AI 호출 전에 한 번을 예약하고, AI가 실패하면 돌려준다.
 */
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { kstDayStart } from "@/lib/kst";

export const FORM_FILL_DAILY_LIMIT = 5;

export async function usedToday(userId: string): Promise<number> {
  return prisma.formFillUsage.count({ where: { userId, createdAt: { gte: kstDayStart() } } });
}

/** 오늘 남은 횟수가 있으면 한 번을 기록하고 그 id를, 없으면 null을 돌려준다 */
export async function reserveUsage(userId: string): Promise<{ id: string; remaining: number } | null> {
  const id = randomUUID();
  const since = kstDayStart();
  // 같은 회원의 동시 요청이 함께 통과하지 않도록 회원별로 잠근 뒤, 남은 횟수가 있을 때만 넣는다
  const [, inserted] = await prisma.$transaction([
    prisma.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`form-fill:${userId}`}))`,
    prisma.$executeRaw`
      INSERT INTO "FormFillUsage" ("id", "userId", "createdAt")
      SELECT ${id}, ${userId}, now()
      WHERE (SELECT count(*) FROM "FormFillUsage" WHERE "userId" = ${userId} AND "createdAt" >= ${since}) < ${FORM_FILL_DAILY_LIMIT}`,
  ]);
  if (inserted !== 1) return null;
  return { id, remaining: Math.max(0, FORM_FILL_DAILY_LIMIT - (await usedToday(userId))) };
}

/** AI가 실패해 결과를 못 드린 경우 횟수를 돌려준다 */
export async function releaseUsage(id: string): Promise<void> {
  await prisma.formFillUsage.delete({ where: { id } }).catch(() => {});
}
