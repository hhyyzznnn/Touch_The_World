import { prisma } from "@/lib/prisma";
import { FormFillTool } from "@/components/admin/FormFillTool";

export const dynamic = "force-dynamic";

export default async function FormFillPage() {
  const inquiries = await prisma.inquiry.findMany({
    where: { archivedAt: null },
    select: { id: true, schoolName: true, destination: true, participantCount: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl sm:text-3xl font-bold">AI 서류 작성</h1>
      <p className="mt-2 text-sm text-gray-600 break-keep">
        학교에서 받은 서식(HWPX·DOCX)을 올리면, 문의·상담 내용을 근거로 채울 칸과 값을 제안합니다. 값을 확인·수정한 뒤 문서를 만드세요.
        한글 파일(.hwp)은 한글에서 &lsquo;다른 이름으로 저장 → HWPX&rsquo;로 바꿔 올려 주세요.
      </p>
      <FormFillTool
        inquiries={inquiries.map((i) => ({
          id: i.id,
          label: [
            i.createdAt.toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" }),
            i.schoolName,
            i.destination,
            i.participantCount ? `${i.participantCount}명` : null,
          ]
            .filter(Boolean)
            .join(" · "),
        }))}
      />
    </div>
  );
}
