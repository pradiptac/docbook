import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  processAbdmCallback,
  type AbdmCallbackKind,
} from "@docbook/business-logic";
import { jsonError } from "@/lib/api-auth";

const KINDS = new Set<AbdmCallbackKind>([
  "consent-request",
  "consent-notify",
  "care-context",
]);

type Params = { params: Promise<{ kind: string }> };

/**
 * ABDM HIU/HIP inbound callbacks (D-049).
 * Verify signature when ABDM_CALLBACK_SECRET / ABDM_CLIENT_SECRET is set.
 */
export async function POST(request: Request, { params }: Params) {
  await connection();
  const { kind: rawKind } = await params;
  if (!KINDS.has(rawKind as AbdmCallbackKind)) {
    return Response.json(
      {
        code: "NOT_FOUND",
        message:
          "Unknown ABDM callback kind. Use consent-request, consent-notify, or care-context.",
      },
      { status: 404 },
    );
  }

  const rawBody = await request.text();
  let payload: Record<string, unknown> = {};
  try {
    payload = rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {};
  } catch {
    return Response.json(
      { code: "VALIDATION_ERROR", message: "Callback body must be JSON." },
      { status: 400 },
    );
  }

  try {
    const result = await processAbdmCallback(
      prisma,
      rawKind as AbdmCallbackKind,
      payload,
      request.headers,
      rawBody,
    );
    return Response.json(result, {
      status: result.duplicate ? 200 : 201,
      headers: { "cache-control": "no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
