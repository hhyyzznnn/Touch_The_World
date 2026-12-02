/**
 * AI 서류 작성 (관리자 전용, 2026-12-02)
 * - action=analyze: 서식에서 칸을 찾고, 문의·메모를 근거로 채울 값을 제안한다
 * - action=fill: 확인한 값(values)으로 문서를 만들어 내려준다
 * 파일은 저장하지 않고 요청 안에서만 다룬다.
 */
import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIP, rateLimitResponse } from "@/lib/rate-limit";
import { FormFileError, MAX_UPLOAD_BYTES, openForm } from "@/lib/form-fill/document";
import { suggestValues } from "@/lib/form-fill/ai";
import { inquiryToSource } from "@/lib/form-fill/source";

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_NOTES = 6000;

const MIME = {
  hwpx: "application/hwp+zip",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
} as const;

export async function POST(request: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ error: "권한이 없습니다." }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const action = form?.get("action");
  if (!form || !(file instanceof File)) return NextResponse.json({ error: "서식 파일을 올려 주세요." }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) return NextResponse.json({ error: "파일이 너무 큽니다(8MB 이하)." }, { status: 413 });

  try {
    const opened = openForm(new Uint8Array(await file.arrayBuffer()));

    if (action === "fill") {
      const values = parseValues(form.get("values"));
      const bytes = opened.fill(values);
      const base = file.name.replace(/\.(hwpx|docx)$/i, "") || "서식";
      const name = `${base}_작성.${opened.format}`;
      return new NextResponse(Buffer.from(bytes), {
        headers: {
          "Content-Type": MIME[opened.format],
          "Content-Disposition": `attachment; filename="form.${opened.format}"; filename*=UTF-8''${encodeURIComponent(name)}`,
          "Cache-Control": "no-store",
        },
      });
    }

    if (action !== "analyze") return NextResponse.json({ error: "알 수 없는 요청입니다." }, { status: 400 });
    if (!opened.segments.length) {
      return NextResponse.json({ error: "채울 칸을 찾지 못했습니다. 표나 '항목: 내용' 형식이 있는 서식인지 확인해 주세요." }, { status: 422 });
    }

    const limit = await checkRateLimit(`form-fill:${getClientIP(request)}`, 30, 60 * 60 * 1000);
    if (!limit.allowed) return rateLimitResponse(limit);

    const source = await buildSource(form.get("inquiryId"), form.get("notes"));
    if (!source) return NextResponse.json({ error: "문의를 고르거나 상담 내용을 적어 주세요." }, { status: 400 });

    const result = await suggestValues(opened.segments, source);
    return NextResponse.json({ format: opened.format, segments: opened.segments, ...result });
  } catch (error) {
    if (error instanceof FormFileError) return NextResponse.json({ error: error.message }, { status: 422 });
    console.error("AI 서류 작성 실패:", error);
    return NextResponse.json({ error: "서류를 만들지 못했습니다. 잠시 후 다시 시도해 주세요." }, { status: 500 });
  }
}

function parseValues(raw: FormDataEntryValue | null): Record<string, string> {
  if (typeof raw !== "string") return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>)
        .filter(([k, v]) => /^s\d{1,4}$/.test(k) && typeof v === "string")
        .map(([k, v]) => [k, (v as string).slice(0, 2000)]),
    );
  } catch {
    return {};
  }
}

async function buildSource(inquiryId: FormDataEntryValue | null, notes: FormDataEntryValue | null): Promise<string> {
  const parts: string[] = [];
  if (typeof inquiryId === "string" && inquiryId) {
    const inquiry = await prisma.inquiry.findUnique({ where: { id: inquiryId }, include: { consultingLog: { select: { summary: true } } } });
    if (inquiry) parts.push(`[문의]\n${inquiryToSource(inquiry, inquiry.consultingLog?.summary)}`);
  }
  if (typeof notes === "string" && notes.trim()) parts.push(`[담당자 메모·상담 내용]\n${notes.trim().slice(0, MAX_NOTES)}`);
  return parts.join("\n\n");
}
