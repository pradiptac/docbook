import { prisma } from "@docbook/database";
import { listOwnReviews } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Reviews of my doctor profile (`?kind=doctor`) or my clinic (`?kind=clinic`). */
export async function GET(request: Request) {
  const kind = new URL(request.url).searchParams.get("kind") === "clinic" ? "clinic" : "doctor";
  return meRoute((userId) => listOwnReviews(prisma, userId, kind));
}
