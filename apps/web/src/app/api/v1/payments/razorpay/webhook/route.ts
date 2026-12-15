import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getPaymentProvider, processPaymentWebhook } from "@docbook/business-logic";

/**
 * Razorpay (or sandbox) webhook. Signature verified on the raw body.
 * Never activate subscriptions/payments from browser redirects alone.
 */
export async function POST(request: Request) {
  await connection();
  const rawBody = await request.text();
  const signature =
    request.headers.get("x-razorpay-signature") ??
    request.headers.get("x-docbook-signature");

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return Response.json(
      { code: "INVALID_JSON", message: "Webhook body must be JSON." },
      { status: 400 },
    );
  }

  const eventType =
    (payload as { event?: string }).event ??
    request.headers.get("x-razorpay-event") ??
    "unknown";
  const eventId =
    (payload as { id?: string }).id ??
    request.headers.get("x-razorpay-event-id") ??
    `anon_${Date.now()}`;

  const provider = getPaymentProvider();

  try {
    const result = await processPaymentWebhook(
      prisma,
      {
        provider: provider.name,
        eventId: String(eventId),
        eventType: String(eventType),
        rawBody,
        signature,
        payload,
      },
      provider,
    );

    if (result.status === "FAILED") {
      return Response.json(
        {
          code: "WEBHOOK_REJECTED",
          message: "Webhook rejected (invalid signature or unknown payment).",
          result,
        },
        { status: 400 },
      );
    }

    return Response.json(result, { status: 200 });
  } catch (error) {
    console.error("webhook processing error", error);
    return Response.json(
      { code: "WEBHOOK_ERROR", message: "Failed to process webhook." },
      { status: 500 },
    );
  }
}
