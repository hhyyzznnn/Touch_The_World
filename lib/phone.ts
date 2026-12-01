/**
 * 전화번호 — 문의 폼·번호만 남기기·AI 상담이 같은 기준을 쓴다 (2026-12-01).
 * 예전엔 서버가 010 번호만 받아, 선생님이 학교 대표번호(02·031·070 등)를 적으면 문의가 거절됐다.
 * 문의를 잃지 않는 것이 우선이라, 모양을 모르는 번호도 자릿수만 맞으면 적은 그대로 받는다.
 */
const PATTERNS: [RegExp, number[]][] = [
  [/^02\d{7}$/, [2, 3, 4]],
  [/^02\d{8}$/, [2, 4, 4]],
  [/^1[568]\d{6}$/, [4, 4]], // 1588·1600·1800 등 대표번호
  [/^050\d{8}$/, [4, 3, 4]],
  [/^050\d{9}$/, [4, 4, 4]],
  [/^0\d{9}$/, [3, 3, 4]],
  [/^0\d{10}$/, [3, 4, 4]],
];

export function phoneDigits(value: string): string {
  const digits = value.replace(/\D/g, "");
  return /^\+?\s*82/.test(value.trim()) && digits.startsWith("82") ? `0${digits.slice(2).replace(/^0/, "")}` : digits;
}

/** 알아볼 수 있는 번호면 하이픈을 넣고, 아니면 null */
export function formatKnownPhone(value: string): string | null {
  const digits = phoneDigits(value);
  const hit = PATTERNS.find(([re]) => re.test(digits));
  if (!hit) return null;
  let i = 0;
  return hit[1].map((n) => digits.slice(i, (i += n))).join("-");
}

/** 문의에 저장할 번호. 연락할 수 없는 길이면 null */
export function normalizeInquiryPhone(value: string): string | null {
  const known = formatKnownPhone(value);
  if (known) return known;
  const length = phoneDigits(value).length;
  return length >= 8 && length <= 15 ? value.trim().replace(/\s+/g, " ").slice(0, 30) : null;
}

/** 입력하는 동안의 하이픈 */
export function formatPhoneInput(value: string): string {
  if (/^\s*\+/.test(value)) return value.replace(/[^\d+\-\s]/g, "").slice(0, 20);
  const digits = value.replace(/\D/g, "").slice(0, 12);
  const known = formatKnownPhone(digits);
  if (known) return known;
  const head = digits.startsWith("02") ? 2 : /^1[568]/.test(digits) || digits.startsWith("050") ? 4 : 3;
  if (digits.length <= head) return digits;
  const rest = digits.slice(head);
  if (head === 4 && digits.startsWith("1")) return `${digits.slice(0, 4)}-${rest}`;
  if (rest.length <= 4) return `${digits.slice(0, head)}-${rest}`;
  return `${digits.slice(0, head)}-${rest.slice(0, rest.length - 4)}-${rest.slice(-4)}`;
}
