import { Suspense } from "react";
import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { headers } from "next/headers";
import { prisma } from "@docbook/database";
import {
  getLandingTemplateByKey,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";

async function Content({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/settings?section=landing");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }

  // Ensure noindex for previews (middleware may also set this).
  await headers();

  const { key } = await params;
  const template = await getLandingTemplateByKey(prisma, key);
  if (!template) notFound();

  const sampleHref =
    template.targetType === "DOCTOR"
      ? (
          await prisma.doctorProfile.findFirst({
            where: { verificationStatus: "APPROVED" },
            select: { slug: true },
            orderBy: { createdAt: "desc" },
          })
        )?.slug
      : (
          await prisma.clinic.findFirst({
            where: { verificationStatus: "APPROVED" },
            select: { slug: true },
            orderBy: { createdAt: "desc" },
          })
        )?.slug;

  const liveHref = sampleHref
    ? template.targetType === "DOCTOR"
      ? `/doctor/${sampleHref}?previewTemplate=${encodeURIComponent(key)}`
      : `/clinic/${sampleHref}?previewTemplate=${encodeURIComponent(key)}`
    : null;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-10">
      <p className="uv-label">Landing preview</p>
      <h1 className="font-heading text-3xl font-semibold tracking-tight">
        {template.name}
      </h1>
      <p className="text-sm text-muted-foreground">
        Key <code className="font-mono">{template.key}</code> ·{" "}
        {template.targetType} ·{" "}
        {template.isEnabled ? "Enabled" : "Disabled"}
        {template.isDefault ? " · Default" : ""}
      </p>
      <p className="text-sm text-muted-foreground">
        {template.description ?? "No description."}
      </p>
      <pre className="uv-panel overflow-auto p-4 text-xs">
        {JSON.stringify(template.config, null, 2)}
      </pre>
      <div className="flex flex-wrap gap-2">
        {liveHref ? (
          <Link
            href={liveHref}
            className="uv-btn-primary inline-flex h-10 items-center px-4"
            target="_blank"
          >
            Open on sample profile
          </Link>
        ) : (
          <p className="text-sm text-muted-foreground">
            No approved {template.targetType.toLowerCase()} sample available.
          </p>
        )}
        <Link
          href={`/admin/settings?section=landing&tab=${
            template.targetType === "DOCTOR" ? "doctor" : "clinic"
          }`}
          className="uv-btn-secondary inline-flex h-10 items-center px-4"
        >
          Back to templates
        </Link>
      </div>
    </div>
  );
}

export default function LandingPreviewPage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  return (
    <Suspense fallback={<p className="p-8 text-muted-foreground">Loading…</p>}>
      <Content params={params} />
    </Suspense>
  );
}
