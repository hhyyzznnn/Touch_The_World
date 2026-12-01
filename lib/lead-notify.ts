/**
 * AI 상담에서 고객에게 나가는 알림톡을 보낼지 판단한다 (2026-12-01).
 * 채팅에는 누구나 남의 번호를 적을 수 있으므로, 접수(관리자 알림)는 폭넓게 받되 고객에게 나가는 메시지는 엄격히 제한한다.
 */
export const LEAD_NOTIFY_DAILY_CAP = 30; // 하루 전체 발송 상한
export const LEAD_NOTIFY_PER_IP = 3; // 같은 IP에서 하루
export const LEAD_NOTIFY_WINDOW_MS = 24 * 60 * 60 * 1000;

export function canNotifyCustomer(input: {
  /** 대화 내용에서 자동으로 뽑은 연락처가 아니라 상담 접수(saveConsultingLog)로 저장했는지 */
  explicitRequest: boolean;
  contactName?: string | null;
  contactPhone?: string | null;
  summary?: string | null;
  /** 고객이 대화에 직접 적은 번호 */
  typedPhone?: string | null;
  /** 최근 24시간 안에 같은 번호로 남긴 다른 상담 수 (세션과 무관) */
  samePhoneRecent: number;
  /** 최근 24시간 전체 알림톡 발송 수 */
  sentRecent: number;
  ipAllowed: boolean;
}): boolean {
  if (!input.explicitRequest || !input.ipAllowed) return false;
  if (!input.contactName?.trim() || !input.summary?.trim()) return false;
  if (!input.contactPhone || !/^01[016789]/.test(input.contactPhone)) return false;
  if (input.typedPhone !== input.contactPhone) return false;
  return input.samePhoneRecent === 0 && input.sentRecent < LEAD_NOTIFY_DAILY_CAP;
}
