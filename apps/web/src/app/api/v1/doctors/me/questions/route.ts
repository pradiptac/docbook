import { prisma } from "@docbook/database";
import { listDoctorQuestions } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Doctor's open questions in their specialities (`tab=open`) or the ones they answered (`tab=answered`). */
export async function GET(request: Request) {
  const tab = new URL(request.url).searchParams.get("tab") === "answered" ? "answered" : "open";
  return meRoute((userId) => listDoctorQuestions(prisma, userId, { tab }), { roles: ["DOCTOR"] });
}
