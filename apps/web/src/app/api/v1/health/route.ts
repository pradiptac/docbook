import { checkDatabase } from "@docbook/database";
import type { HealthStatus } from "@docbook/shared-types";
import { healthQuerySchema } from "@docbook/validation";
import { connection } from "next/server";

export async function GET(request: Request) {
  await connection();

  const url = new URL(request.url);
  const shallow =
    url.searchParams.get("shallow") === "1" ||
    url.searchParams.get("shallow") === "true";
  const deepParam = url.searchParams.get("deep");
  const parsed = healthQuerySchema.safeParse({
    deep: deepParam ?? undefined,
  });
  // Default: probe Postgres. Opt out with ?shallow=1 or deep=0|false.
  const deep = shallow
    ? false
    : parsed.success
      ? parsed.data.deep === undefined
        ? true
        : Boolean(parsed.data.deep)
      : deepParam == null || deepParam === "1" || deepParam === "true";

  let database: HealthStatus["database"] = "unknown";
  if (deep) {
    database = await checkDatabase();
  }

  const body: HealthStatus = {
    status: database === "down" ? "degraded" : "ok",
    service: "docbook",
    database,
    timestamp: new Date().toISOString(),
  };

  return Response.json(body, {
    status: database === "down" ? 503 : 200,
    headers: { "cache-control": "no-store" },
  });
}
