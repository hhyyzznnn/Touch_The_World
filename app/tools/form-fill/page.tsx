import type { Metadata } from "next";
import Link from "next/link";
import { FileText, ShieldCheck, Sparkles } from "lucide-react";
import { getCurrentUser } from "@/lib/auth-user";
import { BRAND_KEYWORDS, mergeKeywords } from "@/lib/seo";
import { FormFillTool } from "@/components/FormFillTool";
import { FORM_FILL_DAILY_LIMIT, usedToday } from "@/lib/form-fill/usage";

/**
 * AI 서류 작성 — 선생님용 공개판(베타, 2026-12-03).
 * 학교 서식(HWPX·DOCX)을 올리고 행사 내용을 적으면, 칸마다 값을 제안하고 확인 후 같은 서식으로 내려준다.
 * 회원 로그인 후 사용(AI 비용·악용 방지). 처리는 /api/form-fill → lib/form-fill/handler.ts
 */
export const dynamic = "force-dynamic";

const TITLE = "AI 서류 작성 — 수학여행·체험학습 운영계획서 칸 채우기 (베타)";
const DESCRIPTION =
  "학교 서식(한글 HWPX·워드)을 올리고 일정·인원을 적으면 AI가 칸마다 들어갈 값을 제안합니다. 확인·수정한 뒤 원래 서식 그대로 내려받으세요.";

export const metadata: Metadata = {
  title: `${TITLE} | 터치더월드`,
  description: DESCRIPTION,
  keywords: mergeKeywords(BRAND_KEYWORDS, ["수학여행 운영계획서", "현장체험학습 계획서", "체험학습 서류", "교사 업무 경감", "AI 서류 작성"]),
  alternates: { canonical: "/tools/form-fill" },
  openGraph: { title: TITLE, description: DESCRIPTION, type: "website" },
};

const STEPS = [
  { icon: FileText, title: "서식과 내용", text: "학교에서 쓰는 서식 파일을 올리고, 일정·인원·숙소·담당을 적습니다." },
  { icon: Sparkles, title: "AI 제안", text: "AI가 채울 칸을 찾아 값과 근거를 보여 줍니다. 적지 않은 내용은 지어내지 않습니다." },
  { icon: ShieldCheck, title: "확인 후 받기", text: "값을 고치고 고른 칸만 반영해, 글꼴·표가 그대로인 문서로 받습니다." },
];

export default async function FormFillPublicPage() {
  const user = await getCurrentUser();
  const remaining = user ? Math.max(0, FORM_FILL_DAILY_LIMIT - (await usedToday(user.id).catch(() => 0))) : undefined;
  const next = encodeURIComponent("/tools/form-fill");

  return (
    <div className="bg-gray-50">
      <div className="container mx-auto max-w-3xl px-4 py-10 sm:py-14">
        <header>
          <p className="text-sm font-semibold text-brand-green-primary">
            선생님 업무 도구 <span className="ml-1 rounded-full bg-green-100 px-2 py-0.5 text-xs">베타</span>
          </p>
          <h1 className="mt-1 text-2xl md:text-4xl font-bold text-text-dark break-keep text-balance">수학여행 서류, AI가 칸을 채워 드립니다</h1>
          <p className="mt-3 text-base leading-[1.7] text-text-gray break-keep">
            운영계획서·안전교육 계획처럼 학교마다 다른 서식에 같은 일정과 인원을 여러 번 옮겨 적고 계신가요? 서식을 올리고 행사 내용을 적으시면
            칸마다 들어갈 값을 제안해 드립니다.
          </p>
        </header>

        <ol className="mt-6 grid gap-4 sm:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="rounded-xl border border-gray-200 bg-white p-5">
              <Icon className="h-5 w-5 text-brand-green-primary" aria-hidden />
              <p className="mt-2 font-bold text-text-dark">
                {i + 1}. {title}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-text-gray break-keep">{text}</p>
            </li>
          ))}
        </ol>

        {user ? (
          <FormFillTool audience="public" remaining={remaining} />
        ) : (
          <section className="mt-6 rounded-xl border border-gray-200 bg-white p-6 text-center">
            <p className="text-lg font-bold text-text-dark">로그인 후 바로 쓸 수 있습니다</p>
            <p className="mt-1 text-sm text-text-gray break-keep">회원가입·로그인한 선생님만 쓸 수 있습니다. 베타 기간에는 하루 {FORM_FILL_DAILY_LIMIT}번까지 채울 수 있습니다.</p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
              <Link
                href={`/login?next=${next}`}
                className="inline-flex h-11 items-center justify-center rounded-lg bg-brand-green-primary px-6 font-medium text-white hover:bg-[#1B4332] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-green-primary focus-visible:ring-offset-2"
              >
                로그인
              </Link>
              <Link
                href="/register"
                className="inline-flex h-11 items-center justify-center rounded-lg border border-gray-300 bg-white px-6 font-medium text-text-dark hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-green-primary"
              >
                회원가입
              </Link>
            </div>
          </section>
        )}

        <section className="mt-6 rounded-xl border border-gray-200 bg-white p-5 text-sm leading-relaxed text-text-gray break-keep">
          <h2 className="font-bold text-text-dark">알아 두실 점</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>한글 HWPX와 워드 DOCX 파일을 올릴 수 있습니다. 한글(.hwp) 파일은 한글에서 &lsquo;다른 이름으로 저장 → HWPX&rsquo;로 바꿔 올려 주세요.</li>
            <li>&lsquo;항목: 내용&rsquo; 줄과 표의 칸을 채웁니다. 목적·방침 같은 긴 문장은 새로 쓰지 않습니다.</li>
            <li>올리신 파일과 적으신 내용은 AI 처리(OpenAI)에만 쓰이고 저장하지 않습니다. 학생 이름·연락처 같은 개인정보는 넣지 말아 주세요.</li>
            <li>AI 제안은 틀릴 수 있습니다. 결재 전에 꼭 한 번 더 확인해 주세요.</li>
            <li>
              자세한 내용은{" "}
              <Link href="/privacy" className="text-brand-green-primary underline underline-offset-4">
                개인정보 처리방침
              </Link>
              을 확인해 주세요.
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
