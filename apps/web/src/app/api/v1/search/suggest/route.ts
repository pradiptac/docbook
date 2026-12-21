import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { suggestSearch } from "@docbook/business-logic";

/** Search box suggestions: specialities, health concerns, doctors and clinics whose name contains `q` (3+ letters). */
export async function GET(request: Request) {
  await connection();
  const q = new URL(request.url).searchParams.get("q") ?? "";
  try {
    const items = await suggestSearch(prisma, q, { limit: 10 });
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
