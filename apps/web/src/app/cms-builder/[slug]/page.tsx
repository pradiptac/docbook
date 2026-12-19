import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getBuilderPage, requireRoles } from "@docbook/business-logic";
import { BuilderApp, type BuilderInitial } from "@/components/cms/builder/builder-app";
import { getCurrentUserContext } from "@/lib/session";

export const metadata: Metadata = {
  title: "Page builder",
  robots: { index: false, follow: false },
};

/** Full-screen visual page builder (super admins). */
export default async function CmsBuilderPage({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const { slug } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=${encodeURIComponent(`/cms-builder/${slug}`)}`);
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  let state;
  try {
    state = await getBuilderPage(prisma, slug);
  } catch {
    notFound();
  }
  // Dates → strings for the client component.
  const initial = JSON.parse(JSON.stringify(state)) as BuilderInitial;
  return <BuilderApp initial={initial} />;
}
