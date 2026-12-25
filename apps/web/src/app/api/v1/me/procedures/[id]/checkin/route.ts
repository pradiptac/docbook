import { prisma } from "@docbook/database";
import { saveProcedureCheckin } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan J2: today's recovery check-in, or a change to it: `{ pain: 0-10, fever: boolean, bleeding: "none" | "some" | "heavy", swelling: "none" | "same" | "worse", note? }`. Warning signs alert the doctor and return the clinic's phone. `?lang=hi` for Hindi labels. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const lang =
    new URL(request.url).searchParams.get("lang") === "hi" ? "hi" : "en";
  return meRoute(
    async (userId) =>
      saveProcedureCheckin(prisma, userId, id, await readJson(request), lang),
    { roles: ["PATIENT"] },
  );
}
