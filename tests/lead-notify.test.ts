import assert from "node:assert/strict";
import test from "node:test";
import { canNotifyCustomer, LEAD_NOTIFY_DAILY_CAP } from "@/lib/lead-notify";

const ok = {
  explicitRequest: true, contactName: "홍길동", contactPhone: "010-0000-0001", typedPhone: "010-0000-0001",
  summary: "요약", samePhoneRecent: 0, sentRecent: 0, ipAllowed: true,
};

test("상담을 접수한 고객 본인이 적은 휴대폰에는 하루 한 번 알림톡을 보낸다", () => {
  assert.equal(canNotifyCustomer(ok), true);
});

test("남의 번호로 메시지를 보내는 데 쓰일 수 있는 경우는 모두 막는다", () => {
  for (const bad of [
    { explicitRequest: false }, // 대화에서 자동으로 뽑은 연락처
    { contactName: "" },
    { typedPhone: undefined }, // AI가 채운 번호
    { typedPhone: "010-9999-9999" },
    { samePhoneRecent: 1 }, // 세션을 바꿔 같은 번호로 반복
    { sentRecent: LEAD_NOTIFY_DAILY_CAP },
    { ipAllowed: false },
    { contactPhone: "02-123-4567", typedPhone: "02-123-4567" },
  ]) assert.equal(canNotifyCustomer({ ...ok, ...bad }), false, JSON.stringify(bad));
});
