/**
 * 학교 서식(HWPX·DOCX)에서 채울 칸을 찾고, 정해진 값으로 바꿔 다시 저장한다 (2026-12-02).
 *
 * 학교가 주는 '빈 문서'는 완전히 비어 있지 않고 작년 계획서나 "미정"이 적힌 양식인 경우가 많다.
 * 그래서 빈칸만 찾지 않고 다음 두 가지를 모두 후보로 뽑는다.
 *  - field: "가. 기    간: 미정"처럼 항목명과 값이 한 줄에 붙은 문단 → 값 부분만 바꾼다
 *  - cell : 표 안의 짧은 칸 → 칸 전체를 바꾸고, 같은 행 첫 칸·같은 열 첫 칸을 항목명으로 함께 넘긴다
 * 무엇을 바꿀지는 AI가 정하고(lib/form-fill/ai.ts), 이 파일은 문서 구조와 서식 보존만 맡는다.
 * 글자 모양은 원래 글자 노드를 그대로 두고 텍스트만 바꿔서 지킨다.
 */
import { unzipSync, zipSync, type Zippable } from "fflate";
import { DOMParser, XMLSerializer } from "@xmldom/xmldom";

export type FormFormat = "hwpx" | "docx";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const MAX_UNZIPPED_BYTES = 60 * 1024 * 1024;
const MAX_ENTRIES = 400;
const MAX_SEGMENTS = 400;
const SHORT_CELL = 80;
const SHORT_VALUE = 80;

export interface Segment {
  id: string;
  kind: "field" | "cell";
  /** field: 항목명 / cell: 같은 행 첫 칸 */
  label: string;
  /** cell: 같은 열 첫 칸(머리글) */
  column?: string;
  /** 앞에 나온 가장 가까운 제목 줄 */
  section?: string;
  /** 표 번호(1부터)와 행·열 — 사람이 확인할 때 쓰는 위치 */
  where: string;
  value: string;
}

export class FormFileError extends Error {}

interface Dialect {
  format: FormFormat;
  ns: string;
  p: string;
  t: string;
  run: string;
  tbl: string;
  tr: string;
  tc: string;
  isContent: (path: string) => boolean;
}

const HWPX: Dialect = {
  format: "hwpx",
  ns: "http://www.hancom.co.kr/hwpml/2011/paragraph",
  p: "p",
  t: "t",
  run: "run",
  tbl: "tbl",
  tr: "tr",
  tc: "tc",
  isContent: (path) => /^Contents\/section\d+\.xml$/.test(path),
};

const DOCX: Dialect = {
  format: "docx",
  ns: "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
  p: "p",
  t: "t",
  run: "r",
  tbl: "tbl",
  tr: "tr",
  tc: "tc",
  isContent: (path) => path === "word/document.xml",
};

type El = Element;
type Txt = Text;

function detect(files: Record<string, Uint8Array>): Dialect {
  if (files["word/document.xml"]) return DOCX;
  if (Object.keys(files).some((f) => HWPX.isContent(f))) return HWPX;
  throw new FormFileError("한글(HWPX)이나 워드(DOCX) 문서가 아닙니다. 한글 파일(.hwp)은 한글에서 '다른 이름으로 저장 → HWPX'로 바꿔 올려 주세요.");
}

function readArchive(buf: Uint8Array): Record<string, Uint8Array> {
  if (buf.byteLength > MAX_UPLOAD_BYTES) throw new FormFileError("파일이 너무 큽니다(8MB 이하).");
  if (buf[0] !== 0x50 || buf[1] !== 0x4b) {
    throw new FormFileError("HWPX·DOCX 파일만 올릴 수 있습니다. 한글 파일(.hwp)은 한글에서 '다른 이름으로 저장 → HWPX'로 바꿔 올려 주세요.");
  }
  let total = 0;
  let count = 0;
  try {
    return unzipSync(buf, {
      filter: (f) => {
        count += 1;
        total += f.originalSize;
        if (count > MAX_ENTRIES || total > MAX_UNZIPPED_BYTES) throw new FormFileError("압축을 푼 크기가 너무 큰 문서입니다.");
        return true;
      },
    });
  } catch (error) {
    if (error instanceof FormFileError) throw error;
    throw new FormFileError("문서를 열 수 없습니다. 파일이 손상되지 않았는지 확인해 주세요.");
  }
}

function parseXml(bytes: Uint8Array): Document {
  const xml = new TextDecoder().decode(bytes);
  if (/<!DOCTYPE/i.test(xml)) throw new FormFileError("지원하지 않는 문서 형식입니다.");
  let failed = false;
  const doc = new DOMParser({
    onError: (level) => {
      if (level !== "warning") failed = true;
    },
  }).parseFromString(xml, "text/xml");
  if (failed || !doc.documentElement) throw new FormFileError("문서 내용을 읽을 수 없습니다.");
  return doc as unknown as Document;
}

const declarationOf = (bytes: Uint8Array) => new TextDecoder().decode(bytes.subarray(0, 200)).match(/^﻿?<\?xml[^>]*\?>/)?.[0];

function serializeXml(doc: Document, original: Uint8Array): Uint8Array {
  let xml = new XMLSerializer().serializeToString(doc as unknown as Parameters<XMLSerializer["serializeToString"]>[0]);
  const decl = declarationOf(original);
  if (decl && !xml.startsWith("<?xml")) xml = `${decl}${/\r?\n/.test(new TextDecoder().decode(original.subarray(0, 300)).slice(decl.length, decl.length + 2)) ? "\n" : ""}${xml}`;
  return new TextEncoder().encode(xml);
}

/* ---------- 문서 구조 ---------- */

const isEl = (n: Node | null): n is El => !!n && n.nodeType === 1;
const is = (n: Node | null, d: Dialect, name: string) => isEl(n) && n.namespaceURI === d.ns && n.localName === name;

function descendants(root: Node, d: Dialect, name: string): El[] {
  const out: El[] = [];
  const walk = (n: Node) => {
    for (let c = n.firstChild; c; c = c.nextSibling) {
      if (is(c, d, name)) out.push(c as El);
      if (isEl(c)) walk(c);
    }
  };
  walk(root);
  return out;
}

function closest(n: Node, d: Dialect, names: string[]): El | null {
  for (let c = n.parentNode; c; c = c.parentNode) if (isEl(c) && c.namespaceURI === d.ns && names.includes(c.localName ?? "")) return c;
  return null;
}

/** 이 문단에 직접 속한 글자 노드(안쪽 표의 글자는 제외) */
function ownTextNodes(p: El, d: Dialect): Txt[] {
  const out: Txt[] = [];
  for (const t of descendants(p, d, d.t)) {
    if (closest(t, d, [d.p]) !== p) continue;
    const walk = (n: Node) => {
      for (let c = n.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) out.push(c as Txt);
        else if (isEl(c)) walk(c);
      }
    };
    walk(t);
  }
  return out;
}

const textOf = (p: El, d: Dialect) => ownTextNodes(p, d).map((t) => t.data).join("");

/** 이 칸에 직접 속한 문단(안쪽 표의 문단은 제외) */
function cellParagraphs(tc: El, d: Dialect): El[] {
  return descendants(tc, d, d.p).filter((p) => closest(p, d, [d.tc]) === tc);
}

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

const FIELD = /^(\s*(?:[가-하]\.|\d{1,2}[.)]|\(\d{1,2}\)|[①-⑳]|[-•◦○·▪■□※])?\s*)([^:：\n]{1,24}?)(\s*[:：]\s*)(.*)$/;

function matchField(text: string): { prefixLength: number; label: string; value: string } | null {
  const m = text.match(FIELD);
  if (!m) return null;
  // 10:30 같은 시각의 쌍점은 항목 구분이 아니다
  if (/\d\s*$/.test(m[2]) && /^\d/.test(m[4])) return null;
  const label = clean(m[2]);
  // 시각(10:30)·문장 속 쌍점은 항목이 아니다
  if (!label || /^\d+$/.test(label) || label.split(" ").length > 5) return null;
  if (clean(m[4]).length > SHORT_VALUE) return null;
  return { prefixLength: m[1].length + m[2].length + m[3].length, label, value: m[4].trimEnd() };
}

/** "3. 기간 및 대상", "Ⅱ. 안전", "가. 숙소 안전" 같은 짧은 제목 줄 */
const isHeading = (text: string) => clean(text).length <= 40 && /^\s*([0-9]{1,2}[.)]|[ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ]|[가-하][.)]|\[|【|<)/.test(text);

interface Located {
  segment: Segment;
  apply: (value: string) => void;
}

interface Cell {
  tc: El;
  row: number;
  col: number;
  rows: number;
  cols: number;
}

/** 합쳐진 칸까지 고려해 (행, 열) 자리를 덮는 칸을 찾는다 */
const covering = (cells: Cell[], r: number, c: number) =>
  cells.find((x) => x.row <= r && r < x.row + x.rows && x.col <= c && c < x.col + x.cols);

function gridOf(tbl: El, d: Dialect) {
  const rows = descendants(tbl, d, d.tr).filter((tr) => closest(tr, d, [d.tbl]) === tbl);
  const cells: Cell[] = [];
  rows.forEach((tr, r) => {
    let col = 0;
    for (let c = tr.firstChild; c; c = c.nextSibling) {
      if (!is(c, d, d.tc)) continue;
      const tc = c as El;
      if (d.format === "hwpx") {
        const addr = descendants(tc, d, "cellAddr")[0];
        const span = descendants(tc, d, "cellSpan")[0];
        cells.push({
          tc,
          row: Number(addr?.getAttribute("rowAddr") ?? r),
          col: Number(addr?.getAttribute("colAddr") ?? col),
          rows: Number(span?.getAttribute("rowSpan") ?? 1),
          cols: Number(span?.getAttribute("colSpan") ?? 1),
        });
      } else {
        const span = Number(descendants(tc, d, "gridSpan")[0]?.getAttribute("w:val") ?? 1);
        const vMerge = descendants(tc, d, "vMerge")[0];
        // 위 칸과 합쳐진 칸(이어지는 부분)은 따로 채우지 않는다
        if (vMerge && vMerge.getAttribute("w:val") !== "restart") {
          const above = [...cells].reverse().find((x) => x.col === col);
          if (above) above.rows += 1;
        } else cells.push({ tc, row: r, col, rows: 1, cols: span });
        col += span;
      }
    }
  });
  return cells;
}

function locate(docs: Document[], d: Dialect): Located[] {
  const out: Located[] = [];
  let section: string | undefined;
  let tableNo = 0;
  const tableNumber = new Map<El, number>();

  for (const doc of docs) {
    for (const p of descendants(doc, d, d.p)) {
      const tc = closest(p, d, [d.tc]);
      const text = textOf(p, d);
      // 표 안의 문단은 표를 만날 때 한꺼번에 처리한다
      if (tc) continue;
      for (const tbl of descendants(p, d, d.tbl).filter((t) => closest(t, d, [d.p]) === p)) handleTable(tbl);
      if (!clean(text)) continue;
      const field = matchField(text);
      if (field) out.push(fieldSegment(p, field, `본문`));
      else if (isHeading(text)) section = clean(text);
    }
  }
  return out;

  function fieldSegment(p: El, field: NonNullable<ReturnType<typeof matchField>>, where: string, extra?: Partial<Segment>): Located {
    const segment: Segment = { id: `s${out.length + 1}`, kind: "field", label: field.label, value: clean(field.value), where, section, ...extra };
    return { segment, apply: (value) => setAfter(p, d, field.prefixLength, value) };
  }

  function handleTable(tbl: El) {
    if (!tableNumber.has(tbl)) tableNumber.set(tbl, ++tableNo);
    const no = tableNumber.get(tbl)!;
    const cells = gridOf(tbl, d);
    const cellText = (tc: El) => cellParagraphs(tc, d).map((p) => clean(textOf(p, d))).filter(Boolean).join(" / ");
    for (const { tc, row, col } of cells) {
      const paragraphs = cellParagraphs(tc, d);
      // 칸 안에 표가 또 있으면 그 표를 먼저 처리한다
      for (const p of paragraphs) for (const inner of descendants(p, d, d.tbl).filter((t) => closest(t, d, [d.p]) === p)) handleTable(inner);
      const whole = cellText(tc);
      const rowHead = col > 0 ? covering(cells, row, 0) : undefined;
      const colHead = row > 0 ? covering(cells, 0, col) : undefined;
      const label = rowHead ? cellText(rowHead.tc) : "";
      const column = colHead ? cellText(colHead.tc) : undefined;
      const where = `표${no} ${row + 1}행 ${col + 1}열`;
      const lines = paragraphs.map((p) => textOf(p, d)).filter((t) => clean(t));
      if (lines.length === 1) {
        const field = matchField(lines[0]);
        if (field) {
          const p = paragraphs.find((x) => clean(textOf(x, d)))!;
          out.push(fieldSegment(p, field, where, { column }));
          continue;
        }
      }
      if (whole.length > SHORT_CELL) continue;
      if (!whole && !label && !column) continue;
      const segment: Segment = { id: `s${out.length + 1}`, kind: "cell", label, column, value: whole, where, section };
      out.push({ segment, apply: (value) => setCell(tc, paragraphs, d, value) });
    }
    section = titleOf(cells, cellText) ?? section;
  }
}

/** 한 줄짜리 표(Ⅰ | 개요 같은 장 제목 상자)는 다음 내용의 제목으로 쓴다 */
function titleOf(cells: Cell[], cellText: (tc: El) => string): string | undefined {
  if (!cells.length || cells.some((c) => c.row > 0)) return undefined;
  const text = cells.map((c) => cellText(c.tc)).filter(Boolean).join(" ");
  return text && text.length <= 40 ? text : undefined;
}

/** DOCX는 본문(body) 바로 아래에 문단과 표가 섞여 있어 순서대로 다시 훑는다 */
function locateDocx(doc: Document): Located[] {
  const d = DOCX;
  const body = descendants(doc, d, "body")[0];
  if (!body) return [];
  // 본문 최상위 순서를 따라 문단과 표를 처리하도록, 문단/표를 감싼 임시 문서처럼 다룬다
  const out: Located[] = [];
  let section: string | undefined;
  let tableNo = 0;
  const visit = (node: El) => {
    if (is(node, d, d.p)) {
      const text = textOf(node, d);
      if (!clean(text)) return;
      const field = matchField(text);
      if (field) {
        const segment: Segment = { id: `s${out.length + 1}`, kind: "field", label: field.label, value: clean(field.value), where: "본문", section };
        out.push({ segment, apply: (v) => setAfter(node, d, field.prefixLength, v) });
      } else if (isHeading(text)) section = clean(text);
      return;
    }
    if (is(node, d, d.tbl)) {
      const no = ++tableNo;
      const cells = gridOf(node, d);
      const cellText = (tc: El) => cellParagraphs(tc, d).map((p) => clean(textOf(p, d))).filter(Boolean).join(" / ");
      for (const { tc, row, col } of cells) {
        const paragraphs = cellParagraphs(tc, d);
        const whole = cellText(tc);
        const rowHead = col > 0 ? covering(cells, row, 0) : undefined;
        const colHead = row > 0 ? covering(cells, 0, col) : undefined;
        const label = rowHead ? cellText(rowHead.tc) : "";
        const column = colHead ? cellText(colHead.tc) : undefined;
        const where = `표${no} ${row + 1}행 ${col + 1}열`;
        const lines = paragraphs.filter((p) => clean(textOf(p, d)));
        if (lines.length === 1) {
          const field = matchField(textOf(lines[0], d));
          if (field) {
            const segment: Segment = { id: `s${out.length + 1}`, kind: "field", label: field.label, value: clean(field.value), where, column, section };
            out.push({ segment, apply: (v) => setAfter(lines[0], d, field.prefixLength, v) });
            continue;
          }
        }
        if (whole.length > SHORT_CELL || (!whole && !label && !column)) continue;
        const segment: Segment = { id: `s${out.length + 1}`, kind: "cell", label, column, value: whole, where, section };
        out.push({ segment, apply: (v) => setCell(tc, paragraphs, d, v) });
      }
      section = titleOf(cells, cellText) ?? section;
      return;
    }
    for (let c = node.firstChild; c; c = c.nextSibling) if (isEl(c)) visit(c);
  };
  for (let c = body.firstChild; c; c = c.nextSibling) if (isEl(c)) visit(c);
  return out;
}

/* ---------- 값 쓰기 ---------- */

function touched(p: El, d: Dialect) {
  // 한글은 줄 배치 정보를 저장해 두는데, 글자가 바뀌면 다시 계산하도록 지운다
  if (d.format === "hwpx") for (const l of descendants(p, d, "linesegarray")) l.parentNode?.removeChild(l);
  if (d.format === "docx") for (const t of descendants(p, d, d.t)) t.setAttributeNS("http://www.w3.org/XML/1998/namespace", "xml:space", "preserve");
}

/** 문단의 offset 글자 뒤를 value로 바꾼다 (앞부분·글자 모양은 그대로) */
function setAfter(p: El, d: Dialect, offset: number, value: string) {
  const nodes = ownTextNodes(p, d);
  let pos = 0;
  let written = false;
  for (const n of nodes) {
    const start = pos;
    const end = pos + n.data.length;
    pos = end;
    if (end <= offset) continue;
    if (!written) {
      n.data = n.data.slice(0, Math.max(0, offset - start)) + value;
      written = true;
    } else n.data = "";
  }
  if (!written) {
    const last = nodes[nodes.length - 1];
    if (last) last.data += value;
    else writeIntoEmpty(p, d, value);
  }
  touched(p, d);
}

function setParagraph(p: El, d: Dialect, value: string) {
  const nodes = ownTextNodes(p, d);
  if (!nodes.length) {
    writeIntoEmpty(p, d, value);
  } else {
    const main = nodes.reduce((a, b) => (b.data.trim().length > a.data.trim().length ? b : a));
    for (const n of nodes) n.data = n === main ? value : "";
  }
  touched(p, d);
}

function writeIntoEmpty(p: El, d: Dialect, value: string) {
  if (!value) return;
  const doc = p.ownerDocument!;
  const prefix = p.prefix ? `${p.prefix}:` : "";
  const runs = Array.from(p.childNodes).filter((c) => is(c, d, d.run)) as El[];
  let run = runs[runs.length - 1];
  if (!run) {
    run = doc.createElementNS(d.ns, `${prefix}${d.run}`);
    if (d.format === "hwpx") run.setAttribute("charPrIDRef", "0");
    else {
      const rPr = descendants(p, d, "pPr")[0] && descendants(descendants(p, d, "pPr")[0], d, "rPr")[0];
      if (rPr) run.appendChild(rPr.cloneNode(true));
    }
    const lineseg = descendants(p, d, "linesegarray")[0];
    if (lineseg && lineseg.parentNode === p) p.insertBefore(run, lineseg);
    else p.appendChild(run);
  }
  const t = doc.createElementNS(d.ns, `${prefix}${d.t}`);
  t.appendChild(doc.createTextNode(value));
  run.appendChild(t);
}

function setCell(tc: El, paragraphs: El[], d: Dialect, value: string) {
  const lines = value.split(/\r?\n/);
  if (!paragraphs.length) return;
  let ps = paragraphs;
  while (ps.length < lines.length) {
    const last = ps[ps.length - 1];
    const copy = last.cloneNode(true) as El;
    last.parentNode!.insertBefore(copy, last.nextSibling);
    ps = [...ps, copy];
  }
  ps.forEach((p, i) => setParagraph(p, d, lines[i] ?? ""));
  void tc;
}

/* ---------- 바깥에 공개하는 함수 ---------- */

export interface OpenedForm {
  format: FormFormat;
  segments: Segment[];
  /** id → 새 값. 바꾼 문서 파일을 돌려준다 */
  fill: (values: Record<string, string>) => Uint8Array;
}

export function openForm(input: Uint8Array): OpenedForm {
  const files = readArchive(input);
  const d = detect(files);
  const paths = Object.keys(files).filter((f) => d.isContent(f)).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const docs = paths.map((f) => parseXml(files[f]));
  const located = (d.format === "docx" ? locateDocx(docs[0]) : locate(docs, d)).slice(0, MAX_SEGMENTS);

  return {
    format: d.format,
    segments: located.map((l) => l.segment),
    fill(values) {
      for (const l of located) {
        const v = values[l.segment.id];
        if (typeof v === "string") l.apply(v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ""));
      }
      const out: Zippable = {};
      for (const [name, data] of Object.entries(files)) {
        const i = paths.indexOf(name);
        const bytes = i >= 0 ? serializeXml(docs[i], data) : data;
        // HWPX·ODF 규칙: mimetype은 압축하지 않는다
        out[name] = [bytes, { level: name === "mimetype" ? 0 : 6 }];
      }
      return zipSync(out);
    },
  };
}
