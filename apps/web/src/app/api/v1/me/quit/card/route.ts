import { prisma } from "@docbook/database";
import { AuthorizationError, myQuit } from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";
import { yearCardImage } from "@/lib/year-card";

/** PNG share card of the person's quit progress (counts only, no name). */
export async function GET() {
  const authz = await requireSessionUser(["PATIENT"]);
  if (authz instanceof Response) return authz;
  try {
    const v = await myQuit(prisma, authz.userId);
    const p = v.progress;
    if (!v.plan || !p?.started)
      throw new AuthorizationError(
        "NOT_FOUND",
        "Your quit plan hasn't started yet.",
        404,
      );
    return yearCardImage({
      title:
        p.freeDays === 1
          ? "1 day tobacco-free"
          : `${p.freeDays} days tobacco-free`,
      subtitle: "One day at a time",
      stats: [
        { key: "free", label: "Tobacco-free days", value: p.freeDays },
        { key: "streak", label: "Days in a row", value: p.streak },
        {
          key: "saved",
          label: "Money saved",
          value: p.moneySaved ? p.moneyLabel : 0,
        },
        {
          key: "skipped",
          label: v.plan.smokes ? "Not smoked" : "Not used",
          value: p.notUsed,
        },
        {
          key: "milestone",
          label: "Milestone reached (days)",
          value: p.milestone ?? 0,
        },
      ],
    });
  } catch (e) {
    return jsonError(e);
  }
}
