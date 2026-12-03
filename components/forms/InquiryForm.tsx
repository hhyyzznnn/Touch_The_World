"use client";

import Link from "next/link";

import { useState, useRef, useEffect, type FocusEvent } from "react";
import { FormProvider, useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { ErrorMessage } from "@/components/ErrorMessage";
import { useToast } from "@/components/ui/toast";
import { inquirySchema, type InquiryFormData } from "@/lib/inquiry-schema";
import { CheckCircle2, Bookmark, ExternalLink, History, X } from "lucide-react";
import { trackEvent, trackLeaveEvent, clarityTag, GA_EVENTS } from "@/lib/gtag";
import { classifyTouch } from "@/lib/attribution";
import { readAttribution } from "@/components/tracking/AttributionCapture";
import { BasicInfoSection } from "./inquiry/BasicInfoSection";
import { ScheduleSection } from "./inquiry/ScheduleSection";
import { TravelSection } from "./inquiry/TravelSection";
import { LodgingSection } from "./inquiry/LodgingSection";
import { ProgramSection } from "./inquiry/ProgramSection";
import { SafetySection } from "./inquiry/SafetySection";
import { ContactOptions } from "./inquiry/ContactOptions";
import { CallbackRequest } from "./inquiry/CallbackRequest";
import { TripCostEstimator, type CostSelection } from "./inquiry/TripCostEstimator";
import { DESTINATION_TO_FORM, manwon, type CostTable } from "@/lib/trip-cost";
import { clearDraft, readDraft, writeDraft, type InquiryDraft } from "./inquiry/draft";
import { formatPhoneNumber, type InquiryMode } from "./inquiry/shared";

interface InquiryPresets {
  programRef?: string;
  /** 참고 프로그램 글 주소 — 서버가 실제로 있는 글인지 확인한 경우에만 들어온다 */
  programHref?: string;
  destination?: string;
  schoolLevel?: string;
  purpose?: string;
}

export function InquiryForm({
  initialMode,
  presets,
  kakaoUrl = null,
  costTable = null,
}: {
  initialMode: InquiryMode;
  presets?: InquiryPresets;
  kakaoUrl?: string | null;
  costTable?: CostTable | null;
}) {
  const toast = useToast();
  const [mode, setMode] = useState<InquiryMode>(initialMode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [consentError, setConsentError] = useState(false);
  const consentRef = useRef<HTMLInputElement>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitResult, setSubmitResult] = useState<{
    inquiryNumber?: string;
    expectedReply?: string;
  } | null>(null);

  const [pendingDraft, setPendingDraft] = useState<InquiryDraft | null>(null);
  // 폼에 처음 손댄 순간 한 번만 보낸다 — inquiry_submit과 비교하면 작성 도중 이탈한 비율이 나온다.
  const startTrackedRef = useRef(false);
  // 마지막으로 손댄 칸 — 작성하다 제출 없이 떠나면 inquiry_abandon { field, inquiry_mode } (2026-11-27)
  const lastFieldRef = useRef<string>("");
  const submittedRef = useRef(false);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const handleFormFocus = (e: FocusEvent<HTMLFormElement>) => {
    const t = e.target as unknown as HTMLInputElement;
    if (t?.name || t?.id) lastFieldRef.current = t.name || t.id;
    if (startTrackedRef.current) return;
    startTrackedRef.current = true;
    trackEvent(GA_EVENTS.INQUIRY_START, { inquiry_mode: mode });
    clarityTag("inquiry", "started");
  };
  useEffect(() => {
    let sent = false;
    const send = () => {
      if (sent || !startTrackedRef.current || submittedRef.current) return;
      sent = true;
      trackLeaveEvent(GA_EVENTS.INQUIRY_ABANDON, { field: lastFieldRef.current || "(none)", inquiry_mode: modeRef.current });
      clarityTag("inquiry", "abandoned");
    };
    const onHide = () => document.visibilityState === "hidden" && send();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      send();
    };
  }, []);

  const form = useForm<InquiryFormData>({
    resolver: zodResolver(inquirySchema),
    defaultValues: {
      destination: presets?.destination ?? "",
      schoolLevel: presets?.schoolLevel ?? "",
      purpose: presets?.purpose ?? "",
      message: presets?.programRef
        ? `'${presets.programRef}' 카드뉴스를 보고 문의드립니다.\n\n`
        : "",
    },
  });
  const { handleSubmit, reset, watch } = form;

  // '예상 비용 먼저 보기'에서 고른 조건을 빠른 문의에 채우고 양식으로 이동
  const applyCostSelection = ({ destination, lengthLabel, range }: CostSelection) => {
    const formDestination = DESTINATION_TO_FORM[destination];
    if (formDestination) form.setValue("destination", formDestination, { shouldDirty: true });
    const line = `예상 비용(${destination}${lengthLabel ? ` ${lengthLabel}` : ""}, 1인당 약 ${manwon(range.low)}~${manwon(range.high)} 원)을 보고 문의드립니다.`;
    const current = form.getValues("message") ?? "";
    if (!current.includes("예상 비용(")) form.setValue("message", current ? `${line}\n${current}` : `${line}\n\n`, { shouldDirty: true });
    setMode("quick");
    document.getElementById("inquiry-form-start")?.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => document.getElementById("schoolName")?.focus({ preventScroll: true }), 400);
  };

  // 이전에 작성하다 만 문의가 있으면 배너로 복구 제안
  useEffect(() => {
    const draft = readDraft();
    if (draft) setPendingDraft(draft);
  }, []);

  // 입력값이 바뀔 때마다 디바운스하여 임시저장 (성공 제출 전까지)
  const draftSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (isSuccess) return;
    const subscription = watch((values) => {
      if (draftSaveTimerRef.current) clearTimeout(draftSaveTimerRef.current);
      draftSaveTimerRef.current = setTimeout(() => {
        const hasContent = Object.values(values).some((v) =>
          typeof v === "string" ? v.trim().length > 0 : v !== undefined && v !== null
        );
        if (hasContent) {
          writeDraft({ mode, data: values as Partial<InquiryFormData>, savedAt: Date.now() });
        }
      }, 800);
    });
    return () => {
      subscription.unsubscribe();
      if (draftSaveTimerRef.current) clearTimeout(draftSaveTimerRef.current);
    };
  }, [watch, mode, isSuccess]);

  const applyDraft = (draft: InquiryDraft) => {
    reset(draft.data);
    setMode(draft.mode);
    setPendingDraft(null);
    // 이어서 쓸 내용이 접힌 칸에 있으면 펼쳐 둔다
    setTimeout(() => {
      document.querySelectorAll<HTMLDetailsElement>("form details").forEach((d) => {
        const filled = [...d.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select")].some((el) => el.value);
        if (filled) d.open = true;
      });
    }, 0);
  };

  const dismissDraft = () => {
    clearDraft();
    setPendingDraft(null);
  };

  const onSubmit = async (data: InquiryFormData) => {
    if (!privacyConsent) {
      // 폼 맨 위 오류는 긴 상세 문의에서 안 보이므로 동의 칸 바로 아래에 알리고 칸으로 이동한다
      setConsentError(true);
      consentRef.current?.focus();
      consentRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const attribution = readAttribution();
      const payload = {
        ...data,
        attribution,
        phone: typeof data.phone === "string" ? formatPhoneNumber(data.phone) : data.phone,
        estimatedBudget:
          typeof data.estimatedBudget === "number" ? data.estimatedBudget : undefined,
      };
      const response = await fetch("/api/inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        const result = await response.json();
        setSubmitResult({
          inquiryNumber: result?.inquiryNumber,
          expectedReply: result?.expectedReply,
        });
        setIsSuccess(true);
        submittedRef.current = true;
        clarityTag("inquiry", "submitted");
        reset();
        clearDraft();
        toast.success("문의가 접수되었습니다.");
        trackEvent(GA_EVENTS.INQUIRY_SUBMIT, {
          school_level: data.schoolLevel,
          inquiry_mode: mode,
          first_channel: classifyTouch(attribution?.first),
        });
      } else {
        const errData = await response.json().catch(() => ({}));
        const message =
          typeof errData.error === "string" && errData.error.trim()
            ? errData.error
            : "문의 등록에 실패했습니다. 다시 시도해주세요.";
        setSubmitError(message);
        toast.error(message);
        trackEvent(GA_EVENTS.INQUIRY_ERROR, { inquiry_mode: mode, status: response.status, reason: message.slice(0, 100) });
      }
    } catch {
      const message = "문의 등록에 실패했습니다. 다시 시도해주세요.";
      setSubmitError(message);
      toast.error(message);
      trackEvent(GA_EVENTS.INQUIRY_ERROR, { inquiry_mode: mode, status: "network" });
    } finally {
      setIsSubmitting(false);
    }
  };

  // 오류 문구가 붙지 않는 항목에서 검증이 막혀도 "눌러도 반응 없음"이 되지 않도록 항상 알린다.
  // 어느 칸 때문에 막혔는지(칸 이름만, 입력값은 보내지 않음)를 남겨 제출 실패 원인을 추적한다.
  const onInvalid = (errors: FieldErrors<InquiryFormData>) => {
    trackEvent(GA_EVENTS.INQUIRY_INVALID, { inquiry_mode: mode, fields: Object.keys(errors).join(",").slice(0, 100) });
    toast.error("입력 내용을 다시 확인해주세요.");
    // 오류 문구가 그려진 뒤 첫 오류 칸으로 이동 (접힌 칸의 오류는 BasicInfoSection이 펼쳐 준다)
    setTimeout(() => {
      document.querySelector("form .text-red-500.text-sm")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 100);
  };

  if (isSuccess) {
    return (
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-2xl mx-auto text-center">
          <div className="mb-6">
            <div className="flex justify-center mb-4">
              <CheckCircle2 className="w-16 h-16 text-brand-green-primary" />
            </div>
            <h1 className="text-3xl font-medium mb-4">문의가 접수되었습니다</h1>
            <p className="text-gray-600 mb-8">빠른 시일 내에 연락드리겠습니다.</p>
            {submitResult?.inquiryNumber && (
              <div className="mb-6 rounded-lg border border-gray-200 bg-gray-50 p-4 text-left text-sm">
                <p className="font-medium text-text-dark">
                  접수번호: {submitResult.inquiryNumber}
                </p>
                <p className="mt-1 text-gray-600">
                  {submitResult.expectedReply || "1영업일 안에 담당자가 연락드립니다"}
                </p>
                <a
                  href={`/inquiry/status?number=${encodeURIComponent(submitResult.inquiryNumber)}`}
                  className="mt-2 inline-block font-medium text-brand-green-primary underline"
                >
                  진행 상황 조회하기
                </a>
              </div>
            )}
            <Button
              onClick={() => {
                setIsSuccess(false);
                setSubmitResult(null);
              }}
              className="bg-brand-green-primary hover:bg-brand-green-primary/90 text-white"
            >
              새 문의하기
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="max-w-2xl mx-auto">
        <ContactOptions
          kakaoUrl={kakaoUrl}
          onQuickInquiry={() => {
            setMode("quick");
            document.getElementById("inquiry-form-start")?.scrollIntoView({ behavior: "smooth", block: "start" });
            setTimeout(() => document.getElementById("schoolName")?.focus({ preventScroll: true }), 400);
          }}
        />

        {costTable && <TripCostEstimator table={costTable} onApplyAction={applyCostSelection} />}

        <CallbackRequest context={presets?.programRef ? `참고 프로그램: ${presets.programRef}` : undefined} />

        {/* 임시저장 복구 배너 */}
        {pendingDraft && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5">
            <History className="mt-0.5 w-4 h-4 text-amber-600 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-text-dark">
                작성 중이던 문의 내용이 있습니다
              </p>
              <p className="mt-0.5 text-xs text-text-gray">이어서 작성하시겠어요?</p>
              <div className="mt-2.5 flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => applyDraft(pendingDraft)}
                  className="bg-brand-green-primary hover:bg-brand-green-primary/90 text-white h-8 px-3 text-xs"
                >
                  이어서 작성하기
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={dismissDraft}
                  className="h-8 px-3 text-xs"
                >
                  새로 작성
                </Button>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissDraft}
              aria-label="닫기"
              className="text-text-gray hover:text-text-dark"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* 참고 프로그램 배너 */}
        {/* Clarity 기록상 이 표시를 눌러 보던 글로 돌아가려는 클릭이 반복돼(2026-11-26 등) 글 링크로 만든다.
            쓰던 내용이 남도록 새 탭으로 연다 */}
        {presets?.programRef && (() => {
          const body = (
            <>
              <Bookmark className="mt-0.5 w-4 h-4 text-brand-green-primary flex-shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-green-primary">
                  참고 프로그램
                </p>
                <p className="mt-0.5 text-sm font-medium text-text-dark leading-snug">
                  {presets.programRef}
                </p>
              </div>
              {presets.programHref && (
                <span className="mt-0.5 flex flex-shrink-0 items-center gap-1 text-xs font-semibold text-brand-green-primary">
                  다시 보기
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                </span>
              )}
            </>
          );
          const box = "mb-6 flex items-start gap-3 rounded-xl border border-brand-green-primary/25 bg-brand-green-primary/10 px-4 py-3.5";
          return presets.programHref ? (
            <a
              href={presets.programHref}
              target="_blank"
              rel="noopener"
              onClick={() => trackEvent("inquiry_program_ref_click", { inquiry_mode: mode })}
              className={`${box} transition-colors hover:bg-brand-green-primary/15`}
              aria-label={`참고 프로그램 '${presets.programRef}' 글 새 창에서 다시 보기`}
            >
              {body}
            </a>
          ) : (
            <div className={box}>{body}</div>
          );
        })()}

        {/* 모드 탭 */}
        <div id="inquiry-form-start" className="mb-8 scroll-mt-24">
          <div className="flex rounded-xl border border-gray-200 overflow-hidden">
            <button
              type="button"
              onClick={() => setMode("quick")}
              className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
                mode === "quick"
                  ? "bg-brand-green-primary text-white"
                  : "bg-white text-text-gray hover:bg-gray-50"
              }`}
            >
              빠른 문의
              <span className={`block text-xs font-normal mt-0.5 ${mode === "quick" ? "text-white/80" : "text-text-gray/70"}`}>
                이름·연락처만으로 간단하게
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMode("detailed")}
              className={`flex-1 px-4 py-3 text-sm font-medium transition-colors border-l border-gray-200 ${
                mode === "detailed"
                  ? "bg-brand-green-primary text-white"
                  : "bg-white text-text-gray hover:bg-gray-50"
              }`}
            >
              상세 문의
              <span className={`block text-xs font-normal mt-0.5 ${mode === "detailed" ? "text-white/80" : "text-text-gray/70"}`}>
                6개 항목 · 견적 정확도 향상
              </span>
            </button>
          </div>
        </div>

        {submitError && (
          <ErrorMessage
            className="mb-6"
            message={submitError}
            onDismiss={() => setSubmitError(null)}
          />
        )}

        <FormProvider {...form}>
          {/* noValidate: 브라우저 자체 검사(type="email" 등)가 먼저 막으면 접힌 칸에서는 안내조차 안 보여 "눌러도 반응 없음"이 된다 — 검사는 zod로만 */}
          <form noValidate onSubmit={handleSubmit(onSubmit, onInvalid)} onFocusCapture={handleFormFocus} className="space-y-10">
            <BasicInfoSection mode={mode} />

            {mode === "detailed" && (
              <>
                <ScheduleSection />
                <TravelSection />
                <LodgingSection />
                <ProgramSection />
                <SafetySection />
              </>
            )}

            <div>
              <label className={`flex items-start gap-3 rounded-lg border p-3 text-sm text-text-dark ${consentError ? "border-red-300 bg-red-50" : "border-gray-200 bg-gray-50"}`}>
                <input
                  ref={consentRef}
                  type="checkbox"
                  checked={privacyConsent}
                  onChange={(e) => {
                    setPrivacyConsent(e.target.checked);
                    if (e.target.checked) setConsentError(false);
                  }}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-brand-green-primary"
                  aria-required="true"
                  aria-invalid={consentError}
                  aria-describedby={consentError ? "consent-error" : undefined}
                />
                <span className="break-keep">
                  (필수) 개인정보 수집·이용 동의
                  <span className="mt-0.5 block text-xs leading-relaxed text-text-gray">
                    수집 항목: 학교명, 담당자 이름·연락처·이메일, 직책·학교 주소·여행 조건(적은 경우) · 목적: 문의 답변, 일정·견적 안내 · 보유 기간: 상담 종료 후 3년 ·{" "}
                    <Link href="/privacy" target="_blank" className="underline underline-offset-2">개인정보 처리방침</Link>
                  </span>
                </span>
              </label>
              {consentError && (
                <p id="consent-error" className="mt-2 text-sm text-red-700">
                  개인정보 수집·이용에 동의해 주세요.
                </p>
              )}
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={isSubmitting}
              className="w-full bg-brand-green-primary hover:bg-brand-green-primary/90 text-white"
            >
              {isSubmitting ? "제출 중..." : "문의하기"}
            </Button>

          </form>
        </FormProvider>
      </div>
    </div>
  );
}
