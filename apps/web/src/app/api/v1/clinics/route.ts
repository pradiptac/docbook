import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { searchClinics } from "@docbook/business-logic";
import { clinicSearchQuerySchema } from "@docbook/validation";
import { jsonError } from "@/lib/api-auth";

export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const parsed = clinicSearchQuerySchema.safeParse({
    q: url.searchParams.get("q") ?? undefined,
    city: url.searchParams.get("city") ?? undefined,
    state: url.searchParams.get("state") ?? undefined,
    limit: url.searchParams.get("limit") ?? undefined,
    offset: url.searchParams.get("offset") ?? undefined,
  });
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid clinic search query.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const page = await searchClinics(prisma, parsed.data);
    return Response.json(page, {
      headers: { "cache-control": "public, max-age=30" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
