import { prisma } from "@docbook/database";
import { cancelHealthEventSignup } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

/** Plan K1: give up a place or leave the waitlist. The next person waiting gets the place. */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return meRoute((userId) => cancelHealthEventSignup(prisma, userId, id), {
    roles: ["PATIENT"],
  });
}
