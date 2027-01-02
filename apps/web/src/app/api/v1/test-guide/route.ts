import { prisma } from "@docbook/database";
import { listTestGuide } from "@docbook/business-logic";
import { publicRoute } from "@/lib/public-route";

/** Every test in the lab test guide, with its topics. */
export async function GET() {
  return publicRoute(() => listTestGuide(prisma));
}
