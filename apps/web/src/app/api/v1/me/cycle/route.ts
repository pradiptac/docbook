import { prisma } from "@docbook/database";
import { getCycle, setCycleSharing } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Your periods, averages and predictions. Private to you. */
export async function GET() {
  return meRoute((userId) => getCycle(prisma, userId));
}

/** `{ shareWithDoctors: boolean }` */
export async function PATCH(request: Request) {
  const b = await readJson(request);
  return meRoute((userId) =>
    setCycleSharing(prisma, userId, b.shareWithDoctors),
  );
}
