import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { searchDoctors } from "@docbook/business-logic";
import { doctorSearchQuerySchema } from "@docbook/validation";
import { jsonError } from "@/lib/api-auth";

export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const parsed = doctorSearchQuerySchema.safeParse({
    q: url.searchParams.get("q") ?? undefined,
    city: url.searchParams.get("city") ?? undefined,
    state: url.searchParams.get("state") ?? undefined,
    speciality: url.searchParams.get("speciality") ?? undefined,
    maxFeePaise: url.searchParams.get("maxFeePaise") ?? undefined,
    video: url.searchParams.get("video") ?? undefined,
    homeVisit: url.searchParams.get("homeVisit") ?? undefined,
    gender: url.searchParams.get("gender") ?? undefined,
    language: url.searchParams.get("language") ?? undefined,
    minRating: url.searchParams.get("minRating") ?? undefined,
    available: url.searchParams.get("available") ?? undefined,
    insurer: url.searchParams.get("insurer") ?? undefined,
    limit: url.searchParams.get("limit") ?? undefined,
    offset: url.searchParams.get("offset") ?? undefined,
  });
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid doctor search query.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const page = await searchDoctors(prisma, parsed.data);
    return Response.json(page, {
      headers: { "cache-control": "public, max-age=30" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
