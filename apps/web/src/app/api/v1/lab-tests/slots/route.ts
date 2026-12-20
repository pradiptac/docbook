import { prisma } from "@docbook/database";
import { listLabSlots } from "@docbook/business-logic";
import { publicRoute } from "@/lib/public-route";

/** Open collection or visit times at a lab: `clinicSlug`, `mode` (HOME or LAB_VISIT), `date` (YYYY-MM-DD). */
export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  return publicRoute(() => listLabSlots(prisma, Object.fromEntries(sp.entries())));
}
