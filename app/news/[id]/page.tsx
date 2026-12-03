import { cache, Children, cloneElement, isValidElement, type ReactNode } from "react";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { BRAND_KEYWORDS, mergeKeywords } from "@/lib/seo";
import { CardNewsImageViewer } from "@/components/news/CardNewsImageViewer";
import { MessageCircle, ArrowRight } from "lucide-react";
import { getSiteUrl } from "@/lib/site-url";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";
import { formatEndDate, isEnded, isRecentlyAdded, stripBrandFromTitle } from "@/lib/news-utils";
import { CompanyNewsType } from "@prisma/client";
import { MembershipInlineCta } from "@/components/membership/MembershipInlineCta";
import { RelatedProgramLink } from "@/components/news/RelatedProgramLink";
import { MobileContactBar } from "@/components/news/MobileContactBar";
import { NewsReadTracker } from "@/components/news/NewsReadTracker";
import { getKakaoChannelUrl } from "@/lib/contact";
import { getProgramCatalog } from "@/lib/program-catalog";
import { pickRelated } from "@/lib/news-related";
import { isOptionRow, optionLabel, rowCells, tableHasOptions, type HastLike } from "@/lib/news-option-rows";

/** 해시태그에서 목적지 선택지 값을 추출 */
const HASHTAG_DESTINATION_MAP: Record<string, string> = {
  "#인천": "인천",
  "#서울": "서울/경기",
  "#포천": "서울/경기",
  "#가평": "서울/경기",
  "#충남": "충청",
  "#전라": "전라",
  "#경상": "경상",
  "#제주": "제주",
  "#일본": "일본",
  "#동남아": "동남아시아",
  "#해외": "기타 해외",
};

/** 카테고리에서 학교급을 추출 */
const CATEGORY_SCHOOL_LEVEL_MAP: Record<string, string> = {
  "특성화고 프로그램": "특성화고",
  "국내 교육여행":     "",
  "일본 교육여행":     "",
  "해외 교육여행":     "",
  "체험학습":          "",
  "수련활동":          "",
  "교직원 연수·혜택":  "",
  "일본 유학":         "",
  // 레거시
  "국내 수학여행":              "",
  "국내외 교육여행":            "",
  "해외 취업 및 유학":          "",
  "지자체 및 대학 RISE 사업":   "대학교/기관",
};

function buildInquiryUrl(
  news: {
    id: string;
    title: string;
    categories: string[];
    hashtags: string[];
  },
  option?: string,
): string {
  const params = new URLSearchParams();
  // 본문 일정표에서 고른 줄이 있으면 "글 제목 — 고른 일정"으로 문의서에 들어간다
  params.set("programRef", option ? `${stripBrandFromTitle(news.title)} — ${option}` : news.title);
  // 문의서의 '참고 프로그램' 표시를 눌러 보던 글로 돌아갈 수 있게 글 번호도 넘긴다
  params.set("programId", news.id);

  // 해시태그에서 목적지 추출 (첫 번째 매칭)
  for (const tag of news.hashtags) {
    const dest = HASHTAG_DESTINATION_MAP[tag];
    if (dest) { params.set("destination", dest); break; }
  }

  // 카테고리(첫 번째)에서 학교급 추출
  const primaryCategory = news.categories[0];
  if (primaryCategory) {
    const level = CATEGORY_SCHOOL_LEVEL_MAP[primaryCategory];
    if (level) params.set("schoolLevel", level);
    params.set("purpose", primaryCategory);
  }

  return `/inquiry?${params.toString()}`;
}

/** 카테고리가 하나라도 있는 프로그램 카드뉴스에만 빠른 문의를 붙인다 */
function isConcreteProgram(categories: string[]): boolean {
  return categories.length > 0;
}

// generateMetadata와 페이지 본문이 같은 id로 각각 호출해도 요청당 1회만 DB 조회하도록 캐싱
const getNews = cache(async (id: string) => {
  return await prisma.companyNews.findUnique({
    where: { id },
  });
});

async function getRelatedCardNews(id: string, categories: string[], type: CompanyNewsType) {
  // 프로그램 카드뉴스: 분야·지역·대상·시기가 많이 겹치는 순, 마감 글 제외 (lib/news-related.ts)
  if (type === CompanyNewsType.PROGRAM_CARD_NEWS) {
    const catalog = await getProgramCatalog();
    const current = catalog.find((c) => c.id === id);
    if (current) return pickRelated(current, catalog, 4).map((r) => ({ ...r, createdAt: new Date(r.createdAt) }));
  }
  if (categories.length === 0) return [];
  return await prisma.companyNews.findMany({
    where: { id: { not: id }, type, categories: { hasSome: categories } },
    take: 4,
    orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      title: true,
      summary: true,
      imageUrl: true,
      categories: true,
      hashtags: true,
      createdAt: true,
      link: true,
    },
  });
}

export const revalidate = 86400;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const news = await getNews(id);

  if (!news) {
    return {
      title: "회사 소식 | 터치더월드",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const description =
    news.summary ||
    `${format(new Date(news.createdAt), "yyyy년 MM월 dd일")} 게시된 터치더월드 소식입니다.`;

  return {
    title: `${news.title} | 터치더월드`,
    description,
    keywords: mergeKeywords(BRAND_KEYWORDS, ["회사 소식", "공지", news.title]),
    alternates: {
      // 다른 글로 안내하는 소식(팝업용 등)은 같은 내용의 원래 글을 대표 주소로 — 중복 문서로 잡히지 않게
      canonical: /^\/news\/[\w-]+$/.test(news.link?.trim() ?? "") ? news.link!.trim() : `/news/${news.id}`,
    },
    openGraph: {
      title: `${news.title} | 터치더월드`,
      description,
      url: `/news/${news.id}`,
      type: "article",
      images: news.imageUrl ? [{ url: news.imageUrl }] : undefined,
    },
  };
}

export default async function NewsDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const news = await getNews(id);

  if (!news) {
    notFound();
  }

  const relatedNews = await getRelatedCardNews(id, news.categories, news.type);
  const cardNewsImages =
    news.imageUrls.length > 0
      ? news.imageUrls
      : news.imageUrl
        ? [news.imageUrl]
        : [];

  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}/news/${news.id}`;
  const description =
    news.summary ||
    `${format(new Date(news.createdAt), "yyyy년 MM월 dd일")} 게시된 터치더월드 소식입니다.`;

  const isCardNews = news.type === "PROGRAM_CARD_NEWS";
  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "홈", item: siteUrl },
      {
        "@type": "ListItem",
        position: 2,
        name: isCardNews ? "프로그램 카드뉴스" : "회사 소식",
        item: `${siteUrl}${isCardNews ? "/programs" : "/company-news"}`,
      },
      { "@type": "ListItem", position: 3, name: news.title, item: pageUrl },
    ],
  };

  // 카드뉴스 타입에 맞는 JSON-LD 구조화 데이터
  const jsonLd =
    isCardNews
      ? {
          "@context": "https://schema.org",
          "@type": "Article",
          headline: news.title,
          description,
          datePublished: news.createdAt.toISOString(),
          dateModified: news.updatedAt.toISOString(),
          url: pageUrl,
          publisher: {
            "@type": "Organization",
            "@id": `${siteUrl}/#organization`,
            name: "터치더월드",
            url: siteUrl,
          },
          ...(cardNewsImages.length > 0 && {
            image: cardNewsImages.map((url) => ({
              "@type": "ImageObject",
              url: url.startsWith("http") ? url : `${siteUrl}${url}`,
              caption: news.title,
            })),
          }),
          keywords: [
            ...news.categories,
            ...news.hashtags,
            "교육여행", "터치더월드",
          ].join(", "),
        }
      : {
          "@context": "https://schema.org",
          "@type": "NewsArticle",
          headline: news.title,
          description,
          datePublished: news.createdAt.toISOString(),
          dateModified: news.updatedAt.toISOString(),
          url: pageUrl,
          publisher: {
            "@type": "Organization",
            "@id": `${siteUrl}/#organization`,
            name: "터치더월드",
            url: siteUrl,
          },
          ...(news.imageUrl && {
            image: `${news.imageUrl.startsWith("http") ? "" : siteUrl}${news.imageUrl}`,
          }),
        };

  return (
    <div className="min-h-screen bg-gray-50">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="container mx-auto px-4 py-8 sm:py-12">
        <Breadcrumbs
          items={[
            news.type === "PROGRAM_CARD_NEWS"
              ? { label: "프로그램 카드뉴스", href: "/programs" }
              : { label: "회사 소식", href: "/company-news" },
            { label: news.title },
          ]}
        />

        <article className="bg-white rounded-lg border border-gray-200 p-6 sm:p-8 mt-6">
          <div className="flex flex-wrap items-center gap-3 mb-4">
            {news.isPinned && (
              <span className="inline-flex items-center justify-center px-2 py-0.5 rounded text-xs font-bold bg-brand-green-primary text-white">
                공지
              </span>
            )}
            <time
              dateTime={news.createdAt.toISOString()}
              className="text-sm text-text-gray"
            >
              {format(new Date(news.createdAt), "yyyy년 MM월 dd일")}
            </time>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-text-dark mb-3 break-keep">
            {news.title}
          </h1>
          {news.endDate && isEnded(news.endDate) && (
            <p className="mb-4 rounded-md border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-text-gray">
              이 안내는 {formatEndDate(news.endDate)}에 신청·운영 기간이 종료되었습니다. 현재 가능한 프로그램은{" "}
              <Link href="/inquiry" className="font-medium text-brand-green-primary underline">문의</Link>로 안내해드립니다.
            </p>
          )}

          <div className="mb-3" />

          {/* 이미지 + 텍스트 2열 (데스크탑) */}
          <div className={cardNewsImages.length > 0 ? "lg:grid lg:grid-cols-[2fr_3fr] lg:gap-10 lg:items-start" : undefined}>
            {/* 왼쪽: 이미지 슬라이더 */}
            {cardNewsImages.length > 0 && (
              <div className="mb-6 lg:mb-0 lg:sticky lg:top-24">
                <CardNewsImageViewer
                  images={cardNewsImages}
                  title={news.title}
                  className="max-w-none"
                />
              </div>
            )}

            {/* 오른쪽: 요약·본문·태그·CTA */}
            <div>
              {isCardNews && cardNewsImages.length > 0 && (
                <p className="mb-4 flex items-start gap-1.5 rounded-lg bg-brand-green-primary/[0.06] px-3 py-2 text-xs text-brand-green-primary sm:text-sm">
                  <span aria-hidden>💡</span>
                  <span>카드뉴스를 통해 핵심 내용을 빠르게 파악하실 수 있습니다.</span>
                </p>
              )}
              {news.summary && (
                <p className="text-lg text-text-gray mb-6 leading-relaxed">
                  {news.summary}
                </p>
              )}

              {news.content && (
                <div className="prose prose-lg max-w-none mb-6 text-text-dark
                  prose-headings:text-text-dark prose-headings:font-bold
                  prose-h2:text-xl prose-h3:text-lg
                  prose-strong:text-text-dark
                  prose-a:text-brand-green-primary prose-a:no-underline hover:prose-a:underline
                  prose-ul:list-disc prose-ol:list-decimal
                  prose-li:my-1
                  prose-hr:border-gray-200">
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={
                      isCardNews && isConcreteProgram(news.categories)
                        ? {
                            // 번호로 시작하는 일정·프로그램 줄은 누르면 그 선택지로 바로 문의 (lib/news-option-rows.ts)
                            table: ({ node, children }) => (
                              <>
                                {tableHasOptions(node as HastLike) && (
                                  <p className="!mb-2 text-sm text-brand-green-primary break-keep">원하는 줄을 누르면 그 일정으로 바로 문의하실 수 있습니다.</p>
                                )}
                                <table>{children}</table>
                              </>
                            ),
                            tr: ({ node, children }) => {
                              const cells = rowCells(node as HastLike);
                              if (!isOptionRow(cells)) return <tr>{children}</tr>;
                              const label = optionLabel(cells);
                              const href = buildInquiryUrl(news, label);
                              // 칸마다 같은 문의 링크로 감싸 줄 어디를 눌러도 이동 (키보드·화면낭독은 첫 칸 하나만)
                              let first = true;
                              return (
                                <tr data-contact-place="news_option_row" className="cursor-pointer transition-colors hover:bg-brand-green-primary/[0.06]">
                                  {Children.map(children, (child) => {
                                    if (!isValidElement<{ children?: ReactNode }>(child) || child.type !== "td") return child;
                                    const isFirst = first;
                                    first = false;
                                    return cloneElement(
                                      child,
                                      {},
                                      <Link
                                        href={href}
                                        rel="nofollow"
                                        className={`block !no-underline ${isFirst ? "!text-brand-green-primary font-semibold" : "!text-inherit"}`}
                                        {...(isFirst ? { "aria-label": `${label} 일정으로 문의하기` } : { tabIndex: -1, "aria-hidden": true })}
                                      >
                                        {child.props.children}
                                        {isFirst && <ArrowRight aria-hidden className="ml-1 inline h-4 w-4 align-[-2px]" />}
                                      </Link>,
                                    );
                                  })}
                                </tr>
                              );
                            },
                          }
                        : undefined
                    }
                    // 본문에 "www.touchtheworld.co.kr"만 적으면 http:// 링크로 걸리므로 자사 주소는 https로 맞춘다.
                    urlTransform={(url) =>
                      defaultUrlTransform(url).replace(
                        /^http:\/\/(www\.)?touchtheworld\.co\.kr/,
                        "https://www.touchtheworld.co.kr"
                      )
                    }
                  >
                    {news.content}
                  </ReactMarkdown>
                </div>
              )}

              {news.hashtags.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-6">
                  {news.hashtags.map((tag) => (
                    <span
                      key={tag}
                      className="text-sm text-brand-green-primary"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {/* 빠른 문의 CTA — 구체적인 프로그램 카드뉴스에만 표시 */}
              {isCardNews && isConcreteProgram(news.categories) && (
                <div data-contact-place="news_cta" className="mt-8 rounded-xl border border-brand-green-primary/25 bg-brand-green-primary/[0.05] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 rounded-full bg-brand-green-primary/15 p-2.5 mt-0.5">
                      <MessageCircle className="w-5 h-5 text-brand-green-primary" />
                    </div>
                    <div>
                      <p className="text-base font-semibold text-text-dark leading-snug">
                        이 프로그램에 대해 문의하기
                      </p>
                      <p className="text-sm text-text-gray mt-1">
                        기본 정보가 미리 채워진 문의 화면으로 바로 이동합니다.
                      </p>
                    </div>
                  </div>
                  <Button
                    asChild
                    className="bg-brand-green-primary hover:bg-brand-green-primary/90 text-white gap-2 flex-shrink-0 w-full sm:w-auto"
                  >
                    <Link href={buildInquiryUrl(news)} rel="nofollow" className="flex items-center gap-2">
                      빠른 문의
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </Button>
                </div>
              )}

              {/* 멤버십 안내 — 프로그램 카드뉴스 전체 (종료된 글 포함: 다음 마감을 받아보도록) */}
              {isCardNews && <MembershipInlineCta hasDeadline={!!news.endDate} postId={news.id} />}
            </div>
          </div>

          <NewsReadTracker />
          {isCardNews && (
            <MobileContactBar
              inquiryHref={isConcreteProgram(news.categories) ? buildInquiryUrl(news) : "/inquiry"}
              kakaoUrl={getKakaoChannelUrl()}
            />
          )}

          <div className="mt-6 pt-6 border-t border-gray-200">
            <Button asChild variant="outline">
              <Link href={news.type === "PROGRAM_CARD_NEWS" ? "/programs" : "/company-news"}>
                목록으로
              </Link>
            </Button>
          </div>
        </article>


        {relatedNews.length > 0 && (
          <div className="mt-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base sm:text-lg font-semibold text-text-dark">
                {news.type === CompanyNewsType.PROGRAM_CARD_NEWS ? "함께 보면 좋은 프로그램" : "같은 카테고리 다른 카드뉴스"}
              </h2>
              {news.categories[0] && (
                <Link
                  href={`/programs?category=${encodeURIComponent(news.categories[0])}`}
                  className="text-sm text-brand-green-primary hover:underline flex-shrink-0"
                >
                  <span className="sr-only">{news.categories[0]} </span>전체 보기
                </Link>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {relatedNews.map((item, rank) => {
                const href = item.link?.trim() || `/news/${item.id}`;
                const isNew = isRecentlyAdded(item.createdAt);
                const regionTag = item.hashtags.find((t) =>
                  ["#서울", "#인천", "#포천", "#가평", "#충남", "#일본", "#해외", "#국내"].includes(t)
                ) ?? null;
                const showTagRow = isNew || regionTag;

                return (
                  <RelatedProgramLink
                    key={item.id}
                    href={href}
                    fromId={news.id}
                    toId={item.id}
                    rank={rank + 1}
                    className="group overflow-hidden rounded-xl border border-gray-200 bg-white hover:shadow-md transition-shadow"
                  >
                    {showTagRow && (
                      <div className="px-3 pt-2.5 pb-0 flex flex-wrap items-center gap-1">
                        {isNew && (
                          <span className="rounded bg-brand-green-primary text-white px-2.5 py-0.5 text-xs font-bold">
                            NEW
                          </span>
                        )}
                        {regionTag && (
                          <span className="rounded-full bg-gray-100 text-text-gray px-2.5 py-0.5 text-xs">
                            {regionTag}
                          </span>
                        )}
                      </div>
                    )}
                    <div className={`relative aspect-[3/4] bg-gray-50 ${showTagRow ? "mt-2" : ""}`}>
                      {item.imageUrl ? (
                        <Image
                          src={item.imageUrl}
                          alt={`${item.title} 카드뉴스 표지`}
                          fill
                          sizes="(max-width: 640px) 50vw, 25vw"
                          className="object-contain group-hover:scale-[1.03] transition-transform duration-200"
                        />
                      ) : null}
                    </div>
                    <div className="p-3">
                      <p className="text-xs sm:text-sm font-medium text-text-dark line-clamp-2">
                        {stripBrandFromTitle(item.title)}
                      </p>
                    </div>
                  </RelatedProgramLink>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
