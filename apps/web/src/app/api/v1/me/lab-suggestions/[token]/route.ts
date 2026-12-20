import { prisma } from "@docbook/database";
import { getLabSuggestion } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Patient: a doctor's suggested tests behind a one-tap booking link. */
export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return meRoute((userId) => getLabSuggestion(prisma, userId, token));
}
