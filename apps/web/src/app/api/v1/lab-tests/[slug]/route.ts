import { prisma } from "@docbook/database";
import { getLabTestPage } from "@docbook/business-logic";
import { publicRoute } from "@/lib/public-route";

/** One lab test or package with its lab and more tests from the same lab. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return publicRoute(() => getLabTestPage(prisma, slug));
}
