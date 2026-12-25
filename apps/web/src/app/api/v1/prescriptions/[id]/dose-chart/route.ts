import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  doseChartFrom,
  loadPrescriptionForViewer,
} from "@docbook/business-logic";
import { rxTimingText } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Plan H4: the picture dose chart's data for the app. `?lang=hi` words the
 * food timing in that language (`timingText`). Same access as the PDF.
 */
export async function GET(request: Request, context: Ctx) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  try {
    const { id } = await context.params;
    const lang = new URL(request.url).searchParams.get("lang") || "en";
    const { snapshot } = await loadPrescriptionForViewer(
      prisma,
      { userId: authed.userId, isAdmin: authed.roles.includes("SUPER_ADMIN") },
      id,
    );
    const chart = doseChartFrom(snapshot);
    return Response.json({
      ...chart,
      rows: chart.rows.map((r) => ({
        ...r,
        timingText: rxTimingText(r.timing, lang),
      })),
    });
  } catch (error) {
    return jsonError(error);
  }
}
