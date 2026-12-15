import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listAvailableSlots } from "@docbook/business-logic";
import { availabilityQuerySchema } from "@docbook/validation";
import { jsonError } from "@/lib/api-auth";

type Props = { params: Promise<{ slug: string }> };

export async function GET(request: Request, { params }: Props) {
  await connection();
  const { slug } = await params;
  const url = new URL(request.url);
  const parsed = availabilityQuerySchema.safeParse({
    date: url.searchParams.get("date") ?? undefined,
    locationId: url.searchParams.get("locationId") ?? undefined,
    associationId: url.searchParams.get("associationId") ?? undefined,
  });
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid availability query.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const result = await listAvailableSlots(prisma, {
      doctorSlug: slug,
      date: parsed.data.date,
      locationId: parsed.data.locationId,
      associationId: parsed.data.associationId,
    });
    return Response.json(result, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
