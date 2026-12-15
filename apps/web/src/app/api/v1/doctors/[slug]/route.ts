import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getPublicDoctorBySlug, toDoctorDto } from "@docbook/business-logic";

type Ctx = { params: Promise<{ slug: string }> };

/** Public profile — APPROVED doctors only; no private documents. */
export async function GET(_request: Request, context: Ctx) {
  await connection();
  const { slug } = await context.params;
  const doctor = await getPublicDoctorBySlug(prisma, slug);
  if (!doctor) {
    return Response.json(
      { code: "NOT_FOUND", message: "Doctor not found." },
      { status: 404 },
    );
  }

  return Response.json(toDoctorDto(doctor, { public: true }), {
    headers: { "cache-control": "public, max-age=30" },
  });
}
