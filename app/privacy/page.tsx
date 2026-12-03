import type { Metadata } from "next";
import Link from "next/link";
import { COMPANY_INFO } from "@/lib/constants";

/**
 * 개인정보 처리방침 (2026-12-03 제정).
 * 실제 코드 기준으로 작성: 수집 항목은 회원가입·문의·AI 상담·멤버십·AI 서류 작성 폼, 위탁·국외 이전은 사용하는 외부 서비스
 * (Vercel·Supabase 싱가포르, OpenAI·Resend·Google·Microsoft 미국, 비즈엠 국내). 서비스나 외부 업체가 바뀌면 함께 고친다.
 */
export const metadata: Metadata = {
  title: "개인정보 처리방침 | 터치더월드",
  description: "주식회사 터치더월드가 홈페이지에서 처리하는 개인정보의 항목, 목적, 보유 기간, 위탁·국외 이전, 정보주체의 권리를 안내합니다.",
  alternates: { canonical: "/privacy" },
};

const EFFECTIVE = "2026년 12월 3일";

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section id={`s${n}`} className="scroll-mt-24">
      <h2 className="text-lg md:text-xl font-bold text-text-dark">
        {n}. {title}
      </h2>
      <div className="mt-3 space-y-3 text-base leading-[1.7] text-text-dark break-keep">{children}</div>
    </section>
  );
}

function Table({ head, rows }: { head: string[]; rows: (string | React.ReactNode)[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] border-collapse text-sm">
        <thead>
          <tr className="bg-gray-50">
            {head.map((h) => (
              <th key={h} className="border border-gray-200 px-3 py-2 text-left font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className="border border-gray-200 px-3 py-2 align-top">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function PrivacyPage() {
  const c = COMPANY_INFO;
  return (
    <div className="bg-white">
      <article className="container mx-auto max-w-3xl px-4 py-10 sm:py-14 space-y-10">
        <header>
          <h1 className="text-2xl md:text-4xl font-bold text-text-dark">개인정보 처리방침</h1>
          <p className="mt-3 text-base leading-[1.7] text-text-gray break-keep">
            {c.name}(이하 &lsquo;회사&rsquo;)는 「개인정보 보호법」에 따라 이용자의 개인정보를 보호하고 관련 고충을 원활하게 처리하기 위해 다음과 같이
            개인정보 처리방침을 둡니다. 이 방침은 회사 홈페이지(touchtheworld.co.kr)와 홈페이지에서 제공하는 서비스에 적용됩니다.
          </p>
          <p className="mt-2 text-sm text-text-gray">시행일: {EFFECTIVE}</p>
        </header>

        <Section n={1} title="처리하는 개인정보의 항목과 목적">
          <Table
            head={["구분", "항목", "목적"]}
            rows={[
              ["회원가입", "(필수) 아이디, 비밀번호, 이름, 이메일, 휴대전화번호, 학교(기관)명", "회원 식별, 로그인, 본인 확인(이메일·휴대전화 인증), 문의 내역 확인, 서비스 안내"],
              ["소셜 로그인(카카오·네이버·구글)", "이름, 이메일, 프로필 사진 (각 서비스에서 이용자가 제공에 동의한 범위)", "회원 식별과 간편 로그인"],
              ["마케팅 수신(선택)", "이메일, 휴대전화번호, 수신 동의 여부·일시", "교육여행 정보·프로그램 안내(이메일, 카카오 알림톡)"],
              ["견적·상담 문의", "(필수) 학교명, 담당자 이름, 연락처, 이메일 (선택) 직책, 학교 주소, 여행 조건(일정·인원·목적지·숙박·식사·요청 사항 등)", "문의 접수, 일정·견적 안내, 상담 진행 상황 안내"],
              ["AI 상담(챗봇)", "대화 내용, 상담 중 이용자가 적은 이름·연락처·이메일", "상담 답변 제공, 이용자가 요청한 경우 견적 문의 접수·연락"],
              ["교사 멤버십", "(필수) 이름, 학교(기관)명, 이메일 (선택) 학교급, 직책, 연락처, 관심 분야", "멤버십 혜택 제공과 안내"],
              ["AI 서류 작성", "올린 서식 파일과 적은 행사 내용(저장하지 않음), 사용 기록(회원 ID, 사용 시각)", "서식 칸 채우기 제안, 하루 사용 횟수 확인"],
              ["자동 수집", "IP 주소, 쿠키, 접속 일시, 방문 페이지, 기기·브라우저 정보", "로그인 유지, 부정 이용 방지, 방문 통계 분석"],
            ]}
          />
          <p className="text-sm text-text-gray">
            AI 서류 작성에 올리신 파일과 적으신 내용은 칸을 채우는 처리에만 쓰고 회사 서버에 저장하지 않습니다. 학생 이름·연락처 같은 개인정보는 넣지 말아 주세요.
          </p>
        </Section>

        <Section n={2} title="보유 기간">
          <ul className="list-disc space-y-1 pl-5">
            <li>회원 정보, 교사 멤버십 정보, AI 서류 작성 사용 기록: 회원 탈퇴(멤버십 해지) 시까지</li>
            <li>견적·상담 문의, AI 상담 기록: 상담 종료 후 3년 (「전자상거래 등에서의 소비자보호에 관한 법률」에 따른 소비자 불만·분쟁 처리 기록 보존 기간)</li>
            <li>마케팅 수신 동의 정보: 동의 철회 시까지</li>
            <li>다른 법령이 보존을 요구하는 경우에는 그 법령이 정한 기간 동안 보관합니다.</li>
          </ul>
        </Section>

        <Section n={3} title="개인정보의 제3자 제공">
          <p>
            회사는 이용자의 개인정보를 제3자에게 제공하지 않습니다. 다만 여행 계약을 이행하기 위해 숙박·운송·보험 업체 등에 제공해야 하는 경우에는 미리
            제공받는 자, 항목, 목적, 보유 기간을 알리고 별도로 동의를 받으며, 법령에 근거가 있는 경우에는 예외로 합니다.
          </p>
        </Section>

        <Section n={4} title="개인정보 처리 위탁">
          <p>회사는 서비스 운영을 위해 다음 업체에 개인정보 처리를 맡기고 있습니다.</p>
          <Table
            head={["수탁 업체", "맡기는 업무"]}
            rows={[
              ["Vercel Inc.", "홈페이지 서버 운영"],
              ["Supabase Inc.", "데이터베이스 보관"],
              ["OpenAI, L.L.C.", "AI 상담 답변, AI 서류 작성 칸 채우기 처리"],
              ["Resend", "이메일 발송(인증·문의 안내)"],
              ["비즈엠(bizmsg.kr)", "카카오 알림톡 발송(인증번호·문의 안내)"],
            ]}
          />
        </Section>

        <Section n={5} title="개인정보의 국외 이전">
          <p>위 업체 중 일부는 국외에서 개인정보를 처리합니다. 이전은 서비스 이용 시 네트워크를 통해 이루어집니다.</p>
          <Table
            head={["받는 자(국가)", "이전 항목", "목적", "보유 기간"]}
            rows={[
              ["Vercel Inc. (싱가포르 서버, 본사 미국)", "홈페이지 이용 시 처리되는 모든 항목", "서버 운영", "위탁 계약 종료 또는 처리 목적 달성 시까지"],
              ["Supabase Inc. (싱가포르 서버, 본사 미국)", "1항의 저장 항목", "데이터베이스 보관", "2항의 보유 기간"],
              ["OpenAI, L.L.C. (미국)", "AI 상담 대화 내용, AI 서류 작성 서식·행사 내용", "AI 답변·칸 채우기 처리", "OpenAI 정책에 따른 기간(최대 30일) 후 삭제"],
              ["Resend (미국)", "이메일 주소, 이름, 발송 내용", "이메일 발송", "발송 기록 보관 기간"],
              ["Google LLC (미국) · Microsoft Corporation (미국)", "쿠키, 방문 페이지, 기기·브라우저 정보", "방문 통계 분석(Google Analytics, Microsoft Clarity)", "각 업체 정책에 따른 기간"],
            ]}
          />
          <p className="text-sm text-text-gray">
            국외 이전을 원하지 않으시면 AI 상담·AI 서류 작성을 이용하지 않거나, 아래 쿠키 설정으로 방문 통계 수집을 거부하실 수 있습니다. 다만 홈페이지 서버와
            데이터베이스 이전을 거부하시면 회원가입·문의 서비스를 이용하실 수 없습니다.
          </p>
        </Section>

        <Section n={6} title="개인정보의 파기">
          <p>
            보유 기간이 지나거나 처리 목적을 이루면 지체 없이 파기합니다. 전자 파일은 복구할 수 없는 방법으로 삭제하고, 종이 문서는 분쇄하거나 소각합니다. 법령에
            따라 보존해야 하는 정보는 다른 정보와 분리해 보관합니다.
          </p>
        </Section>

        <Section n={7} title="이용자의 권리와 행사 방법">
          <p>
            이용자는 언제든지 자신의 개인정보 열람, 정정, 삭제, 처리 정지, 동의 철회(회원 탈퇴 포함)를 요청할 수 있습니다. 회원 정보와 마케팅 수신 여부는{" "}
            <Link href="/profile" className="text-brand-green-primary underline underline-offset-4">
              프로필
            </Link>
            에서 직접 고치거나 회원 탈퇴를 할 수 있고, 그 밖의 요청은 아래 연락처로 해 주시면 지체 없이 처리합니다. 만 14세 미만 아동의 개인정보는 받지 않습니다.
          </p>
        </Section>

        <Section n={8} title="쿠키 등 자동 수집 장치">
          <p>
            회사는 로그인 유지를 위한 쿠키와, 방문 통계를 위한 Google Analytics·Microsoft Clarity 쿠키를 사용합니다. 브라우저 설정에서 쿠키 저장을 거부할 수
            있으며(예: Chrome 설정 → 개인정보 및 보안 → 서드 파티 쿠키), 이 경우 로그인 등 일부 기능을 쓰지 못할 수 있습니다.
          </p>
        </Section>

        <Section n={9} title="안전성 확보 조치">
          <ul className="list-disc space-y-1 pl-5">
            <li>비밀번호는 복호화할 수 없는 방식(bcrypt)으로 암호화해 저장합니다.</li>
            <li>홈페이지와의 모든 통신은 암호화(HTTPS)되며, 로그인 쿠키는 스크립트로 읽을 수 없게 설정합니다.</li>
            <li>관리자 화면은 권한이 있는 직원만 로그인해 접근할 수 있습니다.</li>
          </ul>
        </Section>

        <Section n={10} title="개인정보 보호책임자와 문의처">
          <ul className="list-disc space-y-1 pl-5">
            <li>개인정보 보호책임자: 대표 {c.representative}</li>
            <li>
              연락처: {c.phone} · {c.email}
            </li>
            <li>주소: {c.address}</li>
          </ul>
          <p>
            개인정보 침해에 대한 신고나 상담은 개인정보침해신고센터(privacy.kisa.or.kr, 국번 없이 118), 개인정보분쟁조정위원회(kopico.go.kr, 1833-6972),
            대검찰청(spo.go.kr, 국번 없이 1301), 경찰청(ecrm.police.go.kr, 국번 없이 182)에도 하실 수 있습니다.
          </p>
        </Section>

        <Section n={11} title="방침의 변경">
          <p>이 방침은 {EFFECTIVE}부터 적용합니다. 내용이 바뀌면 시행 7일 전부터 홈페이지에 알립니다.</p>
        </Section>
      </article>
    </div>
  );
}
