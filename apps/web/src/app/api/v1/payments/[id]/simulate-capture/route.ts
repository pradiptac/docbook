import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  getPaymentForUser,
  getPaymentProvider,
  simulateSandboxCapture,
  toPaymentDto,
} from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

type Props = { params: Promise<{ id: string }> };

/** Local/CI helper — rejected when RAZORPAY credentials are configured. */
export async function POST(_request: Request, { params }: Props) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;
  const { id } = await params;

  try {
    await getPaymentForUser(prisma, authed.userId, id);
    const result = await simulateSandboxCapture(
      prisma,
      id,
      getPaymentProvider(),
    );
    const payment = await getPaymentForUser(prisma, authed.userId, id);
    return Response.json(
      { result, payment: toPaymentDto(payment) },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
