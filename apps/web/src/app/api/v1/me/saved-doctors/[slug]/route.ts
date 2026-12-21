import { prisma } from "@docbook/database";
import { isDoctorSaved, setDoctorSaved } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";
import { getSession } from "@/lib/session";

type Ctx = { params: Promise<{ slug: string }> };

/** Signed-out visitors get `{ saved: false, signedIn: false }` (not a 401), so public pages stay quiet. */
export async function GET(_request: Request, { params }: Ctx) {
  const { slug } = await params;
  const session = await getSession().catch(() => null);
  if (!session?.user) {
    return Response.json({ saved: false, signedIn: false }, { headers: { "cache-control": "private, no-store" } });
  }
  return meRoute(async (userId) => ({ saved: await isDoctorSaved(prisma, userId, slug), signedIn: true }));
}

export async function PUT(_request: Request, { params }: Ctx) {
  const { slug } = await params;
  return meRoute((userId) => setDoctorSaved(prisma, userId, slug, true));
}

export async function DELETE(_request: Request, { params }: Ctx) {
  const { slug } = await params;
  return meRoute((userId) => setDoctorSaved(prisma, userId, slug, false));
}
