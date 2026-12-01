import assert from "node:assert/strict";
import test from "node:test";
import { kstDate, kstDayEnd, kstDayStart, kstMonthStart, shiftMonthKey } from "@/lib/kst";

test("서버 시간대와 관계없이 한국 날짜로 하루와 한 달을 나눈다", () => {
  const at = new Date("2026-11-30T15:30:00Z"); // 한국 12/1 00:30
  assert.equal(kstDate(at), "2026-12-01");
  assert.equal(kstDayStart(at).toISOString(), "2026-11-30T15:00:00.000Z");
  assert.equal(kstDayEnd("2026-12-01").toISOString(), "2026-12-01T14:59:59.999Z");
  assert.equal(kstMonthStart(at).toISOString(), "2026-11-30T15:00:00.000Z");
});

test("월 이동은 해를 넘겨도 맞다", () => {
  assert.equal(shiftMonthKey("2026-01", -1), "2025-12");
  assert.equal(shiftMonthKey("2026-12", -11), "2026-01");
  assert.equal(shiftMonthKey("2026-12", 1), "2027-01");
});
