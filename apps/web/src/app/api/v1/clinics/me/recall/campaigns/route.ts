import { prisma } from "@docbook/database";
import {
  listRecallCampaigns,
  previewRecallCampaign,
  sendRecallCampaign,
} from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";
import { clinicScope } from "@/lib/growth-scope";

/**
 * Past recall campaigns with how many patients booked afterwards. With
 * `?preview=1` (and `reason`, `doctor`): how many a campaign would reach now.
 */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  return meRoute(
    async (userId) => {
      const scope = await clinicScope(userId);
      if (q.get("preview")) {
        const p = await previewRecallCampaign(prisma, scope, {
          reason: q.get("reason"),
          doctorSlug: q.get("doctor"),
        });
        return { reach: p.rows.length, skipped: p.skipped };
      }
      return listRecallCampaigns(prisma, scope);
    },
    { roles: ["CLINIC_OWNER", "SUPER_ADMIN"] },
  );
}

/** Send the recall message to everyone matching. Body: `reason?`, `doctorSlug?` (clinic), `message?` (up to 300 characters). */
export async function POST(request: Request) {
  const body = await readJson(request);
  return meRoute(
    async (userId) =>
      sendRecallCampaign(prisma, userId, await clinicScope(userId), body),
    { roles: ["CLINIC_OWNER", "SUPER_ADMIN"], status: 201 },
  );
}
