import { prisma } from "@docbook/database";
import { visitChangeInfo } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Props = { params: Promise<{ id: string }> };

/** What the patient may change on their visit and what a cancel would refund. */
export async function GET(_request: Request, { params }: Props) {
  const { id } = await params;
  return meRoute((userId) => visitChangeInfo(prisma, userId, id));
}
