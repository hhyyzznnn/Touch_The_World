"use server";

import { prisma } from "./prisma";
import { Resend } from "resend";
import { sendConsultingCompleteAlimtalk } from "./kakao-alimtalk";
import { getAdminRecipients } from "./email";
import { canNotifyCustomer, LEAD_NOTIFY_DAILY_CAP, LEAD_NOTIFY_PER_IP, LEAD_NOTIFY_WINDOW_MS } from "./lead-notify";
import { checkRateLimit } from "./rate-limit";

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

interface ConsultingSummary {
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  category: string;
  participantCount?: number;
  region?: string;
  expectedDate?: string;
  purpose?: string;
  hasInstructor?: boolean;
  preferredTransport?: string;
  mealPreference?: string;
  specialRequests?: string;
  estimatedBudget?: number;
  estimatedQuote?: string;
  canQuoteImmediately?: boolean;
}

function escapeHtml(value: unknown): string {
  const text = String(value ?? "");
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeHtmlWithLineBreaks(value: unknown): string {
  return escapeHtml(value).replace(/\n/g, "<br/>");
}

function formatBudget(value?: number): string {
  if (typeof value !== "number") return "미입력";
  return `${value.toLocaleString("ko-KR")}원`;
}

// 알림톡 발송 자리 예약을 한 번에 하나씩만 처리하기 위한 DB 잠금 번호 (임의의 고정값)
const NOTIFY_LOCK_KEY = 20261201;

/**
 * 고객 알림톡을 보내도 되는지 확인하고 발송 자리를 먼저 차지한다.
 * 확인과 예약(kakaoSentAt) 사이에 다른 요청이 끼어들지 못하게 잠그고,
 * 발송이 실패해도 실제로 갔을 수 있으므로 자리를 돌려주지 않는다.
 */
async function reserveCustomerNotice(
  logId: string,
  data: { contactName?: string; contactPhone?: string; summary?: string; notify?: { typedPhone?: string; clientIP: string } },
): Promise<boolean> {
  const check = {
    explicitRequest: Boolean(data.notify),
    contactName: data.contactName,
    contactPhone: data.contactPhone,
    summary: data.summary,
    typedPhone: data.notify?.typedPhone,
  };
  if (!canNotifyCustomer({ ...check, ipAllowed: true })) return false;
  const ip = await checkRateLimit(`lead-notify:${data.notify?.clientIP ?? "unknown"}`, LEAD_NOTIFY_PER_IP, LEAD_NOTIFY_WINDOW_MS);
  if (!ip.allowed) return false;

  const now = new Date();
  const since = new Date(now.getTime() - LEAD_NOTIFY_WINDOW_MS);
  // 잠근 뒤의 조건부 갱신 한 번으로 확인과 예약을 끝낸다. 갱신된 행이 없으면 보내지 않는다.
  const [, reserved] = await prisma.$transaction([
    prisma.$executeRaw`SELECT pg_advisory_xact_lock(${NOTIFY_LOCK_KEY}::bigint)`,
    prisma.$executeRaw`
      UPDATE "ConsultingLog" SET "kakaoSentAt" = ${now}
      WHERE "id" = ${logId}
        AND NOT EXISTS (SELECT 1 FROM "ConsultingLog"
          WHERE "contactPhone" = ${data.contactPhone} AND "id" <> ${logId} AND "createdAt" >= ${since})
        AND (SELECT count(*) FROM "ConsultingLog" WHERE "kakaoSentAt" >= ${since}) < ${LEAD_NOTIFY_DAILY_CAP}`,
  ]);
  return reserved === 1;
}

/**
 * 상담 로그 저장
 */
export async function saveConsultingLog(data: {
  sessionId: string;
  userId?: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  category?: string;
  participantCount?: number;
  region?: string;
  expectedDate?: string;
  purpose?: string;
  hasInstructor?: boolean;
  preferredTransport?: string;
  mealPreference?: string;
  specialRequests?: string;
  estimatedBudget?: number;
  estimatedQuote?: string;
  canQuoteImmediately?: boolean;
  conversation: Array<{ role: string; content: string; timestamp: string }>;
  summary?: string;
  /** 고객 알림톡 조건 — 없으면(자동으로 뽑은 연락처) 보내지 않는다 (lib/lead-notify.ts) */
  notify?: { typedPhone?: string; clientIP: string };
}) {
  try {
    const log = await prisma.consultingLog.create({
      data: {
        sessionId: data.sessionId,
        userId: data.userId,
        contactName: data.contactName,
        contactPhone: data.contactPhone,
        contactEmail: data.contactEmail,
        category: data.category,
        participantCount: data.participantCount,
        region: data.region,
        expectedDate: data.expectedDate,
        purpose: data.purpose,
        hasInstructor: data.hasInstructor,
        preferredTransport: data.preferredTransport,
        mealPreference: data.mealPreference,
        specialRequests: data.specialRequests,
        estimatedBudget: data.estimatedBudget ? BigInt(data.estimatedBudget) : null,
        estimatedQuote: data.estimatedQuote,
        canQuoteImmediately: data.canQuoteImmediately || false,
        conversation: data.conversation as any,
        summary: data.summary,
      },
    });

    // 고객 알림톡 — 남의 번호로 보내는 데 쓰이지 않도록 lib/lead-notify.ts 조건을 모두 통과할 때만
    if (data.notify && data.contactPhone && data.summary) {
      try {
        if (!(await reserveCustomerNotice(log.id, data))) return { success: true, id: log.id };
        const kakaoResult = await sendConsultingCompleteAlimtalk(
          data.contactPhone.replace(/[^0-9]/g, ""), // 하이픈 제거
          data.category || "미선택",
          data.summary
        );

        if (kakaoResult.success) {
          await prisma.consultingLog.update({
            where: { id: log.id },
            data: { kakaoSent: true },
          });
        } else {
          console.warn("카카오 알림톡 발송 실패 (무시):", kakaoResult.error);
        }
      } catch (error) {
        console.error("카카오 알림톡 발송 실패 (무시):", error);
      }
    }

    return { success: true, id: log.id };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("상담 로그 저장 실패:", errorMessage);
    return { success: false, error: errorMessage };
  }
}

/**
 * 상담 요약 이메일 발송
 */
export async function sendConsultingSummaryEmail(summary: ConsultingSummary) {
  try {
    if (!resend) {
      console.log("📧 상담 요약 이메일 (개발 모드):", summary);
      return { success: true, skipped: true };
    }

    // 문의 폼 알림과 같은 수신자(ADMIN_EMAIL + ADMIN_CC_EMAILS). 예전엔 ADMIN_CC_EMAILS가 빠져 담당자가 리드 메일을 못 받았다.
    const adminEmail = getAdminRecipients();
    const baseUrl = process.env.NEXTAUTH_URL || "http://localhost:3000";
    const adminConsultingUrl = `${baseUrl}/admin`;
    const adminInquiriesUrl = `${baseUrl}/admin/inquiries`;
    const contactPhoneDigits = summary.contactPhone?.replace(/\D/g, "");
    const contactPhoneHref = contactPhoneDigits ? `tel:${contactPhoneDigits}` : "";
    const contactEmailHref = summary.contactEmail ? `mailto:${summary.contactEmail}` : "";

    const categoryText = summary.category || "미선택";
    const regionText = summary.region || "미입력";
    const participantText = summary.participantCount ? `${summary.participantCount}명` : "미입력";
    const purposeText = summary.purpose || "미입력";
    const scheduleText = summary.expectedDate || "미입력";
    const instructorText =
      summary.hasInstructor !== undefined
        ? summary.hasInstructor
          ? "필요"
          : "불필요"
        : "미입력";
    const transportText = summary.preferredTransport || "미입력";
    const mealText = summary.mealPreference || "없음";
    const specialText = summary.specialRequests || "없음";
    const quoteText = summary.estimatedQuote || "미입력";
    const immediateQuoteText = summary.canQuoteImmediately ? "가능" : "추가 확인 필요";
    const budgetText = formatBudget(summary.estimatedBudget);

    const summaryText = `[고객 유형/카테고리]
${categoryText}

[예상 인원 및 지역]
인원: ${participantText}
지역: ${regionText}
일정: ${scheduleText}

[연락처]
담당자명: ${summary.contactName || "미입력"}
전화번호: ${summary.contactPhone || "미입력"}
이메일: ${summary.contactEmail || "미입력"}

[핵심 요구사항 및 커스텀 요청]
목적/성격: ${purposeText}
인솔자: ${instructorText}
이동수단: ${transportText}
식사 취향: ${mealText}
특별 요구사항: ${specialText}

[견적 정보]
예상 예산: ${budgetText}
예상 견적가: ${quoteText}
즉시 견적 가능: ${immediateQuoteText}`;

    const renderRow = (label: string, value: string, isMultiline = false) => `
      <tr>
        <td style="padding: 10px 0; width: 140px; color: #5f6368; font-weight: 600; vertical-align: top;">${escapeHtml(label)}</td>
        <td style="padding: 10px 0; color: #202124; line-height: 1.5;">
          ${isMultiline ? escapeHtmlWithLineBreaks(value) : escapeHtml(value)}
        </td>
      </tr>
    `;

    const { data, error } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || "no-reply@touchtheworld.co.kr",
      to: adminEmail,
      ...(summary.contactEmail ? { replyTo: summary.contactEmail } : {}),
      subject: `[AI 상담 리드] ${categoryText} / ${regionText} / ${participantText}`,
      text: summaryText,
      html: `
        <div style="margin: 0; padding: 24px 0; background: #f3f6f4; font-family: Arial, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; color: #202124;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 720px; margin: 0 auto;">
            <tr>
              <td style="padding: 0 16px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background: #ffffff; border: 1px solid #d7e4dc; border-radius: 14px; overflow: hidden;">
                  <tr>
                    <td style="padding: 20px 24px; background: #2E6D45; color: #ffffff;">
                      <div style="font-size: 12px; opacity: 0.92; margin-bottom: 6px;">Touch The World · AI Consulting Lead</div>
                      <div style="font-size: 22px; font-weight: 700; line-height: 1.3;">AI 상담 리드가 접수되었습니다</div>
                      <div style="font-size: 13px; opacity: 0.9; margin-top: 8px;">${escapeHtml(categoryText)} / ${escapeHtml(regionText)} / ${escapeHtml(participantText)}</div>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding: 20px 24px 10px;">
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background: #f8faf8; border: 1px solid #e3ece7; border-radius: 10px; padding: 12px;">
                        ${renderRow("담당자명", summary.contactName || "미입력")}
                        ${renderRow("전화번호", summary.contactPhone || "미입력")}
                        ${renderRow("이메일", summary.contactEmail || "미입력")}
                      </table>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding: 8px 24px;">
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top: 1px solid #edf2ef;">
                        ${renderRow("카테고리", categoryText)}
                        ${renderRow("예상 인원", participantText)}
                        ${renderRow("희망 지역", regionText)}
                        ${renderRow("희망 일정", scheduleText)}
                        ${renderRow("목적/성격", purposeText)}
                        ${renderRow("인솔자 필요", instructorText)}
                        ${renderRow("이동수단", transportText)}
                        ${renderRow("식사 취향", mealText)}
                        ${renderRow("특별 요구사항", specialText, true)}
                      </table>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding: 8px 24px 20px;">
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background: #f8faf8; border: 1px solid #e3ece7; border-radius: 10px; padding: 12px;">
                        ${renderRow("예상 예산", budgetText)}
                        ${renderRow("예상 견적가", quoteText, true)}
                        ${renderRow("즉시 견적 가능", immediateQuoteText)}
                      </table>
                    </td>
                  </tr>

                  <tr>
                    <td style="padding: 0 24px 24px;">
                      <div style="text-align: center;">
                        <a href="${adminConsultingUrl}"
                           style="display: inline-block; margin: 0 4px 8px; padding: 11px 16px; background: #2E6D45; color: #ffffff; text-decoration: none; border-radius: 8px; font-size: 13px; font-weight: 600;">
                          관리자에서 확인
                        </a>
                        <a href="${adminInquiriesUrl}"
                           style="display: inline-block; margin: 0 4px 8px; padding: 11px 16px; background: #ffffff; color: #2E6D45; border: 1px solid #2E6D45; text-decoration: none; border-radius: 8px; font-size: 13px; font-weight: 600;">
                          문의 목록 바로가기
                        </a>
                        ${contactPhoneHref
                          ? `<a href="${contactPhoneHref}"
                               style="display: inline-block; margin: 0 4px 8px; padding: 11px 16px; background: #ffffff; color: #2E6D45; border: 1px solid #2E6D45; text-decoration: none; border-radius: 8px; font-size: 13px; font-weight: 600;">
                               전화 연결
                             </a>`
                          : ""}
                        ${contactEmailHref
                          ? `<a href="${contactEmailHref}"
                               style="display: inline-block; margin: 0 4px 8px; padding: 11px 16px; background: #ffffff; color: #2E6D45; border: 1px solid #2E6D45; text-decoration: none; border-radius: 8px; font-size: 13px; font-weight: 600;">
                               이메일 작성
                             </a>`
                          : ""}
                      </div>
                      <div style="margin-top: 14px; font-size: 12px; color: #7a8288; text-align: center;">
                        이 메일은 AI 상담 대화에서 자동 생성되었습니다.
                      </div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </div>
      `,
    });

    if (error) {
      throw new Error(`이메일 발송 실패: ${error.message}`);
    }

    return { success: true, data };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error("이메일 발송 실패:", errorMessage);
    return { success: false, error: errorMessage };
  }
}
