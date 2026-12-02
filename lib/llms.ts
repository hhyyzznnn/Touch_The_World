/**
 * llms.txt / llms-full.txt — ChatGPT·Perplexity·Gemini 같은 AI 검색이 회사를 정확히 소개하도록 주는 요약 문서 (2026-11-26).
 * 예전엔 public/llms.txt를 손으로 써서 유튜브 주소·최소 인원(20명 ↔ FAQ 5명)이 사이트와 어긋나 있었다.
 * 이제 회사 정보(COMPANY_INFO)·FAQ·카드뉴스 DB에서 만들어, 사이트를 고치면 함께 바뀐다.
 */
import { CompanyNewsType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { COMPANY_INFO, FOUNDED_YEAR, YEARS_OF_EXPERIENCE } from "@/lib/constants";
import { PROGRAM_CATEGORIES } from "@/lib/news-constants";
import { FAQS } from "@/lib/faq-data";
import { isEnded, stripBrandFromTitle } from "@/lib/news-utils";
import { getSiteUrl } from "@/lib/site-url";

type Program = {
  id: string;
  title: string;
  summary: string | null;
  categories: string[];
  hashtags: string[];
  link: string | null;
  endDate: Date | null;
  createdAt: Date;
};

async function loadPrograms(): Promise<Program[]> {
  const rows = await prisma.companyNews.findMany({
    where: { type: CompanyNewsType.PROGRAM_CARD_NEWS },
    orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
    select: { id: true, title: true, summary: true, categories: true, hashtags: true, link: true, endDate: true, createdAt: true },
  });
  return rows.filter((r) => !isEnded(r.endDate));
}

const oneLine = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

function header(site: string): string {
  const c = COMPANY_INFO;
  return [
    `# ${c.englishName} (터치더월드)`,
    "",
    `> ${FOUNDED_YEAR}년부터 ${YEARS_OF_EXPERIENCE}년간 초·중·고등학교와 교육청·지자체를 대상으로 수학여행·체험학습·수련활동·교직원 연수·국내외 교육여행과 일본 유학 프로그램을 기획·운영해 온 교육여행 전문 기업입니다.`,
    "",
    "## 회사 정보",
    "",
    `- 회사명: ${c.name} / ${c.englishName}`,
    `- 설립: ${c.founded} (업력 ${YEARS_OF_EXPERIENCE}년)`,
    `- 대표: ${c.representative}`,
    `- 업종: ${c.businessType}`,
    `- 전화: ${c.phone} (${c.businessHours})`,
    `- 이메일: ${c.email}`,
    `- 주소: ${c.address}`,
    `- 웹사이트: ${site}`,
    "- 수상: 2025 교육여행부문 인천시장상",
    "",
  ].join("\n");
}

function links(site: string): string {
  const c = COMPANY_INFO;
  return [
    "## 주요 페이지",
    "",
    `- [프로그램 전체](${site}/programs): 분야·대상(초·중·고·교직원)·시기별로 고르는 프로그램 카드뉴스`,
    ...PROGRAM_CATEGORIES.map((cat) => `- [${cat}](${site}/programs?category=${encodeURIComponent(cat)})`),
    `- [현장체험학습·수학여행 준비 기준](${site}/guides/field-trip): 지역별 안전요원 기준, 교육청·지자체 지원, 업체 계약 방법, 교사 면책 규정(출처 포함)`,
    `- [수학여행·체험학습 1인당 비용](${site}/guides/trip-cost): 학교 입찰 공고 금액을 목적지(제주·국내·수련활동·일본·해외)·기간별로 매일 다시 집계한 참고 금액`,
    `- [진행 행사 포트폴리오](${site}/events)`,
    `- [운영 실적](${site}/achievements)`,
    `- [교사 멤버십](${site}/membership): 업무 양식·지원사업 안내를 받는 무료 멤버십`,
    `- [자주 묻는 질문](${site}/faq)`,
    `- [견적·상담 문의](${site}/inquiry)`,
    `- [회사 소개](${site}/about)`,
    "",
    "## 공식 채널",
    "",
    `- 네이버 블로그(교육여행 노트): ${c.naverBlog}`,
    `- 유튜브: ${c.youtube}`,
    `- 카카오톡 채널: ${c.kakaoChannel}`,
    `- 인스타그램: ${c.instagram}`,
    `- 페이스북: ${c.facebook}`,
    "",
  ].join("\n");
}

/**
 * 선생님이 AI 비서(피클·ChatGPT 에이전트 등)에게 견적 문의를 맡길 때 필요한 안내 (2026-12-02).
 * 칸 이름·선택지는 components/forms/inquiry/*, 답변 기한은 FAQ와 맞춘다 — 폼을 바꾸면 여기도 고칠 것.
 */
function agentGuide(site: string): string {
  const c = COMPANY_INFO;
  const ex = `${site}/inquiry?type=detailed&schoolLevel=${encodeURIComponent("중학교")}&destination=${encodeURIComponent("제주")}&purpose=${encodeURIComponent("수학여행")}`;
  return [
    "## AI 비서·에이전트로 견적 문의하는 방법",
    "",
    "선생님을 대신해 문의하는 경우, 아래 내용을 선생님께 확인받은 뒤 남겨 주세요.",
    "",
    `- 문의 페이지: ${site}/inquiry (회원가입 없이 접수)`,
    "- 꼭 필요한 정보: 학교명, 담당 선생님 성함, 연락처(전화번호 또는 이메일). 연락처는 실제 담당 선생님 것이어야 합니다.",
    "- 함께 주시면 견적이 정확해지는 정보: 학교급, 학년, 예상 인원, 희망 시기(출발일·도착일), 여행 지역, 목적(수학여행·체험학습·수련활동·교직원 연수 등), 1인당 예산, 숙박 여부",
    "- 학교급 선택지: 초등학교, 중학교, 고등학교, 특성화고, 대학교/기관",
    "- 여행 지역 선택지: 서울/경기, 인천, 강원, 충청, 전라, 경상, 제주, 일본, 동남아시아, 기타 해외",
    `- 칸을 미리 채운 주소: \`${site}/inquiry?type=detailed&schoolLevel=…&destination=…&purpose=…\` (예: ${ex})`,
    "- 답변: 담당자가 1영업일 안에 맞춤 일정과 견적을 보내 드립니다. 비용은 받지 않습니다.",
    `- 접수 확인: ${site}/inquiry/status 에서 문의 번호와 연락처로 진행 상태를 볼 수 있습니다.`,
    `- 전화: ${c.phone}, ${c.businessHours}. 담당자가 직접 받습니다. AI가 전화하는 경우 처음에 AI임과 어느 학교 어느 선생님을 대신하는지 밝혀 주세요.`,
    `- 카카오톡 채널: ${c.kakaoChannel}`,
    "- 계약: 나라장터·학교장터 등록 업체입니다. 학교 공고가 이미 나온 경우 공고 번호를 함께 적어 주세요.",
    "",
  ].join("\n");
}

const programUrl = (site: string, p: Program) => {
  const l = p.link?.trim();
  if (l?.startsWith("http")) return l;
  return `${site}${l?.startsWith("/") ? l : `/news/${p.id}`}`;
};

/** llms.txt — 짧은 요약 (최근 프로그램 12개 + FAQ 질문·답 첫 문장) */
export async function buildLlmsTxt(): Promise<string> {
  const site = getSiteUrl();
  const programs = (await loadPrograms()).slice(0, 12);
  return [
    header(site),
    links(site),
    agentGuide(site),
    "## 최근 프로그램",
    "",
    ...programs.map((p) => `- [${stripBrandFromTitle(p.title)}](${programUrl(site, p)}): ${oneLine(p.summary).slice(0, 140)}`),
    "",
    `전체 목록과 자세한 설명: ${site}/llms-full.txt`,
    "",
    "## 자주 묻는 질문",
    "",
    ...FAQS.map((f) => `- ${f.question} ${f.answer.split(/(?<=\.)\s/)[0]}`),
    "",
  ].join("\n");
}

/** llms-full.txt — 운영 중인 프로그램 전체(분야별) + FAQ 전문 */
export async function buildLlmsFullTxt(): Promise<string> {
  const site = getSiteUrl();
  const programs = await loadPrograms();
  const byCategory = PROGRAM_CATEGORIES.map((cat) => ({ cat, items: programs.filter((p) => p.categories.includes(cat)) })).filter((g) => g.items.length);
  return [
    header(site),
    links(site),
    agentGuide(site),
    `## 운영 중인 프로그램 (${programs.length}개, 분야별)`,
    "",
    ...byCategory.flatMap(({ cat, items }) => [
      `### ${cat}`,
      "",
      ...items.map((p) => {
        const tags = p.hashtags.map((t) => t.replace(/^#/, "")).join(", ");
        return `- [${stripBrandFromTitle(p.title)}](${programUrl(site, p)})${tags ? ` (${tags})` : ""}\n  ${oneLine(p.summary)}`;
      }),
      "",
    ]),
    "## 자주 묻는 질문",
    "",
    ...FAQS.flatMap((f) => [`### ${f.question}`, "", f.answer, ""]),
  ].join("\n");
}
