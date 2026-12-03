"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, FileText, Loader2, Upload } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

interface Segment {
  id: string;
  kind: "field" | "cell";
  label: string;
  column?: string;
  section?: string;
  where: string;
  value: string;
}

interface Analysis {
  format: "hwpx" | "docx";
  segments: Segment[];
  suggestions: { id: string; value: string; basis: string }[];
  reviews: { id: string; reason: string }[];
}

interface Row {
  checked: boolean;
  value: string;
}

const ACCEPT = /\.(hwpx|docx)$/i;
const INPUT = "block w-full rounded-lg border border-gray-300 px-3 bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-green-primary";

const nameOf = (s: Segment) => (s.kind === "field" ? s.label : [s.label, s.column].filter(Boolean).join(" · ") || "제목 없는 칸");
/** 내부 위치(표3 2행 1열) 대신 문서의 소제목으로 위치를 알려 준다 */
const placeOf = (s: Segment) => s.section || (s.kind === "cell" ? "표" : "본문");
const sizeOf = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))}KB` : `${(bytes / 1024 / 1024).toFixed(1)}MB`);

function Step({ n, title, children, hint }: { n: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6">
      <div className="flex items-baseline gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-green-primary text-sm font-bold text-white">{n}</span>
        <div>
          <h2 className="text-lg font-bold text-text-dark">{title}</h2>
          {hint && <p className="mt-0.5 text-sm text-text-gray break-keep">{hint}</p>}
        </div>
      </div>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

interface Props {
  /** 관리자 화면에서만: 근거로 고를 수 있는 문의 목록 */
  inquiries?: { id: string; label: string }[];
  /** 선생님용 공개판이면 "public" */
  audience?: "admin" | "public";
  /** 선생님용: 오늘 남은 사용 횟수 */
  remaining?: number;
}

export function FormFillTool({ inquiries = [], audience = "admin", remaining: initialRemaining }: Props) {
  const isPublic = audience === "public";
  const endpoint = isPublic ? "/api/form-fill" : "/api/admin/form-fill";
  const [remaining, setRemaining] = useState<number | undefined>(initialRemaining);
  const outOfUses = isPublic && remaining === 0;
  const [inquiryId, setInquiryId] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [sourceAtAnalysis, setSourceAtAnalysis] = useState("");
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [extra, setExtra] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<"analyze" | "fill" | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [error, setErrorText] = useState("");
  const [errorAt, setErrorAt] = useState<"analyze" | "fill">("analyze");
  const setError = (msg: string, at: "analyze" | "fill" = "analyze") => {
    setErrorText(msg);
    setErrorAt(at);
  };
  const [done, setDone] = useState("");
  const [showAllReviews, setShowAllReviews] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (busy !== "analyze") return;
    setElapsed(0);
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [busy]);

  const byId = useMemo(() => new Map(analysis?.segments.map((s) => [s.id, s]) ?? []), [analysis]);
  const suggested = useMemo(() => new Set(analysis?.suggestions.map((s) => s.id) ?? []), [analysis]);
  const reviewed = useMemo(() => new Set(analysis?.reviews.map((r) => r.id) ?? []), [analysis]);
  const others = analysis?.segments.filter((s) => !suggested.has(s.id) && !reviewed.has(s.id)) ?? [];
  const reviewSegments = analysis?.reviews.map((r) => ({ r, s: byId.get(r.id) })).filter((x) => x.s) ?? [];

  const checkedRows = Object.values(rows).filter((r) => r.checked).length;
  const filledExtra = Object.values(extra).filter((v) => v.trim()).length;
  const checkedCount = checkedRows + filledExtra;
  const allChecked = analysis ? checkedRows === analysis.suggestions.length : false;
  const sourceChanged = Boolean(analysis) && sourceAtAnalysis !== `${inquiryId}\n${notes}`;

  function pickFile(f: File | null | undefined) {
    if (!f) return;
    if (!ACCEPT.test(f.name)) {
      setError(f.name.toLowerCase().endsWith(".hwp") ? "한글 파일(.hwp)은 한글에서 '다른 이름으로 저장 → HWPX'로 바꿔 올려 주세요." : "HWPX 또는 DOCX 파일만 올릴 수 있습니다.");
      return;
    }
    setError("");
    setDone("");
    setFile(f);
    setAnalysis(null);
  }

  async function analyze() {
    if (!inquiryId && !notes.trim()) return setError(isPublic ? "행사 내용을 적어 주세요." : "문의를 고르거나 상담 내용을 적어 주세요.");
    if (!file) return setError("서식 파일을 올려 주세요.");
    setError("");
    setDone("");
    setBusy("analyze");
    setAnalysis(null);
    try {
      const body = new FormData();
      body.set("action", "analyze");
      body.set("file", file);
      body.set("inquiryId", inquiryId);
      body.set("notes", notes);
      const res = await fetch(endpoint, { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (typeof data.remaining === "number") setRemaining(data.remaining);
      if (!res.ok) throw new Error(data.error || "칸을 찾지 못했습니다.");
      const result = data as Analysis;
      setAnalysis(result);
      setSourceAtAnalysis(`${inquiryId}\n${notes}`);
      setRows(Object.fromEntries(result.suggestions.map((s) => [s.id, { checked: true, value: s.value }])));
      setExtra({});
      setShowAllReviews(false);
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "칸을 찾지 못했습니다.");
    } finally {
      setBusy(null);
    }
  }

  async function fill() {
    if (!file || !analysis) return;
    const values: Record<string, string> = {};
    for (const [id, row] of Object.entries(rows)) if (row.checked) values[id] = row.value;
    for (const [id, v] of Object.entries(extra)) if (v.trim()) values[id] = v;
    setError("");
    setDone("");
    setBusy("fill");
    try {
      const body = new FormData();
      body.set("action", "fill");
      body.set("file", file);
      body.set("values", JSON.stringify(values));
      const res = await fetch(endpoint, { method: "POST", body });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "문서를 만들지 못했습니다.");
      const blob = await res.blob();
      const name = `${file.name.replace(ACCEPT, "")}_작성.${analysis.format}`;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      setDone(`${name} 파일을 내려받았습니다. ${analysis.format === "hwpx" ? "한글" : "워드"}에서 열어 최종 확인해 주세요.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "문서를 만들지 못했습니다.", "fill");
    } finally {
      setBusy(null);
    }
  }

  const disabled = busy !== null;

  return (
    <div className="mt-6 space-y-6">
      <Step
        n={1}
        title={isPublic ? "행사 내용" : "근거 자료"}
        hint={
          isPublic
            ? "적어 주신 내용만 서식에 넣고, 없는 내용은 지어내지 않습니다. 학생 이름·연락처 같은 개인정보는 적지 마세요."
            : "고른 문의와 메모에 있는 내용만 서식에 넣습니다. 없는 내용은 지어내지 않습니다."
        }
      >
        {!isPublic && (
        <label className="block text-sm">
          <span className="font-medium text-text-dark">문의</span>
          <select value={inquiryId} onChange={(e) => setInquiryId(e.target.value)} disabled={disabled} className={`mt-1 h-11 ${INPUT}`}>
            <option value="">선택 안 함</option>
            {inquiries.map((i) => (
              <option key={i.id} value={i.id}>
                {i.label}
              </option>
            ))}
          </select>
        </label>
        )}
        <label className="block text-sm">
          <span className="font-medium text-text-dark">{isPublic ? "일정·인원·숙소·담당 등" : "상담 내용·메모"}</span>
          {!isPublic && <span className="ml-1 text-text-gray">문의에 없는 일정·인원·담당자 등</span>}
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={disabled}
            rows={6}
            maxLength={6000}
            placeholder={"예)\n- 기간: 2027. 4. 14.(수) ~ 4. 16.(금) 2박 3일\n- 대상: 2학년 5개 학급 134명, 인솔교사 8명\n- 숙소: 제주 ○○리조트\n- 교직원 사전 안전교육: 4. 7.(수) 15:00 회의실"}
            className={`mt-1 py-2 leading-relaxed ${INPUT}`}
          />
        </label>
      </Step>

      <Step n={2} title="학교 서식" hint="HWPX·DOCX, 8MB 이하. 한글 파일(.hwp)은 한글에서 '다른 이름으로 저장 → HWPX'로 바꿔 올려 주세요.">
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (!disabled) pickFile(e.dataTransfer.files[0]);
          }}
          className={`flex cursor-pointer items-center gap-4 rounded-xl border-2 border-dashed p-5 transition-colors focus-within:ring-2 focus-within:ring-brand-green-primary ${
            dragging ? "border-brand-green-primary bg-green-50" : file ? "border-gray-200 bg-gray-50" : "border-gray-300 hover:border-brand-green-primary"
          }`}
        >
          <input
            type="file"
            accept=".hwpx,.docx"
            disabled={disabled}
            onChange={(e) => {
              pickFile(e.target.files?.[0]);
              e.target.value = "";
            }}
            className="sr-only"
          />
          {file ? (
            <>
              <FileText className="h-8 w-8 shrink-0 text-brand-green-primary" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-text-dark">{file.name}</span>
                <span className="text-sm text-text-gray">{sizeOf(file.size)} · 다른 파일로 바꾸려면 누르세요</span>
              </span>
            </>
          ) : (
            <>
              <Upload className="h-8 w-8 shrink-0 text-text-gray" aria-hidden />
              <span>
                <span className="block font-medium text-text-dark">서식 파일을 끌어 놓거나 눌러서 고르세요</span>
                <span className="text-sm text-text-gray">학교에서 받은 운영계획서·견적 요청서 등</span>
              </span>
            </>
          )}
        </label>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button onClick={analyze} disabled={disabled || outOfUses} size="lg" className="w-full sm:w-auto rounded-lg">
            {busy === "analyze" ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />
                채우는 중… {elapsed}초
              </>
            ) : analysis ? (
              "다시 채우기"
            ) : (
              "AI로 칸 채우기"
            )}
          </Button>
          <p className="text-sm text-text-gray break-keep" aria-live="polite">
            {busy === "analyze"
              ? elapsed < 5
                ? "서식에서 채울 칸을 찾고 있습니다."
                : "칸마다 맞는 값을 고르고 있습니다. 한글 서식은 30초~1분 걸립니다."
              : outOfUses
                ? "오늘 사용 횟수를 모두 쓰셨습니다. 내일 다시 이용해 주세요. 받은 제안으로 문서 받기는 계속 할 수 있습니다."
                : sourceChanged
                ? `${isPublic ? "행사 내용" : "근거 자료"}이 바뀌었습니다. 다시 채우기를 누르면 새 내용으로 제안합니다.`
                : isPublic && remaining !== undefined
                  ? `오늘 ${remaining}번 더 채울 수 있습니다. (하루 5번)`
                  : null}
          </p>
        </div>
        {error && errorAt === "analyze" && (
          <p role="alert" className="text-sm text-red-700 break-keep">
            {error}
          </p>
        )}
      </Step>

      {analysis && (
        <div ref={resultRef} className="space-y-6 scroll-mt-24">
          <Step
            n={3}
            title={`확인 — ${analysis.suggestions.length}칸 제안`}
            hint={`서식에서 찾은 칸 ${analysis.segments.length}개 중 적어 주신 내용으로 채울 수 있는 칸입니다. 값을 고치거나 체크를 풀면 그대로 반영됩니다.`}
          >
            {reviewSegments.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="flex items-center gap-2 font-medium text-amber-900">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
                  직접 확인할 칸 {reviewSegments.length}개 — 바꿀 내용이 없어 그대로 두었습니다
                </p>
                <ul className="mt-2 space-y-1.5 text-sm text-amber-900">
                  {(showAllReviews ? reviewSegments : reviewSegments.slice(0, 3)).map(({ r, s }) => (
                    <li key={r.id} className="break-keep">
                      <span className="font-medium">
                        {placeOf(s!)} · {nameOf(s!)}
                      </span>{" "}
                      <span className="text-amber-800">&ldquo;{s!.value.length > 40 ? `${s!.value.slice(0, 40)}…` : s!.value}&rdquo;</span>
                      <span className="block text-amber-800">{r.reason}</span>
                    </li>
                  ))}
                </ul>
                {reviewSegments.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setShowAllReviews(!showAllReviews)}
                    className="mt-2 min-h-11 text-sm font-medium text-amber-900 underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-green-primary rounded"
                  >
                    {showAllReviews ? "접기" : `${reviewSegments.length - 3}개 더 보기`}
                  </button>
                )}
              </div>
            )}

            {analysis.suggestions.length > 0 ? (
              <>
                <label className="flex items-center gap-2 text-sm text-text-dark">
                  <input
                    type="checkbox"
                    checked={allChecked}
                    onChange={(e) => setRows(Object.fromEntries(Object.entries(rows).map(([id, r]) => [id, { ...r, checked: e.target.checked }])))}
                    className="h-4 w-4 accent-brand-green-primary"
                  />
                  전체 선택 ({checkedRows}/{analysis.suggestions.length})
                </label>
                <ul className="divide-y divide-gray-200 border-y border-gray-200">
                  {analysis.suggestions.map((sg) => {
                    const s = byId.get(sg.id);
                    const row = rows[sg.id];
                    if (!s || !row) return null;
                    return (
                      <li key={sg.id} className={`grid gap-3 py-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-6 ${row.checked ? "" : "opacity-60"}`}>
                        <label className="flex gap-3">
                          <input
                            type="checkbox"
                            checked={row.checked}
                            onChange={(e) => setRows({ ...rows, [sg.id]: { ...row, checked: e.target.checked } })}
                            className="mt-1 h-4 w-4 shrink-0 accent-brand-green-primary"
                          />
                          <span className="min-w-0 break-keep">
                            <span className="block font-medium text-text-dark">{nameOf(s)}</span>
                            <span className="block text-xs text-text-gray">{placeOf(s)}</span>
                            <span className="mt-1 block text-sm text-text-gray">
                              지금: {s.value ? <span className="line-through decoration-gray-400">{s.value}</span> : "(빈칸)"}
                            </span>
                          </span>
                        </label>
                        <div className="min-w-0 pl-7 sm:pl-0">
                          <textarea
                            value={row.value}
                            aria-label={`${nameOf(s)} 새 값`}
                            onChange={(e) => setRows({ ...rows, [sg.id]: { ...row, value: e.target.value } })}
                            rows={Math.min(5, Math.max(1, row.value.split("\n").length, Math.ceil(row.value.length / 34)))}
                            className={`py-2 ${INPUT}`}
                          />
                          {sg.basis && <p className="mt-1 text-xs text-text-gray break-keep">근거 · {sg.basis}</p>}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : (
              <p className="text-sm text-text-gray">채울 수 있는 칸을 찾지 못했습니다. 일정·인원·담당 등을 더 적고 다시 채워 보세요.</p>
            )}

            {others.length > 0 && (
              <details className="rounded-xl border border-gray-200">
                <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium text-text-dark">
                  그 밖의 칸 {others.length}개 직접 채우기{filledExtra > 0 && ` (${filledExtra}개 입력함)`}
                </summary>
                <div className="space-y-3 border-t border-gray-200 p-4">
                  {others.map((s) => (
                    <label key={s.id} className="grid gap-1 text-sm sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-6 sm:items-center">
                      <span className="min-w-0 break-keep">
                        <span className="font-medium text-text-dark">{nameOf(s)}</span>
                        <span className="block text-xs text-text-gray truncate">
                          {placeOf(s)} · 지금: {s.value || "(빈칸)"}
                        </span>
                      </span>
                      <input
                        value={extra[s.id] ?? ""}
                        onChange={(e) => setExtra({ ...extra, [s.id]: e.target.value })}
                        className={`h-11 ${INPUT}`}
                        placeholder="비워 두면 그대로"
                      />
                    </label>
                  ))}
                </div>
              </details>
            )}
          </Step>

          <Step n={4} title="문서 받기" hint={`체크한 칸만 바꾸고, 글꼴·표·나머지 내용은 원본 그대로 둡니다. ${isPublic ? "올리신 파일과 내용은 저장하지 않습니다." : "파일은 서버에 저장하지 않습니다."}`}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button onClick={fill} disabled={disabled || checkedCount === 0} size="lg" className="w-full sm:w-auto rounded-lg">
                {busy === "fill" ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />
                    만드는 중…
                  </>
                ) : (
                  `${checkedCount}칸 반영해 ${analysis.format === "hwpx" ? "한글" : "워드"} 문서 받기`
                )}
              </Button>
              {done && (
                <p className="flex items-start gap-2 text-sm text-brand-green-primary break-keep" aria-live="polite">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  {done}
                </p>
              )}
            </div>
            {done && isPublic && (
              <p className="text-sm text-text-dark break-keep">
                수학여행·체험학습 일정과 견적이 필요하시면{" "}
                <Link href="/inquiry?from=form_fill" className="font-medium text-brand-green-primary underline underline-offset-4">
                  터치더월드에 문의해 주세요
                </Link>
                .
              </p>
            )}
            {error && errorAt === "fill" && (
              <p role="alert" className="text-sm text-red-700 break-keep">
                {error}
              </p>
            )}
          </Step>
        </div>
      )}
    </div>
  );
}
