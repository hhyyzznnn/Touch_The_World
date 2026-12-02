"use client";

import { useMemo, useState } from "react";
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

const nameOf = (s: Segment) => (s.kind === "field" ? s.label : [s.label, s.column].filter(Boolean).join(" · ") || "머리글 없는 칸");

export function FormFillTool({ inquiries }: { inquiries: { id: string; label: string }[] }) {
  const [inquiryId, setInquiryId] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [extra, setExtra] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<"analyze" | "fill" | null>(null);
  const [error, setError] = useState("");

  const byId = useMemo(() => new Map(analysis?.segments.map((s) => [s.id, s]) ?? []), [analysis]);
  const suggested = new Set(analysis?.suggestions.map((s) => s.id) ?? []);
  const others = analysis?.segments.filter((s) => !suggested.has(s.id)) ?? [];

  async function analyze() {
    if (!file) return setError("서식 파일을 올려 주세요.");
    if (!inquiryId && !notes.trim()) return setError("문의를 고르거나 상담 내용을 적어 주세요.");
    setError("");
    setBusy("analyze");
    setAnalysis(null);
    try {
      const body = new FormData();
      body.set("action", "analyze");
      body.set("file", file);
      body.set("inquiryId", inquiryId);
      body.set("notes", notes);
      const res = await fetch("/api/admin/form-fill", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "칸을 찾지 못했습니다.");
      setAnalysis(data);
      setRows(Object.fromEntries((data as Analysis).suggestions.map((s) => [s.id, { checked: true, value: s.value }])));
      setExtra({});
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
    setBusy("fill");
    try {
      const body = new FormData();
      body.set("action", "fill");
      body.set("file", file);
      body.set("values", JSON.stringify(values));
      const res = await fetch("/api/admin/form-fill", { method: "POST", body });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "문서를 만들지 못했습니다.");
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${file.name.replace(/\.(hwpx|docx)$/i, "")}_작성.${analysis.format}`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      setError(e instanceof Error ? e.message : "문서를 만들지 못했습니다.");
    } finally {
      setBusy(null);
    }
  }

  const checkedCount = Object.values(rows).filter((r) => r.checked).length + Object.values(extra).filter((v) => v.trim()).length;

  return (
    <div className="mt-6 space-y-6">
      <section className="bg-white border rounded-lg p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold">1. 근거 자료</h2>
        <label className="block text-sm">
          <span className="text-gray-700">문의</span>
          <select
            value={inquiryId}
            onChange={(e) => setInquiryId(e.target.value)}
            className="mt-1 block w-full h-10 rounded-md border border-gray-300 px-3 bg-white"
          >
            <option value="">선택 안 함</option>
            {inquiries.map((i) => (
              <option key={i.id} value={i.id}>
                {i.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className="text-gray-700">상담 내용·메모 (문의에 없는 일정·인원·담당자 등)</span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={5}
            placeholder={"예) 2027. 4. 14.(수)~16.(금) 2박 3일, 2학년 5개 학급 134명, 인솔교사 8명, 숙소 제주 ○○리조트"}
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2"
          />
        </label>
      </section>

      <section className="bg-white border rounded-lg p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold">2. 학교 서식</h2>
        <input
          type="file"
          accept=".hwpx,.docx"
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setAnalysis(null);
          }}
          className="block w-full text-sm file:mr-3 file:h-10 file:px-4 file:rounded-md file:border-0 file:bg-gray-100"
        />
        <Button onClick={analyze} disabled={busy !== null} className="w-full sm:w-auto">
          {busy === "analyze" ? "칸을 찾고 값을 고르는 중… (최대 1분)" : "AI로 칸 채우기"}
        </Button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </section>

      {analysis && (
        <section className="bg-white border rounded-lg p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <h2 className="font-semibold">
              3. 확인 — 칸 {analysis.segments.length}개 중 {analysis.suggestions.length}개 제안
            </h2>
            <Button onClick={fill} disabled={busy !== null || checkedCount === 0} className="w-full sm:w-auto">
              {busy === "fill" ? "만드는 중…" : `${checkedCount}칸 반영해 문서 받기`}
            </Button>
          </div>

          {analysis.reviews.length > 0 && (
            <div className="rounded-md bg-amber-50 border border-amber-200 p-3 text-sm space-y-1">
              <p className="font-medium text-amber-900">확인이 필요한 칸 (자동으로 바꾸지 않았습니다)</p>
              {analysis.reviews.map((r) => {
                const s = byId.get(r.id);
                return (
                  <p key={r.id} className="text-amber-900 break-keep">
                    {s ? `${s.where} ${nameOf(s)} "${s.value}"` : r.id} — {r.reason}
                  </p>
                );
              })}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[720px]">
              <thead>
                <tr className="text-left text-gray-500 border-b">
                  <th className="py-2 w-8"></th>
                  <th className="py-2">칸</th>
                  <th className="py-2">원래 값</th>
                  <th className="py-2 w-[38%]">새 값</th>
                  <th className="py-2">근거</th>
                </tr>
              </thead>
              <tbody>
                {analysis.suggestions.map((sg) => {
                  const s = byId.get(sg.id);
                  const row = rows[sg.id];
                  if (!s || !row) return null;
                  return (
                    <tr key={sg.id} className="border-b align-top">
                      <td className="py-2">
                        <input
                          type="checkbox"
                          checked={row.checked}
                          onChange={(e) => setRows({ ...rows, [sg.id]: { ...row, checked: e.target.checked } })}
                          aria-label="반영"
                        />
                      </td>
                      <td className="py-2 pr-2 break-keep">
                        <div className="font-medium">{nameOf(s)}</div>
                        <div className="text-xs text-gray-500">{[s.section, s.where].filter(Boolean).join(" · ")}</div>
                      </td>
                      <td className="py-2 pr-2 text-gray-500 break-keep">{s.value || "(빈칸)"}</td>
                      <td className="py-2 pr-2">
                        <textarea
                          value={row.value}
                          onChange={(e) => setRows({ ...rows, [sg.id]: { ...row, value: e.target.value } })}
                          rows={Math.min(5, Math.max(row.value.split("\n").length, Math.ceil(row.value.length / 22)))}
                          className="w-full rounded-md border border-gray-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-2 text-xs text-gray-500 break-keep">{sg.basis}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <details>
            <summary className="cursor-pointer text-sm text-gray-700">그 밖의 칸 {others.length}개 직접 채우기</summary>
            <div className="mt-3 space-y-2">
              {others.map((s) => (
                <label key={s.id} className="grid sm:grid-cols-[220px_1fr] gap-1 sm:gap-3 text-sm items-start">
                  <span className="break-keep">
                    {nameOf(s)}
                    <span className="block text-xs text-gray-500">
                      {s.where} · 현재: {s.value || "(빈칸)"}
                    </span>
                  </span>
                  <input
                    value={extra[s.id] ?? ""}
                    onChange={(e) => setExtra({ ...extra, [s.id]: e.target.value })}
                    className="h-9 rounded-md border border-gray-300 px-2"
                    placeholder="비워 두면 그대로"
                  />
                </label>
              ))}
            </div>
          </details>
        </section>
      )}
    </div>
  );
}
