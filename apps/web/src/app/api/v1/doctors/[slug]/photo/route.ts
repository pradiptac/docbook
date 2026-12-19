import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { oldSlugResponse } from "@/lib/slug-redirect";
import {
  getObjectStore,
  getPublicDoctorBySlug,
} from "@docbook/business-logic";

type Props = { params: Promise<{ slug: string }> };

/** Public approved doctor profile photo. */
export async function GET(request: Request, { params }: Props) {
  await connection();
  const { slug } = await params;
  const doctor = await getPublicDoctorBySlug(prisma, slug);
  if (!doctor) {
    const moved = await oldSlugResponse(request, "doctor", slug);
    if (moved) return moved;
  }
  if (!doctor?.photoObjectKey) {
    return Response.json(
      { code: "NOT_FOUND", message: "No photo available." },
      { status: 404 },
    );
  }

  const body = await getObjectStore().get(doctor.photoObjectKey);
  const doc = doctor.documents.find((d) => d.objectKey === doctor.photoObjectKey);
  return new Response(new Uint8Array(body), {
    headers: {
      "content-type": doc?.contentType ?? "image/jpeg",
      "cache-control": "public, max-age=300, stale-while-revalidate=86400",
    },
  });
}
