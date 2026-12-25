import { prisma } from "@docbook/database";
import { createNoteTemplate, listNoteTemplates } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Your visit-note templates (most used first) and ready-made ones you have not added. */
export async function GET() {
  return meRoute((userId) => listNoteTemplates(prisma, userId), {
    roles: ["DOCTOR"],
  });
}

/** `{ title, chiefComplaint?, examination?, assessment?, plan? }` */
export async function POST(request: Request) {
  const b = await readJson(request);
  return meRoute(
    (userId) =>
      createNoteTemplate(prisma, userId, {
        title: b.title,
        chiefComplaint: b.chiefComplaint,
        examination: b.examination,
        assessment: b.assessment,
        plan: b.plan,
      }),
    { roles: ["DOCTOR"], status: 201 },
  );
}
