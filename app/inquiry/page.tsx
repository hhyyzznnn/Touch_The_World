import type { Metadata } from "next";
import { InquiryForm } from "@/components/forms/InquiryForm";
import { getKakaoChannelUrl } from "@/lib/contact";
import { getCostTable } from "@/lib/trip-cost-data";
import { getSiteUrl } from "@/lib/site-url";
import { prisma } from "@/lib/prisma";

type InquirySearchParams = {
  type?: string;
  programRef?: string;
  programId?: string;
  destination?: string;
  schoolLevel?: string;
  purpose?: string;
};

// programRef 등 프리필 쿼리 파라미터가 있는 URL은 /inquiry와 중복 색인되지 않도록 noindex 처리
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<InquirySearchParams>;
}): Promise<Metadata> {
  const params = await searchParams;
  const hasQueryParams = Object.keys(params).length > 0;

  return {
    title: "교육여행 견적 문의 | 터치더월드",
    description:
      "수학여행·체험학습·교사연수 등 교육여행 견적을 무료로 문의하세요. 담당자가 1영업일 안에 맞춤 일정을 안내해 드립니다.",
    keywords: ["교육여행 견적", "수학여행 문의", "체험학습 상담", "교사연수 문의", "교육여행 상담"],
    alternates: { canonical: "/inquiry" },
    // 블로그·카톡에 문의 주소를 붙였을 때 홈 카드가 아니라 문의 안내로 보이게
    openGraph: {
      title: "교육여행 견적·상담 문의 | 터치더월드",
      description: "학년·인원·희망 시기만 남겨 주시면 담당자가 1영업일 안에 맞춤 일정과 견적을 보내 드립니다.",
      url: "/inquiry",
      siteName: "터치더월드",
      locale: "ko_KR",
      type: "website",
      images: [{ url: "/images/og_image3.png", width: 1376, height: 768, alt: "터치더월드 | 교육여행 전문" }],
    },
    ...(hasQueryParams ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function InquiryPage({
  searchParams,
}: {
  searchParams: Promise<InquirySearchParams>;
}) {
  const { type, programRef, programId, destination, schoolLevel, purpose } = await searchParams;
  const initialMode = type === "detailed" ? "detailed" : "quick";
  // 실제로 있는 글일 때만 '참고 프로그램'을 그 글로 가는 링크로 만든다 (주소에 아무 값이나 넣어 다른 곳으로 보내지 못하게)
  const programNews = programRef && programId
    ? await prisma.companyNews.findUnique({ where: { id: programId }, select: { id: true } }).catch(() => null)
    : null;
  const programHref = programNews ? `/news/${encodeURIComponent(programNews.id)}` : undefined;
  const presets = programRef || destination || schoolLevel || purpose
    ? { programRef, programHref, destination, schoolLevel, purpose }
    : undefined;
  const costTable = await getCostTable().catch(() => null);
  const siteUrl = getSiteUrl();
  // 검색엔진·AI 비서가 "여기가 견적 문의 창구"임을 알도록 — 회사 정보는 layout.tsx의 #organization을 가리킨다
  const contactPageJsonLd = {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    "@id": `${siteUrl}/inquiry`,
    url: `${siteUrl}/inquiry`,
    name: "교육여행 견적·상담 문의",
    description: "학교명·담당 선생님 성함·연락처를 남기면 담당자가 1영업일 안에 맞춤 일정과 견적을 무료로 보내 드립니다.",
    inLanguage: "ko-KR",
    isPartOf: { "@id": `${siteUrl}/#website` },
    about: { "@id": `${siteUrl}/#organization` },
    mainEntity: { "@id": `${siteUrl}/#organization` },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(contactPageJsonLd) }} />
      <InquiryForm initialMode={initialMode} presets={presets} kakaoUrl={getKakaoChannelUrl()} costTable={costTable} />
    </>
  );
}
