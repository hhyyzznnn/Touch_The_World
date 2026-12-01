/**
 * 한국 시간 기준 날짜 경계 (2026-12-01).
 * 운영 서버(Vercel)는 UTC라 setHours(0)·getMonth()를 쓰면 '오늘'이 오전 9시부터, '이번 달'이 1일 오전 9시부터로 계산된다.
 */
const DAY_MS = 24 * 60 * 60 * 1000;

/** 한국 날짜 "YYYY-MM-DD" */
export function kstDate(d: Date = new Date()): string {
  return d.toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
}

/** 한국 날짜의 0시 */
export function kstDayStart(d: Date | string = new Date()): Date {
  return new Date(`${typeof d === "string" ? d : kstDate(d)}T00:00:00+09:00`);
}

/** 한국 날짜의 마지막 순간(23:59:59.999) */
export function kstDayEnd(d: Date | string = new Date()): Date {
  return new Date(kstDayStart(d).getTime() + DAY_MS - 1);
}

/** 이번 달 1일 0시(한국 시간) */
export function kstMonthStart(d: Date = new Date()): Date {
  return kstDayStart(`${kstDate(d).slice(0, 7)}-01`);
}

/** "YYYY-MM"에서 n개월 전 */
export function shiftMonthKey(month: string, diff: number): string {
  const [y, m] = month.split("-").map(Number);
  const index = y * 12 + (m - 1) + diff;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}
