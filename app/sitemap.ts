import { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { getSiteUrl } from "@/lib/site-url";
import { PROGRAM_CATEGORIES } from "@/lib/news-constants";

export const dynamic = "force-static";

export const revalidate = 600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl();

  // 콘텐츠가 자주 바뀌지 않는 정적 페이지의 기준 날짜
  const SITE_LAUNCH = new Date("2026-01-01");

  // 정적 페이지
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: SITE_LAUNCH,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/programs`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    // 카테고리별 목록 — "전체" 탭에 다 나오지 않는 카드뉴스로 이어지는 길
    ...PROGRAM_CATEGORIES.map((category) => ({
      url: `${baseUrl}/programs?category=${encodeURIComponent(category)}`,
      lastModified: new Date(),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    {
      url: `${baseUrl}/membership`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/guides/field-trip`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/events`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/achievements`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/guides/trip-cost`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/tools/form-fill`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${baseUrl}/inquiry`,
      lastModified: SITE_LAUNCH,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${baseUrl}/company-news`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.7,
    },
    {
      url: `${baseUrl}/faq`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
  ];

  // 동적 페이지: 프로그램
  let programPages: MetadataRoute.Sitemap = [];
  try {
    // 자료실은 실제 자료가 있을 때만 (비어 있는 목록을 색인시키지 않게)
    if ((await prisma.document.count()) > 0) {
      staticPages.push({ url: `${baseUrl}/documents`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.7 });
    }
    const programs = await prisma.program.findMany({
      select: { id: true, updatedAt: true },
    });
    programPages = programs.map((program) => ({
      url: `${baseUrl}/programs/${program.id}`,
      lastModified: program.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    }));
  } catch (error) {
    console.error("Error fetching programs for sitemap:", error);
  }

  // 동적 페이지: 행사
  let eventPages: MetadataRoute.Sitemap = [];
  try {
    const events = await prisma.event.findMany({
      select: { id: true, updatedAt: true },
    });
    eventPages = events.map((event) => ({
      url: `${baseUrl}/events/${event.id}`,
      lastModified: event.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    }));
  } catch (error) {
    console.error("Error fetching events for sitemap:", error);
  }

  // 동적 페이지: 회사 소식
  let newsPages: MetadataRoute.Sitemap = [];
  try {
    const newsItems = await prisma.companyNews.findMany({
      select: { id: true, updatedAt: true, link: true },
      orderBy: { createdAt: "desc" },
    });
    // 다른 글로 안내하는 소식은 대표 주소가 원래 글이라 넣지 않는다 (app/news/[id] canonical과 같은 기준)
    newsPages = newsItems.filter((news) => !/^\/news\/[\w-]+$/.test(news.link?.trim() ?? "")).map((news) => ({
      url: `${baseUrl}/news/${news.id}`,
      lastModified: news.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    }));
  } catch (error) {
    console.error("Error fetching news for sitemap:", error);
  }

  return [...staticPages, ...programPages, ...eventPages, ...newsPages];
}
