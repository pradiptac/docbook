import { prisma } from "@docbook/database";
import { listArticleFormOptions } from "@docbook/business-logic";
import { publicRoute } from "@/lib/public-route";

/** Public: specialities and problems (topic tags) for article forms and filters. */
export async function GET() {
  return publicRoute(() => listArticleFormOptions(prisma), { headers: { "cache-control": "public, max-age=300" } });
}
