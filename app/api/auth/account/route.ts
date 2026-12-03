/**
 * 회원 탈퇴 (2026-12-03, 개인정보 처리방침 7항 '동의 철회(회원 탈퇴 포함)').
 * 회원 정보와 연결된 기록(소셜 연결·즐겨찾기·알림·AI 서류 작성 사용 기록 등)은 함께 지우고, 교사 멤버십도 해지한다.
 * 견적 문의·상담 기록은 법정 보존 기간(3년) 동안 회원 연결만 끊고 남긴다(스키마 onDelete: SetNull).
 */
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth-user";
import { clearAuthSession } from "@/lib/session-auth";

export async function DELETE(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  if (body?.confirm !== "탈퇴") return NextResponse.json({ error: "확인 문구로 '탈퇴'를 입력해 주세요." }, { status: 400 });
  // 관리자 계정을 실수로 지우면 관리 화면에 들어갈 수 없게 되므로 막는다
  if (user.role === "admin" || user.role === "editor") {
    return NextResponse.json({ error: "관리자 계정은 이 화면에서 탈퇴할 수 없습니다." }, { status: 403 });
  }

  await prisma.$transaction([
    prisma.membershipMember.deleteMany({ where: { userId: user.id } }),
    ...(user.phone ? [prisma.phoneVerification.deleteMany({ where: { phone: user.phone } })] : []),
    prisma.user.delete({ where: { id: user.id } }),
  ]);
  console.info("회원 탈퇴", { userId: user.id });

  clearAuthSession(await cookies());
  return NextResponse.json({ ok: true });
}
