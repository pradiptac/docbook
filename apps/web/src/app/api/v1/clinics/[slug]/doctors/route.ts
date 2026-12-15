import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listClinicBookableDoctors } from "@docbook/business-logic";
import { jsonError } from "@/lib/api-auth";

type Props = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, { params }: Props) {
  await connection();
  const { slug } = await params;
  try {
    const doctors = await listClinicBookableDoctors(prisma, slug);
    return Response.json(
      { results: doctors },
      { headers: { "cache-control": "public, max-age=30" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
