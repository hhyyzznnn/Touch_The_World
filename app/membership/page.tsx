import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarClock, Check, ChevronDown, Calculator, ClipboardList, FileText, Gift } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { MEMBERSHIP_BUNDLES, MEMBERSHIP_TIERS } from "@/lib/membership";
import { formatEndDate, stripBrandFromTitle } from "@/lib/news-utils";
import { MembershipJoinForm } from "@/components/membership/MembershipJoinForm";

export const metadata: Metadata = {
  title: "교사 멤버십 | 터치더월드",
  description:
    "계획서·가정통신문·지원사업 신청부터 결과보고까지, 교육여행 담당 선생님의 1년 업무를 함께하는 터치더월드 멤버십. 지원사업 마감 알림과 서류·안전 양식집을 무료로 받아보세요.",
  alternates: { canonical: "/membership" },
};

export const revalidate = 600;

// 마감일이 지나지 않은 게시물 — 지원사업·사전예약처럼 기한이 있는 안내
async function getUpcomingDeadlines() {
  return prisma.companyNews.findMany({
    where: { endDate: { gte: new Date() } },
    orderBy: { endDate: "asc" },
    take: 6,
    select: { id: true, title: true, endDate: true },
  });
}

/**
 * 첫 화면에 두는 "지금 바로 쓰는 것" (2026-12-04).
 * Clarity 기록상 멤버십 방문 5건이 모두 2~8초 만에 나갔다 — 첫 화면이 유료 단계표로 보여서로 추정.
 * 실제로 지금 동작하는 페이지만 넣는다. 새 도구를 넣거나 주소가 바뀌면 여기도 고친다.
 */
const FREE_TOOLS = [
  {
    href: "/tools/form-fill",
    icon: FileText,
    title: "AI 서류 작성",
    badge: "베타",
    desc: "빈 운영계획서 서식(HWPX·DOCX)을 올리면 행사 내용으로 칸을 채워 드립니다.",
    note: "회원 로그인 후 하루 5번",
  },
  {
    href: "/guides/trip-cost",
    icon: Calculator,
    title: "1인당 비용 보기",
    desc: "제주·국내·수련활동·일본·해외 수학여행 1인당 비용을 학교 입찰 공고 금액으로 정리했습니다.",
    note: "로그인 없이 바로",
  },
  {
    href: "/guides/field-trip",
    icon: ClipboardList,
    title: "체험학습 준비 기준",
    desc: "안전요원, 지역별 지원, 계약, 버스까지 교육청 지침으로 준비 순서를 정리했습니다.",
    note: "로그인 없이 바로",
  },
  {
    href: "/news/cardnews_hanatour_teacher_benefits_2026",
    icon: Gift,
    title: "교직원 여행 혜택",
    desc: "교직원과 가족이 이용할 수 있는 하나투어 전용 여행 혜택을 안내합니다.",
    note: "로그인 없이 바로",
  },
] as const;

const TIER_LABEL = { 1: "기본", 2: "플러스", 3: "프리미엄" } as const;
const TIER_STYLE = {
  1: "bg-brand-green-primary text-white",
  2: "bg-brand-green-primary/15 text-brand-green-primary",
  3: "bg-[#1B4332] text-white",
} as const;

const FAQ = [
  {
    q: "여행 계약이나 견적 가격과 관계가 있나요?",
    a: "관계없습니다. 멤버십은 학교 업무를 돕는 자료·안내 서비스이며, 계약 조건이나 가격 우대는 없습니다.",
  },
  {
    q: "업체 선정이나 입찰에 영향이 있나요?",
    a: "없습니다. 회원 여부는 업체 선정·입찰·계약과 무관하며, 비교견적도 자유롭게 받으셔도 됩니다. 선생님 개인에게 금품이나 할인은 제공하지 않습니다.",
  },
  {
    q: "학교 예산으로 이용할 수 있나요?",
    a: "프리미엄은 학교 예산으로 이용하실 수 있도록 준비하고 있습니다. 결제 방법과 필요한 서류는 출시와 함께 안내해 드립니다.",
  },
  {
    q: "플러스·프리미엄은 언제부터 이용할 수 있나요?",
    a: "지금은 체험단을 모집하고 있습니다. 가입하실 때 체험단 참여를 선택해 주시면 먼저 연락드립니다.",
  },
];

export default async function MembershipPage() {
  const deadlines = await getUpcomingDeadlines();

  return (
    <div className="container mx-auto max-w-5xl px-4 py-10 sm:py-14 space-y-14 break-keep">
      <section className="text-center">
        <p className="text-sm font-semibold text-brand-green-primary">교사 멤버십 · 무료</p>
        <h1 className="mt-2 text-2xl md:text-4xl font-bold leading-snug text-balance">
          교육여행 업무, 지금 바로 쓸 수 있는 것부터
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base text-text-gray leading-[1.7] text-balance">
          아래 도구는 가입하지 않아도 쓰실 수 있습니다. 멤버십에 가입하시면 지원사업·사전예약 마감과 새 소식을 메일로 알려 드립니다.
        </p>
      </section>

      <section aria-labelledby="free-tools">
        <h2 id="free-tools" className="sr-only">
          무료로 쓰는 도구
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 md:gap-6">
          {FREE_TOOLS.map((t) => (
            <li key={t.href}>
              <Link
                href={t.href}
                className="group flex h-full items-start gap-4 rounded-xl border border-gray-200 bg-white p-5 transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-green-primary"
              >
                <t.icon className="mt-0.5 h-6 w-6 flex-shrink-0 text-brand-green" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="text-base font-bold text-text-dark group-hover:text-brand-green-primary">{t.title}</span>
                    {"badge" in t && (
                      <span className="rounded-full bg-brand-green-primary/10 px-2 py-0.5 text-xs font-semibold text-brand-green-primary">
                        {t.badge}
                      </span>
                    )}
                  </span>
                  <span className="mt-1 block text-sm leading-relaxed text-text-gray">{t.desc}</span>
                  <span className="mt-3 flex items-center justify-between text-xs font-medium text-text-gray">
                    {t.note}
                    <ArrowRight className="h-4 w-4 text-brand-green-primary transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {deadlines.length > 0 && (
        <section>
          <div className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-brand-green-primary" />
            <h2 className="text-lg font-bold">놓치면 안 되는 마감</h2>
          </div>
          <p className="mt-1 text-sm text-text-gray">회원이 되시면 이런 마감 소식을 미리 메일로 받아보실 수 있습니다.</p>
          <ul className="mt-4 divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white">
            {deadlines.map((d) => (
              <li key={d.id}>
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
                  <Link
                    href={`/news/${d.id}`}
                    className="min-w-0 basis-full sm:basis-auto sm:flex-1 line-clamp-2 sm:truncate text-sm text-text-dark hover:text-brand-green-primary hover:underline"
                  >
                    {stripBrandFromTitle(d.title)}
                  </Link>
                  <div className="flex flex-shrink-0 items-center gap-2">
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                      ~{d.endDate ? formatEndDate(d.endDate) : ""}
                    </span>
                    <Link
                      rel="nofollow" href={`/inquiry?programRef=${encodeURIComponent(stripBrandFromTitle(d.title))}&programId=${encodeURIComponent(d.id)}`}
                      className="rounded-full border border-brand-green-primary px-3 py-1 text-xs font-semibold text-brand-green-primary hover:bg-brand-green-primary hover:text-white"
                    >
                      신청 문의
                    </Link>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section id="join" className="scroll-mt-24">
        <h2 className="text-xl md:text-2xl font-bold">멤버십 무료 가입</h2>
        <ul className="mt-3 space-y-1.5 text-base text-text-dark">
          <li className="flex items-start gap-2">
            <Check className="mt-1 h-4 w-4 flex-shrink-0 text-brand-green-primary" aria-hidden />
            지원사업·사전예약 마감을 놓치지 않게 메일로 알려 드립니다.
          </li>
          <li className="flex items-start gap-2">
            <Check className="mt-1 h-4 w-4 flex-shrink-0 text-brand-green-primary" aria-hidden />
            새 프로그램과 교육여행 소식을 월 1회 정리해 보내 드립니다.
          </li>
        </ul>
        <p className="mt-2 text-sm text-text-gray">가입비가 없고, 홈페이지 회원가입 없이 이름과 이메일만으로 가입하실 수 있습니다. 메일은 언제든 그만 받으실 수 있습니다.</p>
        <div className="mt-4">
          <MembershipJoinForm />
        </div>
      </section>

      <section>
        <h2 className="text-lg font-bold">준비 중인 서비스</h2>
        <p className="mt-1 text-sm text-text-gray">플러스·프리미엄은 체험단을 모집하고 있습니다. 가입하실 때 체험단 참여를 고르시면 먼저 연락드립니다.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {MEMBERSHIP_TIERS.map((t) => (
            <div
              key={t.tier}
              className={`flex flex-col rounded-2xl border bg-white p-5 ${t.tier === 1 ? "border-brand-green-primary" : "border-gray-200"}`}
            >
              <div className="flex items-center justify-between">
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${TIER_STYLE[t.tier]}`}>{t.name}</span>
                <span className="text-xs text-text-gray">{t.status}</span>
              </div>
              <p className="mt-3 text-xl font-bold">{t.headline}</p>
              <p className="text-sm text-gray-600 text-balance">{t.target}</p>
              <ul className="mt-4 space-y-2 text-sm">
                {t.includes && <li className="font-medium text-text-gray">{t.includes}</li>}
                {t.keyBenefits.map((name) => (
                  <li key={name} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-brand-green-primary" />
                    <span>{name}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-auto pt-4 text-xs font-medium text-text-gray">{t.price}</p>
            </div>
          ))}
        </div>

        <details className="group mt-4 rounded-2xl border border-gray-200 bg-white">
          <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-sm font-semibold [&::-webkit-details-marker]:hidden">
            혜택 전체 보기
            <ChevronDown className="h-4 w-4 text-text-gray transition-transform group-open:rotate-180" />
          </summary>
          <div className="grid gap-x-8 gap-y-6 border-t border-gray-100 p-5 md:grid-cols-2">
            {MEMBERSHIP_BUNDLES.map((bundle) => (
              <div key={bundle.key}>
                <h3 className="font-semibold">{bundle.key}</h3>
                <ul className="mt-2.5 space-y-2.5">
                  {bundle.items.map((item) => (
                    <li key={item.name} className="flex items-start gap-2.5 text-sm">
                      <span className={`mt-0.5 w-14 flex-shrink-0 rounded py-0.5 text-center text-[11px] font-semibold ${TIER_STYLE[item.tier]}`}>
                        {TIER_LABEL[item.tier]}
                      </span>
                      <span>
                        <b className="font-medium">{item.name}</b>
                        <span className="block text-[13px] leading-snug text-gray-600">{item.desc}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </details>
      </section>

      <section className="rounded-2xl bg-gray-50 p-5 sm:p-6 text-sm leading-relaxed">
        <h2 className="font-bold">자주 묻는 질문</h2>
        <dl className="mt-3 space-y-3">
          {FAQ.map((f) => (
            <div key={f.q}>
              <dt className="font-medium">{f.q}</dt>
              <dd className="text-text-gray">{f.a}</dd>
            </div>
          ))}
          <div>
            <dt className="font-medium">탈퇴나 수신 거부는 어떻게 하나요?</dt>
            <dd className="text-text-gray">
              <Link href="/inquiry" className="text-brand-green-primary underline">문의하기</Link> 또는 전화(1800-8078)로 말씀해 주시면 바로 처리해 드립니다.
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
