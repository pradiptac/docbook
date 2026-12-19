import { prisma } from "@docbook/database";
import { isDoctorSaved, setDoctorSaved } from "@docbook/business-logic";
import { meRoute } from "@/lib/me-route";

type Ctx = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, { params }: Ctx) {
  const { slug } = await params;
  return meRoute(async (userId) => ({ saved: await isDoctorSaved(prisma, userId, slug) }));
}

export async function PUT(_request: Request, { params }: Ctx) {
  const { slug } = await params;
  return meRoute((userId) => setDoctorSaved(prisma, userId, slug, true));
}

export async function DELETE(_request: Request, { params }: Ctx) {
  const { slug } = await params;
  return meRoute((userId) => setDoctorSaved(prisma, userId, slug, false));
}
