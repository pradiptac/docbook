import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { ensureIntegrationKeys, getPaymentProvider, processPaymentWebhook, reportError } from "@docbook/business-logic";

/**
 * Razorpay (or sandbox) webhook. Signature verified on the raw body before
 * any ledger write (D-046). Never activate subscriptions/payments from
 * browser redirects alone.
 */
export async function POST(request: Request) {
  await connection();
  const rawBody = await request.text();
  const signature =
    request.headers.get("x-razorpay-signature") ??
    request.headers.get("x-docbook-signature");

  if (!signature?.trim()) {
    return Response.json(
      {
        code: "WEBHOOK_UNSIGNED",
        message: "Missing x-razorpay-signature header.",
      },
      { status: 400 },
    );
  }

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
    null;

  if (!eventId || String(eventId).startsWith("anon_")) {
    return Response.json(
      {
        code: "WEBHOOK_MISSING_EVENT_ID",
        message:
          "Webhook must include a stable event id (payload.id or x-razorpay-event-id).",
      },
      { status: 400 },
    );
  }

  await ensureIntegrationKeys();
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
      // A wrong webhook secret looks like this: people pay and nothing is confirmed.
      reportError(prisma, { source: "web", place: "POST /api/v1/payments/razorpay/webhook", error: new Error(`Payment message rejected: ${result.reason ?? "not handled"}`) });
      return Response.json(
        {
          code: "WEBHOOK_REJECTED",
          message:
            result.reason ??
            "Webhook rejected (invalid signature, missing event id, or unknown payment).",
          result,
        },
        { status: 400 },
      );
    }

    return Response.json(result, { status: 200 });
  } catch (error) {
    console.error("webhook processing error", error);
    reportError(prisma, { source: "web", place: "POST /api/v1/payments/razorpay/webhook", error });
    return Response.json(
      { code: "WEBHOOK_ERROR", message: "Failed to process webhook." },
      { status: 500 },
    );
  }
}
