/**
 * DB 연결이 잠깐 끊겼을 때 다시 시도할지 판단한다 (2026-12-01).
 * 11/24에 연결 수를 늘린 뒤에도 P1001(접속 실패)·P2024(연결 대기 초과)가 며칠에 몇 건씩 남아 있었다.
 * 이 두 오류는 쿼리가 DB에 도착하기 전에 난 것이라 쓰기도 중복되지 않는다.
 * P1002·P1017은 쿼리가 도착했을 수 있어 읽기만 다시 시도한다.
 */
const NOT_SENT = new Set(["P1001", "P2024"]);
const MAYBE_SENT = new Set(["P1002", "P1017"]);
const READ_OPERATIONS = new Set([
  "findUnique", "findUniqueOrThrow", "findFirst", "findFirstOrThrow", "findMany", "count", "aggregate", "groupBy",
]);

/** 재시도 간격(ms). 배열 길이가 최대 재시도 횟수 */
export const RETRY_DELAYS_MS = [300, 1000, 2000];

export function dbErrorCode(error: unknown): string | null {
  if (!error || typeof error !== "object") return null;
  const e = error as { code?: unknown; errorCode?: unknown; message?: unknown };
  if (typeof e.code === "string" && /^P\d{4}$/.test(e.code)) return e.code;
  if (typeof e.errorCode === "string" && /^P\d{4}$/.test(e.errorCode)) return e.errorCode;
  // 첫 접속 실패(PrismaClientInitializationError)는 코드 없이 문구만 올 때가 있다
  const message = typeof e.message === "string" ? e.message : "";
  if (message.includes("Can't reach database server")) return "P1001";
  if (message.includes("Timed out fetching a new connection from the connection pool")) return "P2024";
  return null;
}

/** attempt: 지금까지 실패한 횟수(1부터) */
export function shouldRetryDb(error: unknown, operation: string, attempt: number): boolean {
  if (attempt > RETRY_DELAYS_MS.length) return false;
  const code = dbErrorCode(error);
  if (!code) return false;
  if (code === "P2024") return attempt === 1; // 대기 시간이 이미 길었으므로 한 번만
  if (NOT_SENT.has(code)) return true;
  return MAYBE_SENT.has(code) && READ_OPERATIONS.has(operation);
}

export async function withDbRetry<T>(
  run: () => Promise<T>,
  operation: string,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await run();
    } catch (error) {
      if (!shouldRetryDb(error, operation, attempt)) throw error;
      await sleep(RETRY_DELAYS_MS[attempt - 1]);
    }
  }
}
