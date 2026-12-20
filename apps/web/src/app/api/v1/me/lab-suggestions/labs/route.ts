import { prisma } from "@docbook/database";
import { listLabsForSuggestion } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Doctor: partner labs and their tests to suggest from. */
export async function GET() {
  return meRoute(() => listLabsForSuggestion(prisma), { roles: ["DOCTOR"] });
}
