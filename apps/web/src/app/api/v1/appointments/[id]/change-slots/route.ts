import { prisma } from "@docbook/database";
import { slotsForChange } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Props = { params: Promise<{ id: string }> };

/** `?date=YYYY-MM-DD`: free slots to move this visit to. */
export async function GET(request: Request, { params }: Props) {
  const { id } = await params;
  const date = new URL(request.url).searchParams.get("date") ?? "";
  return meRoute((userId) => slotsForChange(prisma, userId, id, date));
}
