import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { issueClientCredentialsToken } from "@docbook/business-logic";
import { oauthTokenRequestSchema } from "@docbook/validation";
import { jsonError } from "@/lib/api-auth";

/**
 * OAuth2 client_credentials token endpoint (D-048).
 * Accepts JSON or form-urlencoded bodies.
 */
export async function POST(request: Request) {
  await connection();

  const contentType = request.headers.get("content-type") ?? "";
  let raw: Record<string, unknown> = {};
  try {
    if (contentType.includes("application/x-www-form-urlencoded")) {
      const form = await request.formData();
      raw = Object.fromEntries(
        [...form.entries()].map(([k, v]) => [k, String(v)]),
      );
    } else {
      raw = (await request.json()) as Record<string, unknown>;
    }
  } catch {
    raw = {};
  }

  const parsed = oauthTokenRequestSchema.safeParse(raw);
  if (!parsed.success) {
    return Response.json(
      {
        error: "invalid_request",
        error_description: "Invalid client_credentials token request.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "no-store" } },
    );
  }

  try {
    const token = await issueClientCredentialsToken(
      prisma,
      parsed.data.client_id,
      parsed.data.client_secret,
      parsed.data.scope,
    );
    return Response.json(token, {
      headers: { "cache-control": "no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
