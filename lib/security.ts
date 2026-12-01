/**
 * 보안 유틸리티 함수
 * XSS 방지, 입력 검증 등
 */

/**
 * 텍스트 입력 정리 (앞뒤 공백 제거, 연속 공백 제거)
 */
export function sanitizeText(input: string): string {
  return input.trim().replace(/\s+/g, " ");
}

/** 여러 줄 글 정리 — 줄바꿈은 남기고 줄 안의 공백과 빈 줄만 줄인다 */
export function sanitizeMultiline(input: string): string {
  return input
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/[^\S\n]+/g, " "))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * 이메일 형식 검증
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * XSS 패턴 검사 — 실행될 수 있는 태그만 막는다.
 * 예전엔 "on글자=" 모양을 모두 막아 utm_content=, month= 같은 주소를 붙여 넣은 문의가 거절됐다 (2026-12-01).
 * 화면(React)과 메일(escapeHtml)은 어차피 글자로만 보여 준다.
 */
export function containsXss(input: string): boolean {
  return [
    /<\s*\/?\s*(script|iframe|object|embed)\b/i,
    /<[^>]*\son\w+\s*=/i, // <img onerror=...>
    /javascript\s*:/i,
  ].some((pattern) => pattern.test(input));
}

/**
 * 입력 검증 및 정리
 */
export function validateAndSanitize(
  input: string,
  options: {
    maxLength?: number;
    minLength?: number;
    allowHtml?: boolean;
    required?: boolean;
    multiline?: boolean;
  } = {}
): { valid: boolean; sanitized?: string; error?: string } {
  const {
    maxLength = 10000,
    minLength = 0,
    allowHtml = false,
    required = false,
    multiline = false,
  } = options;

  // 필수 검증
  if (required && !input) {
    return { valid: false, error: "필수 입력 항목입니다." };
  }

  if (!input) {
    return { valid: true, sanitized: "" };
  }

  // 길이 검증
  if (input.length > maxLength) {
    return {
      valid: false,
      error: `최대 ${maxLength}자까지 입력 가능합니다.`,
    };
  }

  if (input.length < minLength) {
    return {
      valid: false,
      error: `최소 ${minLength}자 이상 입력해야 합니다.`,
    };
  }

  // XSS 검사
  if (!allowHtml && containsXss(input)) {
    return { valid: false, error: "허용되지 않은 문자가 포함되어 있습니다." };
  }

  // 정리
  const sanitized = allowHtml ? input : multiline ? sanitizeMultiline(input) : sanitizeText(input);

  return { valid: true, sanitized };
}

