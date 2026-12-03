/**
 * 개인정보 보유 기간이 지난 기록 파기 (2026-12-03, 개인정보 처리방침 2항).
 * - 견적 문의·AI 상담 기록: 상담 종료(마지막 갱신) 후 3년이 지나면 삭제
 * - 휴대전화·이메일 인증번호: 만료 후 하루가 지나면 삭제
 * GitHub Actions(privacy-cleanup.yml)가 매월 호출. ?dry=1 이면 지울 건수만 돌려준다.
 */
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const RETENTION_MS = 3 * 365.25 * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET || process.env.CRON_SECRET_KEY;
  if (!cronSecret) return NextResponse.json({ error: "CRON_SECRET가 설정되지 않았습니다." }, { status: 500 });
  if (request.headers.get("authorization") !== `Bearer ${cronSecret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const dry = request.nextUrl.searchParams.get("dry") === "1";
  const cutoff = new Date(Date.now() - RETENTION_MS);
  const expired = new Date(Date.now() - DAY_MS);
  const old = { updatedAt: { lt: cutoff } };

  if (dry) {
    const [inquiries, consultingLogs, phoneCodes, emailCodes] = await Promise.all([
      prisma.inquiry.count({ where: old }),
      prisma.consultingLog.count({ where: old }),
      prisma.phoneVerification.count({ where: { expiresAt: { lt: expired } } }),
      prisma.emailVerification.count({ where: { expiresAt: { lt: expired } } }),
    ]);
    return NextResponse.json({ dry: true, cutoff, inquiries, consultingLogs, phoneCodes, emailCodes });
  }

  const [inquiries, consultingLogs, phoneCodes, emailCodes] = await prisma.$transaction([
    prisma.inquiry.deleteMany({ where: old }),
    prisma.consultingLog.deleteMany({ where: old }),
    prisma.phoneVerification.deleteMany({ where: { expiresAt: { lt: expired } } }),
    prisma.emailVerification.deleteMany({ where: { expiresAt: { lt: expired } } }),
  ]);
  const result = { cutoff, inquiries: inquiries.count, consultingLogs: consultingLogs.count, phoneCodes: phoneCodes.count, emailCodes: emailCodes.count };
  console.info("개인정보 파기", result);
  return NextResponse.json(result);
}
