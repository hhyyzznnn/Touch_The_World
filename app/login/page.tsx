"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { SocialLoginButtons } from "@/components/SocialLoginButtons";

function LoginForm() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [verificationEmail, setVerificationEmail] = useState("");
  const [isResending, setIsResending] = useState(false);
  const [resendMessage, setResendMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const registered = searchParams?.get("registered");

  useEffect(() => {
    if (registered === "true") {
      // 회원가입 성공 메시지 표시 (선택사항)
    }
  }, [registered]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setResendMessage("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });

      const data = await response.json();

      if (response.ok) {
        if (data?.user?.role === "admin" || data?.user?.role === "editor" || data?.redirect === "/admin") {
          window.location.href = "/admin";
        } else {
          // 로그인이 필요한 페이지에서 왔으면 그 페이지로 돌려보낸다 (같은 사이트 경로만)
          window.location.href = safeNext(searchParams?.get("next"));
        }
      } else {
        if (data.requiresVerification && data.verificationEmail) {
          setVerificationEmail(data.verificationEmail);
        } else {
          setVerificationEmail("");
        }
        setError(data.error || "로그인에 실패했습니다.");
      }
    } catch (error) {
      setError("로그인 중 오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!verificationEmail || isResending) return;

    setIsResending(true);
    setResendMessage("");
    try {
      const response = await fetch("/api/auth/verify-email/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: verificationEmail }),
      });
      const data = await response.json();
      if (response.ok) {
        setResendMessage(data.message || "인증 메일을 재발송했습니다.");
      } else {
        setResendMessage(data.error || "인증 메일 재발송에 실패했습니다.");
      }
    } catch {
      setResendMessage("재발송 요청 중 오류가 발생했습니다.");
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center pt-0 pb-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-6">
        <div>
          <h2 className="text-center text-3xl font-medium text-text-dark">
            로그인
          </h2>
          <p className="mt-2 text-center text-sm text-text-gray">
            계정이 없으신가요?{" "}
            <Link
              href="/register"
              className="font-medium text-brand-green-primary hover:text-brand-green"
            >
              회원가입
            </Link>
          </p>
        </div>
        <form className="mt-6 space-y-6" onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
            <label
              htmlFor="identifier"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              아이디
            </label>
            <input
              id="identifier"
              name="identifier"
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-brand-green-primary focus:border-brand-green-primary"
              placeholder="아이디를 입력하세요"
            />
            </div>
            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                비밀번호
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-brand-green-primary focus:border-brand-green-primary"
                placeholder="비밀번호를 입력하세요"
              />
            </div>
          </div>

          {registered === "true" && (
            <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded">
              회원가입이 완료되었습니다. 로그인해주세요.
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded space-y-3">
              <p>{error}</p>
              {verificationEmail && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={handleResendVerification}
                  disabled={isResending}
                >
                  {isResending ? "인증 메일 재발송 중..." : "인증 메일 재발송"}
                </Button>
              )}
              {resendMessage && (
                <p className="text-xs text-gray-700">{resendMessage}</p>
              )}
            </div>
          )}

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={isLoading}
          >
            {isLoading ? "로그인 중..." : "로그인"}
          </Button>
        </form>

        {/* 소셜 로그인 */}
        <div className="mt-6">
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-300" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-gray-50 text-gray-500">또는</span>
            </div>
          </div>

          <div className="mt-6">
            <SocialLoginButtons />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 flex items-center justify-center pt-0 pb-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-md w-full space-y-6">
          <div>
            <h2 className="text-center text-3xl font-medium text-text-dark">
              로그인
            </h2>
            <p className="mt-2 text-center text-sm text-text-gray">
              로딩 중...
            </p>
          </div>
        </div>
      </div>
    }>
      <LoginForm />
    </Suspense>
  );
}

/** 로그인 후 돌아갈 주소. 주소를 해석해 같은 사이트일 때만 쓴다(탭·역슬래시로 외부로 빠지는 것 방지) */
function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/")) return "/";
  try {
    const url = new URL(next, window.location.origin);
    // 경로만 넘기면 "/.//evil" 같은 값이 "//evil"(외부 주소)로 다시 읽히므로, 확인한 전체 주소를 쓴다
    return url.origin === window.location.origin ? url.href : "/";
  } catch {
    return "/";
  }
}
