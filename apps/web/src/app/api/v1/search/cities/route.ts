import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { suggestCities } from "@docbook/business-logic";

/** City or PIN field suggestions: cities and PIN codes containing `q` (3+ characters). */
export async function GET(request: Request) {
  await connection();
  const q = new URL(request.url).searchParams.get("q") ?? "";
  try {
    const items = await suggestCities(prisma, q, { limit: 8 });
    return Response.json(
      { items },
      { headers: { "cache-control": "public, max-age=60" } },
    );
  } catch {
    return Response.json(
      { items: [] },
      { headers: { "cache-control": "no-store" } },
    );
  }
}
