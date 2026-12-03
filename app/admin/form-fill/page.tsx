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
      <p className="mt-2 text-sm text-text-gray break-keep">
        학교에서 받은 서식에 문의·상담 내용을 채워 초안을 만듭니다. AI가 칸마다 값과 근거를 제안하면, 확인·수정한 뒤 문서로 받으세요. (베타)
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
