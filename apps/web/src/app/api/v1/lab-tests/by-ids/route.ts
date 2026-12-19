import { prisma } from "@docbook/database";
import { getLabTestsByIds } from "@docbook/business-logic";
import { publicRoute } from "@/lib/public-route";

/** Cart lookup: `ids` is a comma-separated list of test ids (up to 30). */
export async function GET(request: Request) {
  const ids = (new URL(request.url).searchParams.get("ids") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return publicRoute(async () => ({ results: await getLabTestsByIds(prisma, ids) }));
}
