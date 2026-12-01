import assert from "node:assert/strict";
import test from "node:test";
import { dbErrorCode, withDbRetry } from "@/lib/prisma-retry";

const noSleep = async () => {};
const fails = (code: string, times: number) => {
  let calls = 0;
  return { run: async () => { calls++; if (calls <= times) throw Object.assign(new Error("x"), { code }); return "ok"; }, calls: () => calls };
};

test("접속 실패는 읽기·쓰기 모두 다시 시도한다(쿼리가 DB에 도착하기 전)", async () => {
  for (const op of ["findMany", "create"]) {
    const f = fails("P1001", 2);
    assert.equal(await withDbRetry(f.run, op, noSleep), "ok");
    assert.equal(f.calls(), 3);
  }
});

test("도착했을 수 있는 오류는 읽기만 다시 시도해 쓰기가 두 번 들어가지 않는다", async () => {
  const read = fails("P1017", 1);
  assert.equal(await withDbRetry(read.run, "findFirst", noSleep), "ok");
  const write = fails("P1017", 1);
  await assert.rejects(withDbRetry(write.run, "create", noSleep));
  assert.equal(write.calls(), 1);
});

test("연결 대기 초과는 한 번만, 계속 실패하면 원래 오류를 던지고, 데이터 오류는 재시도하지 않는다", async () => {
  const pool = fails("P2024", 5);
  await assert.rejects(withDbRetry(pool.run, "findMany", noSleep), { code: "P2024" });
  assert.equal(pool.calls(), 2);
  const down = fails("P1001", 99);
  await assert.rejects(withDbRetry(down.run, "findMany", noSleep), { code: "P1001" });
  assert.equal(down.calls(), 4);
  const dup = fails("P2002", 1);
  await assert.rejects(withDbRetry(dup.run, "create", noSleep));
  assert.equal(dup.calls(), 1);
});

test("코드가 없는 첫 접속 오류는 문구로 알아본다", () => {
  assert.equal(dbErrorCode(new Error("Can't reach database server at `x:6543`")), "P1001");
  assert.equal(dbErrorCode(new Error("Timed out fetching a new connection from the connection pool.")), "P2024");
  assert.equal(dbErrorCode(new Error("다른 오류")), null);
});
