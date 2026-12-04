"use client";

import { useState, useEffect } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { Inquiry, InquiryStatus } from "@/types";
import { INQUIRY_STATUS_VALUES, getInquiryStatusMeta, isValidInquiryStatus } from "@/lib/inquiry-status";
import { useToast } from "@/components/ui/toast";

interface InquiryDetailModalProps {
  inquiry: (Omit<Inquiry, "status"> & { status: string }) | null;
  isOpen: boolean;
  onClose: () => void;
  onStatusUpdate?: (inquiry: Omit<Inquiry, "status"> & { status: string }) => void;
}

export function InquiryDetailModal({
  inquiry,
  isOpen,
  onClose,
  onStatusUpdate,
}: InquiryDetailModalProps) {
  const toast = useToast();
  const [status, setStatus] = useState<InquiryStatus>(
    inquiry?.status && isValidInquiryStatus(inquiry.status) ? inquiry.status : "pending"
  );
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    if (inquiry) {
      setStatus(isValidInquiryStatus(inquiry.status) ? inquiry.status : "pending");
    }
  }, [inquiry]);

  if (!isOpen || !inquiry) return null;

  const handleStatusChange = async (newStatus: InquiryStatus) => {
    setIsUpdating(true);
    try {
      const response = await fetch(`/api/admin/inquiries/${inquiry.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: newStatus }),
      });

      if (response.ok) {
        setStatus(newStatus);
        if (onStatusUpdate) {
          onStatusUpdate({ ...inquiry, status: newStatus });
        }
        toast.success("상태가 변경되었습니다.");
      } else {
        toast.error("상태 변경에 실패했습니다.");
      }
    } catch (error) {
      console.error("Status update error:", error);
      toast.error("상태 변경에 실패했습니다.");
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold">문의 상세</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-500">접수 일시</label>
              <p className="mt-1 text-sm text-gray-900">
                {format(new Date(inquiry.createdAt), "yyyy.MM.dd HH:mm")}
              </p>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-500">상태</label>
              <div className="mt-1 flex items-center gap-3">
                <select
                  value={status}
                  onChange={(e) => handleStatusChange(e.target.value as InquiryStatus)}
                  disabled={isUpdating}
                  className="h-9 rounded border border-gray-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green-primary"
                >
                  {INQUIRY_STATUS_VALUES.map((value) => (
                    <option key={value} value={value}>
                      {getInquiryStatusMeta(value).label}
                    </option>
                  ))}
                </select>
                {isUpdating && (
                  <span className="text-xs text-gray-500">업데이트 중...</span>
                )}
              </div>
            </div>
          </div>

          <div>
            <label className="text-sm font-medium text-gray-500">학교명</label>
            <p className="mt-1 text-sm text-gray-900">{inquiry.schoolName}</p>
          </div>

          <div>
            <label className="text-sm font-medium text-gray-500">담당자</label>
            <p className="mt-1 text-sm text-gray-900">{inquiry.contact}</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-500">전화번호</label>
              <p className="mt-1 text-sm text-gray-900">{inquiry.phone || "미입력"}</p>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-500">이메일</label>
              <p className="mt-1 text-sm text-gray-900">
                {inquiry.email ? (
                  <a
                    href={`mailto:${inquiry.email}`}
                    className="text-brand-green-primary hover:underline"
                  >
                    {inquiry.email}
                  </a>
                ) : (
                  "미입력"
                )}
              </p>
            </div>
          </div>

          {/* 프로그램 정보 */}
          {(inquiry.destination || inquiry.schoolLevel || inquiry.expectedDate || inquiry.participantCount || inquiry.accommodation || inquiry.purpose || inquiry.hasInstructor !== null || inquiry.preferredTransport || inquiry.mealPreference || inquiry.estimatedBudget) && (
            <div className="border-t pt-6 space-y-4">
              <h3 className="text-lg font-medium text-gray-900">프로그램 정보</h3>

              <div className="grid grid-cols-2 gap-4">
                {inquiry.destination && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">여행 목적지</label>
                    <p className="mt-1 text-sm text-gray-900">{inquiry.destination}</p>
                  </div>
                )}
                {inquiry.schoolLevel && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">학교급</label>
                    <p className="mt-1 text-sm text-gray-900">{inquiry.schoolLevel}</p>
                  </div>
                )}
                {inquiry.expectedDate && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">예상 일정</label>
                    <p className="mt-1 text-sm text-gray-900">{inquiry.expectedDate}</p>
                  </div>
                )}
                {inquiry.participantCount != null && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">예상 인원</label>
                    <p className="mt-1 text-sm text-gray-900">{inquiry.participantCount}명</p>
                  </div>
                )}
                {inquiry.accommodation && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">숙박 여부</label>
                    <p className="mt-1 text-sm text-gray-900">{inquiry.accommodation}</p>
                  </div>
                )}
                {inquiry.estimatedBudget != null && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">예상 예산</label>
                    <p className="mt-1 text-sm text-gray-900">{inquiry.estimatedBudget.toLocaleString()}원</p>
                  </div>
                )}
              </div>

              {inquiry.purpose && (
                <div>
                  <label className="text-sm font-medium text-gray-500">여행 목적/성격</label>
                  <p className="mt-1 text-sm text-gray-900">{inquiry.purpose}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                {inquiry.hasInstructor !== null && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">인솔자 필요 여부</label>
                    <p className="mt-1 text-sm text-gray-900">{inquiry.hasInstructor ? "필요" : "불필요"}</p>
                  </div>
                )}
                {inquiry.preferredTransport && (
                  <div>
                    <label className="text-sm font-medium text-gray-500">선호 이동수단</label>
                    <p className="mt-1 text-sm text-gray-900">{inquiry.preferredTransport}</p>
                  </div>
                )}
              </div>

              {inquiry.mealPreference && (
                <div>
                  <label className="text-sm font-medium text-gray-500">식사 취향/요구사항</label>
                  <p className="mt-1 text-sm text-gray-900">{inquiry.mealPreference}</p>
                </div>
              )}
            </div>
          )}

          {inquiry.specialRequests && (
            <div>
              <label className="text-sm font-medium text-gray-500">특별 요구사항</label>
              <div className="mt-1 p-4 bg-gray-50 rounded-md">
                <p className="text-sm text-gray-900 whitespace-pre-wrap">{inquiry.specialRequests}</p>
              </div>
            </div>
          )}

          {inquiry.consultingLogId && <ConsultingConversation inquiryId={inquiry.id} />}

          <div>
            <label className="text-sm font-medium text-gray-500">기타 문의 내용</label>
            <div className="mt-1 p-4 bg-gray-50 rounded-md min-h-[80px]">
              <p className="text-sm text-gray-900 whitespace-pre-wrap">
                {inquiry.message || "문의 내용이 없습니다."}
              </p>
            </div>
          </div>
        </div>

        <div className="sticky bottom-0 bg-gray-50 border-t px-6 py-4 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            닫기
          </Button>
        </div>
      </div>
    </div>
  );
}

/** AI 상담 대화 원문 — 자동 요약이 놓친 지역·학년 등을 연락 전에 확인하도록 (2026-12-04) */
function ConsultingConversation({ inquiryId }: { inquiryId: string }) {
  const [state, setState] = useState<
    { status: "loading" } | { status: "error" } | { status: "done"; messages: { role: "user" | "assistant"; content: string }[] }
  >({ status: "loading" });

  useEffect(() => {
    let alive = true;
    fetch(`/api/admin/inquiries/${inquiryId}/conversation`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => alive && setState({ status: "done", messages: d.messages ?? [] }))
      .catch(() => alive && setState({ status: "error" }));
    return () => {
      alive = false;
    };
  }, [inquiryId]);

  return (
    <div>
      <label className="text-sm font-medium text-gray-500">AI 상담 대화</label>
      <div className="mt-1 max-h-96 space-y-2 overflow-y-auto rounded-md bg-gray-50 p-4">
        {state.status === "loading" && <p className="text-sm text-gray-500">불러오는 중…</p>}
        {state.status === "error" && <p className="text-sm text-red-700">대화를 불러오지 못했습니다.</p>}
        {state.status === "done" && state.messages.length === 0 && <p className="text-sm text-gray-500">저장된 대화가 없습니다.</p>}
        {state.status === "done" &&
          state.messages.map((m, i) => (
            <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
              <div
                className={`max-w-[85%] rounded-lg px-3 py-2 text-sm whitespace-pre-wrap break-keep ${
                  m.role === "user" ? "bg-brand-green-primary text-white" : "border border-gray-200 bg-white text-gray-900"
                }`}
              >
                <span className={`mb-0.5 block text-xs font-medium ${m.role === "user" ? "text-white/80" : "text-gray-500"}`}>
                  {m.role === "user" ? "선생님" : "AI 상담"}
                </span>
                {m.content}
              </div>
            </div>
          ))}
      </div>
    </div>
  );
}
