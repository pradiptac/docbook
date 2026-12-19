import { prisma } from "@docbook/database";
import { listQuestionFormOptions } from "@docbook/business-logic";
import { publicRoute } from "@/lib/public-route";

/** Public: specialities and problems for the ask form's dropdowns. */
export async function GET() {
  return publicRoute(() => listQuestionFormOptions(prisma), { headers: { "cache-control": "public, max-age=300" } });
}
