import { connection } from "next/server";
import { headers } from "next/headers";
import { prisma } from "@docbook/database";
import { submitCmsLead } from "@docbook/business-logic";
import { jsonError } from "@/lib/api-auth";
import { clientIpFromHeaders } from "@/lib/client-ip";

const noStore = { "cache-control": "no-store" };
const text = (v: unknown) => (typeof v === "string" ? v : "");

/** Public: a visitor's call-back request from a landing page lead form. */
export async function POST(request: Request) {
  await connection();
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) {
    return Response.json({ code: "VALIDATION_ERROR", message: "Invalid request." }, { status: 400, headers: noStore });
  }
  // Honeypot: bots fill the hidden field; pretend it worked.
  if (text(body.website).trim()) return Response.json({ ok: true }, { status: 201, headers: noStore });
  const h = await headers();
  try {
    await submitCmsLead(prisma, {
      pageSlug: text(body.pageSlug),
      sectionId: text(body.sectionId),
      name: text(body.name),
      phone: text(body.phone),
      email: text(body.email) || null,
      city: text(body.city) || null,
      message: text(body.message) || null,
      ip: clientIpFromHeaders((n) => h.get(n)),
    });
    return Response.json({ ok: true }, { status: 201, headers: noStore });
  } catch (error) {
    return jsonError(error);
  }
}
