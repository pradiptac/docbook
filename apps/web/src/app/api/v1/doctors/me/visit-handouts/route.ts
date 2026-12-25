import { prisma } from "@docbook/database";
import { attachHandout, visitHandoutsForDoctor } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/**
 * Leaflets given at one visit, all you can give, and suggestions.
 * Query: `appointmentId`, optional `text` (the diagnosis you are typing).
 */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  return meRoute(
    (userId) =>
      visitHandoutsForDoctor(
        prisma,
        userId,
        q.get("appointmentId") ?? "",
        (q.get("text") ?? "").slice(0, 500),
      ),
    {
      roles: ["DOCTOR"],
    },
  );
}

/** Give a leaflet. Body: `appointmentId`, `key` ("builtin:<key>" or "custom:<id>"), optional `text`. The patient is notified. */
export async function POST(request: Request) {
  const b = await readJson(request);
  return meRoute(
    (userId) =>
      attachHandout(
        prisma,
        userId,
        String(b.appointmentId ?? ""),
        b.key,
        typeof b.text === "string" ? b.text.slice(0, 500) : "",
      ),
    { roles: ["DOCTOR"], status: 201 },
  );
}
