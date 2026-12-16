import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getPublicClinicBySlug, toClinicDto } from "@docbook/business-logic";

type Props = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, { params }: Props) {
  await connection();
  const { slug } = await params;
  const clinic = await getPublicClinicBySlug(prisma, slug);
  if (!clinic) {
    return Response.json(
      { code: "NOT_FOUND", message: "Clinic not found." },
      { status: 404 },
    );
  }

  return Response.json(toClinicDto(clinic, { public: true }), {
    headers: { "cache-control": "public, s-maxage=60" },
  });
}
