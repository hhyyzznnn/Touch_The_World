import type { Metadata } from "next";
import { redirect, notFound } from "next/navigation";
import { headers } from "next/headers";
import { getCurrentUser } from "@/lib/auth-user";
import { ProfileForm } from "@/components/forms/ProfileForm";
import { AccountDeleteSection } from "@/components/forms/AccountDeleteSection";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Mail } from "lucide-react";

export const metadata: Metadata = {
  title: "회원 정보 | 터치더월드",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function ProfilePage() {
  const user = await getCurrentUser();
  
  // 검색 엔진 봇 확인
  const headersList = await headers();
  const userAgent = headersList.get("user-agent") || "";
  const isSearchEngineBot = /googlebot|bingbot|slurp|duckduckbot|baiduspider|yandexbot|sogou|exabot|facebot|ia_archiver/i.test(userAgent);

  if (!user) {
    // 검색 엔진 봇인 경우 robots.txt에서 이미 차단되므로 404 반환
    if (isSearchEngineBot) {
      notFound();
    }
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        <Breadcrumbs items={[{ label: "회원 정보" }]} />
        
        {/* 회원 정보 수정 */}
        <div className="bg-white rounded-lg shadow p-6 sm:p-8">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-2xl sm:text-3xl font-medium">회원 정보</h1>
            <div className="flex gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href="/my-inquiries" className="flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  문의 내역
                </Link>
              </Button>
            </div>
          </div>
          <ProfileForm user={user} />
        </div>
        <AccountDeleteSection isStaff={user.role === "admin" || user.role === "editor"} />
      </div>
    </div>
  );
}
