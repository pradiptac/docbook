import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  ensureIntegrationKeys,
  getTwilioAuthToken,
  processWhatsAppInbound,
  verifyTwilioWhatsAppSignature,
} from "@docbook/business-logic";

/**
 * Twilio WhatsApp inbound webhook.
 * Validates X-Twilio-Signature, then BOOK/CONFIRM commands via BL.
 */
export async function POST(request: Request) {
  await connection();

  await ensureIntegrationKeys();
  const authToken = getTwilioAuthToken();
  const isProd = process.env.NODE_ENV === "production";
  if (!authToken) {
    if (isProd) {
      return Response.json(
        {
          code: "WHATSAPP_UNSIGNED",
          message: "The Twilio auth token is required in production.",
        },
        { status: 503, headers: { "cache-control": "no-store" } },
      );
    }
  }

  const contentType = request.headers.get("content-type") ?? "";
  const params: Record<string, string> = {};

  if (contentType.includes("application/x-www-form-urlencoded")) {
    const form = await request.formData();
    form.forEach((value, key) => {
      if (typeof value === "string") params[key] = value;
    });
  } else if (contentType.includes("application/json")) {
    const json = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (json) {
      for (const [key, value] of Object.entries(json)) {
        if (typeof value === "string") params[key] = value;
      }
    }
  } else {
    const raw = await request.text();
    if (raw) {
      const search = new URLSearchParams(raw);
      search.forEach((value, key) => {
        params[key] = value;
      });
    }
  }

  const signature = request.headers.get("x-twilio-signature");
  const publicUrl =
    process.env.TWILIO_WEBHOOK_URL?.trim() ||
    `${process.env.BETTER_AUTH_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000"}/api/v1/notifications/whatsapp/inbound`;

  if (authToken) {
    const ok = verifyTwilioWhatsAppSignature({
      authToken,
      url: publicUrl,
      params,
      signature,
    });
    if (!ok) {
      return Response.json(
        {
          code: "WHATSAPP_BAD_SIGNATURE",
          message: "Invalid Twilio signature.",
        },
        { status: 403, headers: { "cache-control": "no-store" } },
      );
    }
  }

  const fromRaw = params.From ?? params.from ?? "";
  const body = params.Body ?? params.body ?? "";
  const fromPhone = fromRaw.replace(/^whatsapp:/i, "").trim();
  if (!fromPhone || !body.trim()) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "From and Body are required.",
      },
      { status: 400, headers: { "cache-control": "no-store" } },
    );
  }

  const result = await processWhatsAppInbound(prisma, {
    fromPhone,
    body,
    providerSid: params.MessageSid ?? params.SmsSid,
  });

  const reply = result.reply.replace(/[<>&]/g, (ch) => {
    if (ch === "<") return "&lt;";
    if (ch === ">") return "&gt;";
    if (ch === "&") return "&amp;";
    return "&apos;";
  });

  const twiml = `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${reply}</Message></Response>`;
  return new Response(twiml, {
    status: 200,
    headers: {
      "content-type": "text/xml; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
