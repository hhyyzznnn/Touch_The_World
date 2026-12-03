import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Mail, Phone } from "lucide-react";
import { COMPANY_INFO } from "@/lib/constants";
import { getKakaoChannelUrl } from "@/lib/contact";
import { KakaoContactButton, KakaoContactPlaceholder, PhoneLink } from "@/components/tracking/ContactButtons";

export function Footer() {
  const kakaoChannelUrl = getKakaoChannelUrl();

  return (
    <footer className="bg-white text-text-dark mt-auto border-t border-gray-200">
      <div className="container mx-auto px-4 py-12">
        {/* CTA Section */}
        <div className="text-center mb-12">
          <h3 className="text-2xl sm:text-3xl font-medium mb-4 text-text-dark px-2">
            가장 안전하고 유익한 여행, 지금 준비하세요.
          </h3>
          <p className="text-text-gray mb-6 sm:mb-8 px-2 text-sm sm:text-base">
            견적 요청을 남겨주시면 담당자가 1영업일 안에 연락드립니다.
          </p>
          <div className="flex flex-col items-center">
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center px-4 w-full">
              {kakaoChannelUrl ? (
                <KakaoContactButton href={kakaoChannelUrl} />
              ) : (
                <KakaoContactPlaceholder />
              )}
              <Button asChild size="lg" variant="outline" className="bg-white border border-text-dark text-text-dark hover:bg-gray-50 px-6 sm:px-8 w-full sm:w-auto">
                <Link href="/inquiry" className="flex items-center justify-center gap-2">
                  <Mail className="w-5 h-5" />
                  온라인 견적 문의
                </Link>
              </Button>
            </div>
          </div>
        </div>

        {/* Contact & Company Info */}
        <div className="border-t border-gray-200 pt-8">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-5 sm:p-6">
              <p className="text-xs font-semibold tracking-wide text-text-gray uppercase">Contact</p>
              <div className="mt-3 space-y-3">
                <div className="flex items-center gap-3">
                  <Phone className="h-5 w-5 text-brand-green-primary flex-shrink-0" />
                  <span className="text-sm text-text-gray">대표전화</span>
                  <PhoneLink phone={COMPANY_INFO.phone} />
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-brand-green-primary flex-shrink-0" />
                  <a
                    href={`mailto:${COMPANY_INFO.email}`}
                    className="text-base text-text-gray hover:text-brand-green transition-colors"
                  >
                    {COMPANY_INFO.email}
                  </a>
                </div>
                <p className="text-sm text-text-gray break-keep">{COMPANY_INFO.businessHours}</p>
              </div>
            </div>

            <div className="rounded-xl border border-gray-200 bg-gray-50/60 p-5 sm:p-6">
              <p className="text-xs font-semibold tracking-wide text-text-gray uppercase">Company</p>
              <dl className="mt-3 space-y-2 text-sm sm:text-base">
                <div className="grid grid-cols-[88px_1fr] gap-3">
                  <dt className="text-text-gray">회사명</dt>
                  <dd className="font-medium text-text-dark break-keep">
                    {COMPANY_INFO.name} ({COMPANY_INFO.englishName})
                  </dd>
                </div>
                <div className="grid grid-cols-[88px_1fr] gap-3">
                  <dt className="text-text-gray">설립</dt>
                  <dd className="font-medium text-text-dark">{COMPANY_INFO.founded}</dd>
                </div>
                <div className="grid grid-cols-[88px_1fr] gap-3">
                  <dt className="text-text-gray">업종</dt>
                  <dd className="font-medium text-text-dark break-keep">{COMPANY_INFO.businessType}</dd>
                </div>
                <div className="grid grid-cols-[88px_1fr] gap-3 pt-1">
                  <dt className="text-text-gray">제휴</dt>
                  <dd>
                    <a
                      href="https://ttw.hanatour.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-green-primary hover:underline underline-offset-2"
                    >
                      하나투어 공식 페이지
                      <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5 opacity-70" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
                    </a>
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>

        {/* Quick links */}
        <div className="border-t border-gray-200 pt-6 mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-text-gray">
          <Link href="/about" className="hover:text-brand-green transition-colors">회사 소개</Link>
          <Link href="/company-news" className="hover:text-brand-green transition-colors">회사 소식</Link>
          <Link href="/faq" className="hover:text-brand-green transition-colors">자주 묻는 질문</Link>
          <Link href="/guides/field-trip" className="hover:text-brand-green transition-colors">체험학습 준비 기준</Link>
          <Link href="/guides/trip-cost" className="hover:text-brand-green transition-colors">수학여행 비용</Link>
          <Link href="/tools/form-fill" className="hover:text-brand-green transition-colors">AI 서류 작성</Link>
          <Link href="/inquiry" className="hover:text-brand-green transition-colors">문의하기</Link>
          <Link href="/privacy" className="font-semibold text-text-dark hover:text-brand-green transition-colors">개인정보 처리방침</Link>
        </div>

        {/* Copyright */}
        <div className="pt-4 mt-2 text-center">
          <p className="text-text-gray text-sm">
            © {new Date().getFullYear()} TouchTheWorld. All rights reserved.
          </p>
          <p className="mt-1 text-xs text-text-gray">
            Website by{" "}
            <a
              href="https://github.com/hhyyzznnn"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-brand-green transition-colors"
            >
              hhyyzznnn
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
