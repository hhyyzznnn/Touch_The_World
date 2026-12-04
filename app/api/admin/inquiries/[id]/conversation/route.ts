/**
 * AI 상담에서 자동 접수된 문의의 대화 원문 (관리자 전용, 2026-12-04).
 * 자동 요약은 지역·학년 같은 내용을 놓칠 수 있어, 담당자가 연락 전에 선생님이 실제로 쓴 말을 보도록 한다.
 */
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/auth";

type Message = { role?: unknown; content?: unknown; timestamp?: unknown };

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const inquiry = await prisma.inquiry.findUnique({
    where: { id },
    select: { consultingLog: { select: { conversation: true, createdAt: true } } },
  });
  if (!inquiry) return NextResponse.json({ error: "문의를 찾을 수 없습니다." }, { status: 404 });
  if (!inquiry.consultingLog) return NextResponse.json({ messages: [] });

  const raw = Array.isArray(inquiry.consultingLog.conversation) ? (inquiry.consultingLog.conversation as Message[]) : [];
  const messages = raw
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .map((m) => ({ role: m.role as "user" | "assistant", content: (m.content as string).trim() }));
  return NextResponse.json({ messages, savedAt: inquiry.consultingLog.createdAt });
}
