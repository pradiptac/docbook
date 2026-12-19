import { prisma } from "@docbook/database";
import { addHealthRecord, healthTimeline, listHealthRecords, listVitals } from "@docbook/business-logic";
import { meRoute, readUpload } from "@/lib/me-route";

function memberFilter(request: Request): string | null | undefined {
  const m = new URL(request.url).searchParams.get("member");
  if (!m || m === "all") return undefined;
  return m === "self" ? null : m;
}

/** Records, timeline and vitals for the health record page. `?member=all|self|<familyMemberId>` */
export async function GET(request: Request) {
  return meRoute(async (userId) => {
    const familyMemberId = memberFilter(request);
    const [records, timeline, vitals] = await Promise.all([
      listHealthRecords(prisma, userId, { familyMemberId }),
      healthTimeline(prisma, userId, { familyMemberId }),
      listVitals(prisma, userId, { familyMemberId }),
    ]);
    return { ...records, timeline, vitals };
  });
}

/** Multipart upload: file, title, kind, recordDate, familyMemberId. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => {
      const up = await readUpload(request);
      return addHealthRecord(prisma, userId, {
        body: up.body,
        fileName: up.fileName,
        title: up.field("title"),
        kind: up.field("kind"),
        recordDate: up.field("recordDate"),
        familyMemberId: up.field("familyMemberId"),
      });
    },
    { status: 201 },
  );
}
