import { prisma } from "@docbook/database";
import { linkRegistryPatients, unlinkRegistryPatient } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Treat `aliasKey` as the same person as `primaryKey`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => {
      const b = await readJson(request);
      return linkRegistryPatients(prisma, userId, String(b.primaryKey ?? ""), String(b.aliasKey ?? ""));
    },
    { roles: ["CLINIC_OWNER", "SUPER_ADMIN"] },
  );
}

/** `{ aliasKey }`: undo a merge. */
export async function DELETE(request: Request) {
  return meRoute(async (userId) => unlinkRegistryPatient(prisma, userId, String((await readJson(request)).aliasKey ?? "")), {
    roles: ["CLINIC_OWNER", "SUPER_ADMIN"],
  });
}
