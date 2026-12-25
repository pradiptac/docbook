import { prisma } from "@docbook/database";
import { setHealthCheckShared } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Plan G2: share a check result with your doctors (shown in their pre-visit brief), or stop: `{ shared: boolean }`. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return meRoute(
    async (userId) =>
      setHealthCheckShared(prisma, userId, id, await readJson(request)),
    {
      roles: ["PATIENT"],
    },
  );
}
