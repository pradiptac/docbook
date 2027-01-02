import { prisma } from "@docbook/database";
import { getTestGuidePage } from "@docbook/business-logic";
import { publicRoute } from "@/lib/public-route";

/** One test: what it measures, how to prepare, usual ranges and what a result can mean. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return publicRoute(() => getTestGuidePage(prisma, slug));
}
