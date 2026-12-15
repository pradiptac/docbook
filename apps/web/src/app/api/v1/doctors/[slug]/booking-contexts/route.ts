import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listDoctorBookingContexts } from "@docbook/business-logic";
import { jsonError } from "@/lib/api-auth";

type Props = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, { params }: Props) {
  await connection();
  const { slug } = await params;
  try {
    const contexts = await listDoctorBookingContexts(prisma, slug);
    return Response.json(contexts, {
      headers: { "cache-control": "public, max-age=30" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
