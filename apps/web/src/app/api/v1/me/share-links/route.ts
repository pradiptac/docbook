import { prisma } from "@docbook/database";
import { createShareLink, listShareLinks } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** The signed-in user's health share links. */
export async function GET() {
  return meRoute(async (userId) => ({ results: await listShareLinks(prisma, userId) }));
}

/**
 * `{ member: "self" | <familyMemberId>, expiry: "24h" | "3d" | "7d" | "30d", label?, kind?: "health" | "medicines" }`.
 * Returns the link and its token once; only a hash of the token is stored.
 */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => {
      const b = await readJson(request);
      return createShareLink(prisma, userId, {
        member: typeof b.member === "string" ? b.member : null,
        expiry: String(b.expiry ?? ""),
        label: typeof b.label === "string" ? b.label : null,
        kind: typeof b.kind === "string" ? b.kind : null,
      });
    },
    { status: 201 },
  );
}
