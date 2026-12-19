import { prisma } from "@docbook/database";
import { listQuestionsForModeration } from "@docbook/business-logic";
import { HEALTH_QUESTION_STATUSES } from "@docbook/validation";
import { meRoute } from "@/lib/me-route";

/** Super Admin: the Q&A moderation queue, by `status`, with search `q`. */
export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  const raw = sp.get("status") ?? "";
  const status = (HEALTH_QUESTION_STATUSES as readonly string[]).includes(raw) ? (raw as (typeof HEALTH_QUESTION_STATUSES)[number]) : undefined;
  return meRoute(() => listQuestionsForModeration(prisma, { status, q: sp.get("q") ?? undefined }), { roles: ["SUPER_ADMIN"] });
}
