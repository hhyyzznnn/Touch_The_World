/**
 * AI 서류 작성 요청 처리 (관리자·선생님 공용, 2026-12-03)
 * - action=analyze: 서식에서 칸을 찾고, 문의·메모를 근거로 채울 값을 제안한다
 * - action=fill: 확인한 값(values)으로 문서를 만들어 내려준다
 * 파일은 저장하지 않고 요청 안에서만 다룬다.
 */
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { FormFileError, MAX_UPLOAD_BYTES, openForm } from "./document";
import { failedBeforeWork, suggestValues } from "./ai";
import { inquiryToSource } from "./source";

const MAX_NOTES = 6000;

const MIME = {
  hwpx: "application/hwp+zip",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
} as const;

export interface FormFillOptions {
  /** AI 호출(analyze)에만 거는 횟수 제한. 모두 통과해야 한다 */
  analyzeLimits: { key: string; limit: number; windowMs: number }[];
  /** 관리자만: 문의(inquiryId)를 근거 자료로 쓸 수 있다 */
  allowInquiry: boolean;
  /** 사용량 기록용 */
  actor: string;
  /** 선생님용: 하루 사용 횟수를 DB에 예약한다. 없으면 null(횟수 소진). release는 AI 실패 때 돌려주기 */
  reserve?: () => Promise<{ remaining: number; release: () => Promise<void> } | null>;
}

export async function handleFormFill(request: Request, options: FormFillOptions): Promise<NextResponse> {
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const action = form?.get("action");
  if (!form || !(file instanceof File)) return NextResponse.json({ error: "서식 파일을 올려 주세요." }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) return NextResponse.json({ error: "파일이 너무 큽니다(8MB 이하)." }, { status: 413 });

  try {
    const opened = openForm(new Uint8Array(await file.arrayBuffer()));

    if (action === "fill") {
      const bytes = opened.fill(parseValues(form.get("values")));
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

    const source = await buildSource(options.allowInquiry ? form.get("inquiryId") : null, form.get("notes"));
    if (!source) return NextResponse.json({ error: "행사 내용을 적어 주세요." }, { status: 400 });

    for (const l of options.analyzeLimits) {
      const r = await checkRateLimit(l.key, l.limit, l.windowMs);
      if (!r.allowed) return rateLimitResponse(r);
    }

    const reserved = options.reserve ? await options.reserve() : undefined;
    if (reserved === null) {
      return NextResponse.json({ error: "오늘 사용 횟수(5번)를 모두 쓰셨습니다. 내일 다시 이용해 주세요.", remaining: 0 }, { status: 429 });
    }

    const started = Date.now();
    let result;
    try {
      result = await suggestValues(opened.segments, source);
    } catch (error) {
      // 비용이 나가기 전에 실패한 경우만 횟수를 돌려준다 (일부러 시간 초과를 일으켜 무제한으로 쓰는 것 방지)
      if (failedBeforeWork(error)) await reserved?.release();
      throw error;
    }
    console.info("AI 서류 작성", { actor: options.actor, format: opened.format, segments: opened.segments.length, suggestions: result.suggestions.length, ms: Date.now() - started });
    return NextResponse.json({ format: opened.format, segments: opened.segments, ...result, remaining: reserved?.remaining });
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
