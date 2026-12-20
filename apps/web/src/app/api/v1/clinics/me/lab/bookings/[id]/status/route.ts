import { prisma } from "@docbook/database";
import { updateLabBookingStatus } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Lab staff: move an order on `{ status: SAMPLE_COLLECTED | PROCESSING | COMPLETED }`. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return meRoute(async (userId) => updateLabBookingStatus(prisma, userId, id, await readJson(request)));
}
