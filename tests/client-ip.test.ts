import assert from "node:assert/strict";
import test from "node:test";
import { getClientIP } from "@/lib/rate-limit";

test("방문자가 지어낸 cf-connecting-ip로 횟수 제한을 피할 수 없다", () => {
  const req = new Request("https://x.test", { headers: { "cf-connecting-ip": "203.0.113.9", "x-forwarded-for": "198.51.100.1" } });
  assert.equal(getClientIP(req), "198.51.100.1");
});
