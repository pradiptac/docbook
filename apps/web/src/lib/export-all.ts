import { requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";

const BATCH = 500;
/** Most rows one export holds; narrow with search or filters for more. */
export const EXPORT_LIMIT = 10_000;

/** Every page of a super-admin list, for the export button. Call only from a server action. */
export async function exportAllForAdmin<T>(load: (take: number, skip: number) => Promise<T[]>): Promise<T[]> {
  const ctx = await getCurrentUserContext();
  if (!ctx) throw new Error("Sign in again to export.");
  requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  const all: T[] = [];
  while (all.length < EXPORT_LIMIT) {
    const batch = await load(BATCH, all.length);
    all.push(...batch);
    if (batch.length < BATCH) break;
  }
  return all;
}
