import { prisma } from "@docbook/database";
import { describeUnsubscribeToken, unsubscribeNewsletter } from "@docbook/business-logic";
import { publicRoute } from "@/lib/public-route";

async function tokenOf(request: Request): Promise<string> {
  const fromQuery = new URL(request.url).searchParams.get("token");
  if (fromQuery) return fromQuery;
  const type = request.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    const body = (await request.json().catch(() => null)) as { token?: unknown } | null;
    return typeof body?.token === "string" ? body.token : "";
  }
  return "";
}

/** Public: who an unsubscribe link belongs to (masked email) and their current choices. */
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  return publicRoute(() => describeUnsubscribeToken(prisma, token));
}

/**
 * One-click unsubscribe (RFC 8058). Mail apps POST `List-Unsubscribe=One-Click`
 * to the URL in the List-Unsubscribe header; the page sends `{ token }`.
 */
export async function POST(request: Request) {
  const token = await tokenOf(request);
  return publicRoute(() => unsubscribeNewsletter(prisma, token));
}
