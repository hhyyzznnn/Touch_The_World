/** 문의 한 건과 연결된 AI 상담 요약을 서식 작성용 자료 글로 만든다 */
import type { Inquiry } from "@prisma/client";

const kst = (d: Date | null | undefined) =>
  d ? d.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul", year: "numeric", month: "long", day: "numeric", weekday: "short" }) : null;

const yesNo = (v: boolean | null | undefined, yes: string, no: string) => (v == null ? null : v ? yes : no);

export function inquiryToSource(inquiry: Inquiry, consultingSummary?: string | null): string {
  const rows: [string, unknown][] = [
    ["학교", inquiry.schoolName],
    ["학교급", inquiry.schoolLevel],
    ["담당 선생님", inquiry.contact],
    ["직책", inquiry.position],
    ["학교 주소", inquiry.schoolAddress],
    ["출발일", kst(inquiry.departureDate)],
    ["도착일", kst(inquiry.returnDate)],
    ["희망 일정(문의 원문)", inquiry.expectedDate],
    ["대상 학년", inquiry.targetGrade],
    ["학생 수", inquiry.participantCount != null ? `${inquiry.participantCount}명` : null],
    ["인솔 교사 수", inquiry.instructorCount != null ? `${inquiry.instructorCount}명` : null],
    ["여행 지역", inquiry.destination],
    ["목적", inquiry.purpose],
    ["주 이동수단", inquiry.preferredTransport],
    ["현지 교통", inquiry.localTransport],
    ["인솔자(가이드) 필요", yesNo(inquiry.hasInstructor, "필요", "필요 없음")],
    ["숙박", inquiry.accommodation],
    ["숙박 형태", inquiry.accommodationType],
    ["객실 배정", inquiry.roomAssignment],
    ["식사", inquiry.mealPreference],
    ["특이 식단", inquiry.specialDiet],
    ["필수 방문지", inquiry.requiredSites],
    ["희망 체험", inquiry.experiencePrograms],
    ["자체 행사", inquiry.ownEvents],
    ["시설 요구", inquiry.facilityRequirements],
    ["섭외 대행", inquiry.agentService],
    ["보험", inquiry.insurance],
    ["안전요원", yesNo(inquiry.safetyStaff, "필요", "필요 없음")],
    ["특별 지원 학생", inquiry.specialRequests],
    ["우천 대비", inquiry.rainPlan],
    ["예산", inquiry.estimatedBudget != null ? `${inquiry.estimatedBudget.toLocaleString("ko-KR")}원` : null],
    ["문의 내용", inquiry.message],
    ["AI 상담 요약", consultingSummary],
  ];
  return rows
    .filter(([, v]) => v != null && String(v).trim() !== "")
    .map(([k, v]) => `${k}: ${String(v).trim()}`)
    .join("\n");
}
