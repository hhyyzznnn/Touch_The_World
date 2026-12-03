import assert from "node:assert/strict";
import test from "node:test";
import { strToU8, unzipSync, zipSync } from "fflate";
import { FormFileError, openForm } from "@/lib/form-fill/document";
import { sanitize } from "@/lib/form-fill/ai";

const HP = 'xmlns:hp="http://www.hancom.co.kr/hwpml/2011/paragraph"';
const p = (text: string, char = "7") =>
  `<hp:p paraPrIDRef="3"><hp:run charPrIDRef="${char}"><hp:t>${text}</hp:t></hp:run><hp:linesegarray><hp:lineseg textpos="0"/></hp:linesegarray></hp:p>`;
const tc = (row: number, col: number, text: string, rows = 1, cols = 1) =>
  `<hp:tc><hp:subList>${text === "" ? '<hp:p paraPrIDRef="4"><hp:run charPrIDRef="9"/></hp:p>' : p(text, "9")}</hp:subList><hp:cellAddr colAddr="${col}" rowAddr="${row}"/><hp:cellSpan colSpan="${cols}" rowSpan="${rows}"/></hp:tc>`;

function hwpx(): Uint8Array {
  const table =
    `<hp:p><hp:run><hp:tbl rowCnt="3" colCnt="3">` +
    `<hp:tr>${tc(0, 0, "구분")}${tc(0, 1, "경 비", 1, 2)}</hp:tr>` +
    `<hp:tr>${tc(1, 0, "학생")}${tc(1, 1, "")}${tc(1, 2, "미정")}</hp:tr>` +
    `<hp:tr>${tc(2, 0, "교사")}${tc(2, 1, "")}${tc(2, 2, "")}</hp:tr>` +
    `</hp:tbl></hp:run></hp:p>`;
  const section = `<?xml version="1.0" encoding="UTF-8" standalone="yes" ?><hs:sec xmlns:hs="http://www.hancom.co.kr/hwpml/2011/section" ${HP}>${p("3. 기간 및 대상")}<hp:p paraPrIDRef="3"><hp:run charPrIDRef="7"><hp:t>    가. 기    간</hp:t></hp:run><hp:run charPrIDRef="8"><hp:t>: 미정</hp:t></hp:run></hp:p>${p("나. 출발일시: ")}${p("오전 10:30 출발 예정입니다")}${table}</hs:sec>`;
  return zipSync({
    mimetype: [strToU8("application/hwp+zip"), { level: 0 }],
    "Contents/header.xml": strToU8("<head/>"),
    "Contents/section0.xml": strToU8(section),
  });
}

function docx(): Uint8Array {
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  const wp = (t: string) => `<w:p><w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
  const cell = (t: string) => `<w:tc>${t ? wp(t) : "<w:p/>"}</w:tc>`;
  const body = `${wp("학 교 명: ")}<w:tbl><w:tr>${cell("구분")}${cell("내용")}</w:tr><w:tr>${cell("인원")}${cell("")}</w:tr></w:tbl>`;
  return zipSync({
    "[Content_Types].xml": strToU8("<Types/>"),
    "word/document.xml": strToU8(`<?xml version="1.0" encoding="UTF-8"?><w:document ${W}><w:body>${body}</w:body></w:document>`),
  });
}

test("한글 서식에서 '항목: 값' 줄과 표 칸을 찾고, 합쳐진 머리글도 항목명으로 붙인다", () => {
  const { format, segments } = openForm(hwpx());
  assert.equal(format, "hwpx");
  const field = segments.find((s) => s.label === "기 간");
  assert.ok(field);
  assert.equal(field.value, "미정");
  assert.equal(field.section, "3. 기간 및 대상");
  assert.ok(segments.some((s) => s.kind === "field" && s.label === "출발일시" && s.value === ""));
  // 시각(10:30)이 든 문장은 항목이 아니다
  assert.ok(!segments.some((s) => s.value.includes("출발 예정")));
  const cell = segments.find((s) => s.kind === "cell" && s.label === "학생" && s.value === "미정");
  assert.equal(cell?.column, "경 비");
});

test("값만 바꾸고 항목명·글자 모양은 그대로 둔다", () => {
  const form = openForm(hwpx());
  const id = (pred: (s: (typeof form.segments)[number]) => boolean) => form.segments.find(pred)!.id;
  const out = form.fill({
    [id((s) => s.label === "기 간")]: "2027. 4. 14.(수) ~ 4. 16.(금)",
    [id((s) => s.label === "출발일시")]: "2027. 4. 14. 08:30",
    [id((s) => s.label === "학생" && s.value === "")]: "134명 <A&B>",
    [id((s) => s.label === "교사" && s.value === "")]: "8명\n(담임 5, 비담임 3)",
  });
  const again = openForm(out).segments;
  assert.equal(again.find((s) => s.label === "기 간")?.value, "2027. 4. 14.(수) ~ 4. 16.(금)");
  assert.equal(again.find((s) => s.label === "출발일시")?.value, "2027. 4. 14. 08:30");
  assert.ok(again.some((s) => s.value === "134명 <A&B>"));
  assert.ok(again.some((s) => s.value === "8명 / (담임 5, 비담임 3)"));

  const xml = new TextDecoder().decode(unzipSync(out)["Contents/section0.xml"]);
  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8" standalone="yes" \?>/);
  assert.match(xml, /<hp:run charPrIDRef="7"><hp:t> {4}가\. 기 {4}간<\/hp:t><\/hp:run><hp:run charPrIDRef="8"><hp:t>: 2027/);
  assert.match(xml, /134명 &lt;A&amp;B&gt;/);
  assert.equal(new TextDecoder().decode(unzipSync(out).mimetype), "application/hwp+zip");
});

test("워드 서식도 같은 방식으로 채운다", () => {
  const form = openForm(docx());
  assert.equal(form.format, "docx");
  const school = form.segments.find((s) => s.label === "학 교 명")!;
  const count = form.segments.find((s) => s.label === "인원" && s.column === "내용")!;
  const out = form.fill({ [school.id]: "가상중학교", [count.id]: "134명" });
  const xml = new TextDecoder().decode(unzipSync(out)["word/document.xml"]);
  assert.match(xml, /<w:b\/><\/w:rPr><w:t xml:space="preserve">학 교 명: 가상중학교<\/w:t>/);
  assert.match(xml, /<w:t xml:space="preserve">134명<\/w:t>/);
});

test("한글(.hwp) 파일·외부 정의가 든 문서·이상한 파일은 거절한다", () => {
  assert.throws(() => openForm(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0, 0])), FormFileError);
  const evil = zipSync({ "word/document.xml": strToU8('<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a "b">]><x/>') });
  assert.throws(() => openForm(evil), FormFileError);
  assert.throws(() => openForm(zipSync({ "a.txt": strToU8("x") })), FormFileError);
});

test("AI 답에서 없는 칸·그대로인 값·중복은 버린다", () => {
  const segments = openForm(hwpx()).segments;
  const period = segments.find((s) => s.label === "기 간")!;
  const start = segments.find((s) => s.label === "출발일시")!;
  const r = sanitize(
    JSON.stringify({
      suggestions: [
        { id: period.id, value: "2027. 4. 14.", basis: "출발일" },
        { id: period.id, value: "중복", basis: "" },
        { id: "s999", value: "없는 칸", basis: "" },
        { id: start.id, value: "", basis: "" },
      ],
      reviews: [{ id: period.id, reason: "이미 제안함" }, { id: start.id, reason: "출발 시각 확인 필요" }],
    }),
    segments,
  );
  assert.deepEqual(r.suggestions.map((s) => s.value), ["2027. 4. 14."]);
  assert.deepEqual(r.reviews.map((s) => s.reason), ["출발 시각 확인 필요"]);
});

test("AI 실패 중 비용이 나가기 전 실패만 사용 횟수를 돌려준다", async () => {
  const { default: OpenAI } = await import("openai");
  const { failedBeforeWork } = await import("@/lib/form-fill/ai");
  assert.equal(failedBeforeWork(new Error("OPENAI_API_KEY가 설정되지 않았습니다.")), true);
  assert.equal(failedBeforeWork(new OpenAI.AuthenticationError(401, undefined, "bad key", new Headers())), true);
  assert.equal(failedBeforeWork(new OpenAI.InternalServerError(500, undefined, "boom", new Headers())), false);
  assert.equal(failedBeforeWork(new OpenAI.APIConnectionTimeoutError()), false);
  assert.equal(failedBeforeWork(new Error("AI 응답을 읽지 못했습니다. 다시 시도해 주세요.")), false);
});
