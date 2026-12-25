import { prisma } from "@docbook/database";
import { removeExpiredCabinetItems } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Remove every expired medicine at once, after throwing them out. */
export async function DELETE() {
  return meRoute((userId) => removeExpiredCabinetItems(prisma, userId));
}
