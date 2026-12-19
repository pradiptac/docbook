import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { oldSlugResponse } from "@/lib/slug-redirect";
import {
  getObjectStore,
  getPublicClinicBySlug,
} from "@docbook/business-logic";

type Props = { params: Promise<{ slug: string }> };

/** Public approved clinic logo. */
export async function GET(request: Request, { params }: Props) {
  await connection();
  const { slug } = await params;
  const clinic = await getPublicClinicBySlug(prisma, slug);
  if (!clinic) {
    const moved = await oldSlugResponse(request, "clinic", slug);
    if (moved) return moved;
  }
  if (!clinic?.logoObjectKey) {
    return Response.json(
      { code: "NOT_FOUND", message: "No logo available." },
      { status: 404 },
    );
  }

  const body = await getObjectStore().get(clinic.logoObjectKey);
  const doc = clinic.documents.find((d) => d.objectKey === clinic.logoObjectKey);
  return new Response(new Uint8Array(body), {
    headers: {
      "content-type": doc?.contentType ?? "image/png",
      "cache-control": "public, max-age=300, stale-while-revalidate=86400",
    },
  });
}
