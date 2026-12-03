"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

/** 회원 탈퇴 — '탈퇴'를 직접 입력해야 버튼이 열린다 */
export function AccountDeleteSection({ isStaff }: { isStaff: boolean }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function withdraw() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "탈퇴하지 못했습니다. 잠시 후 다시 시도해 주세요.");
      window.location.href = "/?withdrawn=1";
    } catch (e) {
      setError(e instanceof Error ? e.message : "탈퇴하지 못했습니다.");
      setBusy(false);
    }
  }

  return (
    <section className="mt-6 bg-white rounded-lg shadow p-6 sm:p-8">
      <h2 className="text-lg font-medium">회원 탈퇴</h2>
      {isStaff ? (
        <p className="mt-2 text-sm text-text-gray break-keep">관리자 계정은 이 화면에서 탈퇴할 수 없습니다.</p>
      ) : !open ? (
        <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-text-gray break-keep">탈퇴하면 회원 정보와 교사 멤버십 정보가 바로 삭제되며 되돌릴 수 없습니다.</p>
          <Button type="button" variant="outline" onClick={() => setOpen(true)} className="shrink-0">
            탈퇴하기
          </Button>
        </div>
      ) : (
        <div className="mt-3 space-y-3 text-sm">
          <ul className="list-disc space-y-1 pl-5 text-text-gray break-keep">
            <li>회원 정보, 소셜 로그인 연결, 즐겨찾기, 알림 설정, 교사 멤버십 정보가 바로 삭제됩니다.</li>
            <li>남기신 견적 문의·상담 기록은 법에 따라 상담 종료 후 3년간 보관한 뒤 파기하며, 회원 계정과의 연결은 끊깁니다.</li>
            <li>삭제된 정보는 되돌릴 수 없습니다.</li>
          </ul>
          <label className="block">
            <span className="text-text-dark">계속하시려면 아래에 &lsquo;탈퇴&rsquo;를 입력해 주세요.</span>
            <input
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="mt-1 block h-11 w-full max-w-xs rounded-lg border border-gray-300 px-3"
              aria-label="확인 문구"
            />
          </label>
          {error && (
            <p role="alert" className="text-red-700">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>
              취소
            </Button>
            <Button type="button" onClick={withdraw} disabled={busy || confirm.trim() !== "탈퇴"} className="bg-red-700 hover:bg-red-800">
              {busy ? "처리 중…" : "회원 탈퇴"}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
