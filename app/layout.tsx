import type { Metadata } from "next";
import { Noto_Serif_KR, Bona_Nova_SC } from "next/font/google";
// 한 파일(2MB)을 통째로 받던 것을 글자 범위별로 나눈 버전으로 — 화면에 쓰인 글자 조각만 내려받는다
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import { Header } from "@/components/Header";
import { ConditionalFooter } from "@/components/ConditionalFooter";
import { DynamicFloatingChat } from "@/components/DynamicFloatingChat";
import { NextSSRPlugin } from "@uploadthing/react/next-ssr-plugin";
import { extractRouterConfig } from "uploadthing/server";
import { ourFileRouter } from "@/app/api/uploadthing/core";
import { KakaoScript } from "@/components/KakaoScript";
import { getSiteUrl } from "@/lib/site-url";
import { COMPANY_INFO } from "@/lib/constants";
import { B2B_KEYWORDS, BRAND_KEYWORDS, CORE_TRAVEL_KEYWORDS, mergeKeywords } from "@/lib/seo";
import { ToastProvider } from "@/components/ui/toast";
import { GoogleAnalytics } from "@/components/GoogleAnalytics";
import { MicrosoftClarity } from "@/components/MicrosoftClarity";
import { AttributionCapture } from "@/components/tracking/AttributionCapture";

const notoSerif = Noto_Serif_KR({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-serif",
  display: "swap",
});

const bonaNovaSC = Bona_Nova_SC({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-bona-nova",
  display: "swap",
});

const siteUrl = getSiteUrl();
// 네이버 서치어드바이저 소유확인 코드. 계정마다 따로 확인하므로 여러 개를 함께 둔다
// (개인 계정 hy05s + 기업 계정 touchtheworld). 환경변수로 줄 때는 쉼표로 구분.
const NAVER_VERIFICATION_CODES = [
  "7d713c24d0a2bc5a9a32549a03dcd7bd86348d87", // 개인 계정 hy05s
];
const naverSiteVerification = [
  ...NAVER_VERIFICATION_CODES,
  ...(process.env.NAVER_SITE_VERIFICATION ?? "").split(",").map((s) => s.trim()).filter(Boolean),
].filter((v, i, a) => a.indexOf(v) === i);
const googleSiteVerification = process.env.GOOGLE_SITE_VERIFICATION;
// 공식 채널 전체 — 검색엔진·AI가 같은 회사로 묶어 이해하도록 Organization/TravelAgency sameAs에 함께 쓴다
const socialLinks = [COMPANY_INFO.instagram, COMPANY_INFO.facebook, COMPANY_INFO.youtube, COMPANY_INFO.naverBlog, COMPANY_INFO.kakaoChannel].filter(Boolean) as string[];
const SEO_TITLE = "터치더월드 | 교육여행·체험학습·AI 교육 프로그램";
const SEO_DESCRIPTION =
  "1996년부터 학교·지자체 대상 교육여행과 체험학습을 기획·운영해온 전문 기업입니다. 안전 중심 운영과 맞춤형 설계로 현장 완성도를 높입니다.";
const SEO_KEYWORDS = mergeKeywords(BRAND_KEYWORDS, CORE_TRAVEL_KEYWORDS, B2B_KEYWORDS);

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: SEO_TITLE,
  description: SEO_DESCRIPTION,
  keywords: SEO_KEYWORDS,
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48", type: "image/x-icon" },
      { url: "/ttw_icon.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: "/ttw_icon.png",
  },
  verification: {
    ...(googleSiteVerification ? { google: googleSiteVerification } : {}),
    other: {
      ...(naverSiteVerification.length
        ? { "naver-site-verification": naverSiteVerification }
        : {}),
    },
  },
  openGraph: {
    url: siteUrl,
    title: SEO_TITLE,
    description: SEO_DESCRIPTION,
    siteName: "터치더월드",
    locale: "ko_KR",
    type: "website",
    images: [
      { url: "/images/og_image3.png", width: 1376, height: 768, alt: "터치더월드 | 교육여행 전문" },
      { url: "/images/og_image_1x1.png", width: 1024, height: 1024, alt: "터치더월드 | 교육여행 전문" },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SEO_TITLE,
    description: SEO_DESCRIPTION,
    images: ["/images/og_image3.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        {/* next/image의 fill 이미지는 부모의 relative(Tailwind CSS)에 기대는데, 배포 직후 등 스타일 파일이 늦거나
            못 받아지면 부모 기준이 사라져 이미지가 화면 전체를 덮었다(새로고침하면 정상). 스타일 파일 없이도
            부모 칸 안에 머물도록 우선순위 0(:where)으로 기본값만 깔아 둔다 — 스타일 파일이 오면 그대로 덮어쓴다. */}
        <style
          dangerouslySetInnerHTML={{
            __html: ':where(:has(> img[data-nimg="fill"])){position:relative;overflow:hidden}',
          }}
        />
        {/* 스타일 파일이 적용되지 않은 채 화면이 뜨면 한 번만 자동 새로고침 (30초 안에 반복되면 멈춤).
            이 스크립트는 앞쪽 스타일 파일을 다 받은(또는 실패한) 뒤에야 실행되므로, 실패 신호(error)를 기다리면
            이미 지나가 버린다. 그래서 실행되는 순간 globals.css의 변수(--background)가 실제로 적용됐는지 직접 확인하고,
            탭으로 돌아왔을 때·뒤로가기로 복원됐을 때·나중에 붙는 스타일 파일이 실패했을 때도 다시 확인한다. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){var k='ttw_css_reload';function ok(){try{return getComputedStyle(document.documentElement).getPropertyValue('--background').trim()!==''}catch(_){return true}}function reload(){try{var l=+sessionStorage.getItem(k)||0;if(Date.now()-l<30000)return;sessionStorage.setItem(k,String(Date.now()))}catch(_){}location.reload()}function check(){if(!ok())reload()}check();addEventListener('DOMContentLoaded',check);addEventListener('pageshow',function(e){if(e.persisted)check()});document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')check()});addEventListener('error',function(e){var t=e.target;if(t&&t.tagName==='LINK'&&t.rel==='stylesheet')reload()},true)})();",
          }}
        />
        {/* 검색엔진·AI 검색·AI 비서가 읽는 회사 정보. 예전엔 Organization과 TravelAgency를 따로 둬서 같은 회사가
            두 곳으로 읽혔다 — TravelAgency가 Organization의 한 종류라 하나로 합치고 @id로 다른 페이지에서 가리킨다.
            문의 창구(contactPoint)·영업시간은 AI 비서가 대신 전화·문의할 때 쓰는 정보 (2026-12-02). */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "TravelAgency",
              "@id": `${siteUrl}/#organization`,
              name: "Touch The World",
              alternateName: "터치더월드",
              legalName: COMPANY_INFO.name,
              taxID: COMPANY_INFO.registrationNumber,
              url: siteUrl,
              logo: `${siteUrl}/ttw_logo.png`,
              image: `${siteUrl}/ttw_logo.png`,
              description: SEO_DESCRIPTION,
              telephone: COMPANY_INFO.phone,
              email: COMPANY_INFO.email,
              address: {
                "@type": "PostalAddress",
                streetAddress: COMPANY_INFO.address,
                addressLocality: "강남구",
                addressRegion: "서울특별시",
                postalCode: "06235",
                addressCountry: "KR",
              },
              openingHoursSpecification: {
                "@type": "OpeningHoursSpecification",
                dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
                opens: "09:00",
                closes: "18:00",
              },
              contactPoint: {
                "@type": "ContactPoint",
                contactType: "customer service",
                name: "교육여행 견적·상담",
                telephone: COMPANY_INFO.phone,
                email: COMPANY_INFO.email,
                url: `${siteUrl}/inquiry`,
                areaServed: "KR",
                availableLanguage: ["Korean"],
                hoursAvailable: {
                  "@type": "OpeningHoursSpecification",
                  dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
                  opens: "09:00",
                  closes: "18:00",
                },
              },
              areaServed: "KR",
              foundingDate: "1996",
              knowsAbout: mergeKeywords(CORE_TRAVEL_KEYWORDS, B2B_KEYWORDS),
              sameAs: socialLinks,
            }),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              "@id": `${siteUrl}/#website`,
              publisher: { "@id": `${siteUrl}/#organization` },
              name: "Touch The World",
              alternateName: "터치더월드",
              url: siteUrl,
              potentialAction: {
                "@type": "SearchAction",
                target: `${siteUrl}/search?q={search_term_string}`,
                "query-input": "required name=search_term_string",
              },
            }),
          }}
        />
      </head>
      <GoogleAnalytics />
      <MicrosoftClarity />
      <body className={`${notoSerif.variable} ${bonaNovaSC.variable} font-sans`} suppressHydrationWarning>
        <ToastProvider>
          <KakaoScript />
          <AttributionCapture />
          <NextSSRPlugin
            routerConfig={extractRouterConfig(ourFileRouter)}
          />
          <div className="print:hidden"><Header /></div>
          <main className="min-h-screen">{children}</main>
          <div className="print:hidden"><ConditionalFooter /></div>
          <div className="print:hidden"><DynamicFloatingChat /></div>
        </ToastProvider>
      </body>
    </html>
  );
}
