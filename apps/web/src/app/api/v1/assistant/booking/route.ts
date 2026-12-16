import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { runBookingAssistant } from "@docbook/business-logic";
import { bookingAssistantSchema } from "@docbook/validation";
import { jsonError } from "@/lib/api-auth";

/** Public booking assistant — no auth required (discovery only). */
export async function POST(request: Request) {
  await connection();
  const body = await request.json().catch(() => null);
  const parsed = bookingAssistantSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid assistant request.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const result = await runBookingAssistant(prisma, parsed.data);
    return Response.json(result, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
