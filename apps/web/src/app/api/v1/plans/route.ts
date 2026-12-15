import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listPlans, toPlanDto } from "@docbook/business-logic";

export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const audienceParam = url.searchParams.get("audience");
  const audience =
    audienceParam === "DOCTOR" || audienceParam === "CLINIC"
      ? audienceParam
      : undefined;

  const plans = await listPlans(prisma, audience);
  return Response.json(plans.map(toPlanDto), {
    headers: { "cache-control": "public, s-maxage=60" },
  });
}
