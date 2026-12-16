import type { PrismaClient } from "@docbook/database";
import type { MeResponse } from "@docbook/shared-types";
import { AuthorizationError } from "../authz/permissions";
import { getMePayload } from "./me";

export async function updatePreferredLocale(
  db: PrismaClient,
  userId: string,
  locale: string,
): Promise<MeResponse> {
  const user = await db.user.update({
    where: { id: userId },
    data: { preferredLocale: locale },
  });
  if (!user) {
    throw new AuthorizationError("USER_NOT_FOUND", "User not found.", 404);
  }
  const me = await getMePayload(db, userId);
  if (!me) {
    throw new AuthorizationError("USER_NOT_FOUND", "User not found.", 404);
  }
  return me;
}
