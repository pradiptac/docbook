import { checkDatabase } from "@docbook/database";
import type { HealthStatus } from "@docbook/shared-types";
import { healthQuerySchema } from "@docbook/validation";
import { connection } from "next/server";

export async function GET(request: Request) {
  await connection();

  const url = new URL(request.url);
  const parsed = healthQuerySchema.safeParse({
    deep: url.searchParams.get("deep") ?? undefined,
  });
  const deep = parsed.success ? Boolean(parsed.data.deep) : false;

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
