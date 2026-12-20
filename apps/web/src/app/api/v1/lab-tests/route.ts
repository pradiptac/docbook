import { prisma } from "@docbook/database";
import { listLabCatalogue } from "@docbook/business-logic";
import { publicRoute } from "@/lib/public-route";

/** Lab tests and packages from partner labs: `q`, `concern`, `city`, `lab`, `kind`, `limit`, `offset`. */
export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams;
  return publicRoute(() => listLabCatalogue(prisma, Object.fromEntries([...sp.entries()].filter(([, v]) => v !== ""))));
}
