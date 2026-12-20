import { prisma } from "@docbook/database";
import { getEmbedWidget } from "@docbook/business-logic";
import { publicRoute } from "@/lib/public-route";

/** Booking widget data: the doctor or clinic (`kind=clinic`) and the next open times. */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const sp = new URL(request.url).searchParams;
  return publicRoute(() => getEmbedWidget(prisma, { kind: sp.get("kind") === "clinic" ? "clinic" : "doctor", slug, ref: sp.get("ref") }));
}
