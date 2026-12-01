import assert from "node:assert/strict";
import test from "node:test";
import { formatPhoneInput, normalizeInquiryPhone } from "@/lib/phone";
import { validateAndSanitize } from "@/lib/security";

test("학교 대표번호·인터넷전화·대표번호도 문의에 쓸 수 있다", () => {
  const cases: [string, string][] = [
    ["02-123-4567", "02-123-4567"], ["0212345678", "02-1234-5678"], ["031-123-4567", "031-123-4567"],
    ["03212345678", "032-1234-5678"], ["070 1234 5678", "070-1234-5678"], ["15880000", "1588-0000"],
    ["050512345678", "0505-1234-5678"], ["011-123-4567", "011-123-4567"], ["010 0000 0001", "010-0000-0001"],
    ["+82 10-0000-0001", "010-0000-0001"], ["+82 2-123-4567", "02-123-4567"],
  ];
  for (const [input, out] of cases) assert.equal(normalizeInquiryPhone(input), out, input);
});

test("내선처럼 모양이 다른 번호는 적은 그대로 받고, 연락할 수 없는 길이만 막는다", () => {
  assert.equal(normalizeInquiryPhone("031-123-4567 내선 12"), "031-123-4567 내선 12");
  assert.equal(normalizeInquiryPhone("010-12"), null);
  assert.equal(normalizeInquiryPhone("없음"), null);
});

test("입력 중에도 지역번호가 엉뚱하게 끊기지 않는다", () => {
  assert.equal(formatPhoneInput("021234567"), "02-123-4567");
  assert.equal(formatPhoneInput("0212345678"), "02-1234-5678");
  assert.equal(formatPhoneInput("0311234567"), "031-123-4567");
  assert.equal(formatPhoneInput("01000000001"), "010-0000-0001");
  assert.equal(formatPhoneInput("15880000"), "1588-0000");
  // 한 글자씩 쳐도 숫자가 사라지지 않는다
  for (const full of ["0212345678", "0311234567", "01000000001", "15880000", "07012345678"]) {
    let v = "";
    for (const ch of full) v = formatPhoneInput(v + ch);
    assert.equal(v.replace(/\D/g, ""), full);
  }
});

test("주소나 등호가 든 평범한 문의는 통과하고 실제 공격 태그는 막는다", () => {
  for (const ok of ["https://a.kr/?utm_content=1&month=4", "condition=A 안", "3 < 5, 인원>100"]) {
    assert.equal(validateAndSanitize(ok, { allowHtml: false }).valid, true, ok);
  }
  for (const bad of ["<script>alert(1)</script>", "<img src=x onerror=alert(1)>", "<iframe src=x>", "javascript:alert(1)"]) {
    assert.equal(validateAndSanitize(bad, { allowHtml: false }).valid, false, bad);
  }
});

test("여러 줄 문의는 줄바꿈을 남긴다", () => {
  assert.equal(validateAndSanitize("첫 줄 \n 둘째  줄\n\n\n\n셋째", { multiline: true }).sanitized, "첫 줄\n둘째 줄\n\n셋째");
  assert.equal(validateAndSanitize("한  줄\n이름", {}).sanitized, "한 줄 이름");
});
