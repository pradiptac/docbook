import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@docbook/database";
import { LAB_TESTS, listAdminTestGuide, listArticleFormOptions, requireRoles, TEST_GUIDE_GROUPS } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { TestGuideForm } from "./test-guide-form";

/** The add and edit pages share this. `slug` is null when adding. */
export async function TestGuideFormPage({ slug }: { slug: string | null }) {
  const path = `/admin/test-guide/${slug ?? "new"}`;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=${encodeURIComponent(path)}`);
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const [options, rows] = await Promise.all([listArticleFormOptions(prisma, { doctors: true }), slug ? listAdminTestGuide(prisma) : []]);
  const test = slug ? rows.find((r) => r.slug === slug) : null;
  if (slug && !test) notFound();
  const specialities = await prisma.speciality.findMany({
    where: { isActive: true },
    orderBy: { name: "asc" },
    select: { slug: true, name: true },
  });
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link
          href="/admin/test-guide"
          className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Test guide
        </Link>
        <h1 className="font-heading text-3xl font-semibold tracking-tight">{test ? test.name : "Add a test"}</h1>
      </div>
      <TestGuideForm
        key={test?.updatedAt ?? "new"}
        test={test ?? null}
        groups={Object.entries(TEST_GUIDE_GROUPS).map(([value, label]) => ({ value, label }))}
        specialities={specialities.map((s) => ({ value: s.slug, label: s.name }))}
        tracks={Object.entries(LAB_TESTS).map(([value, s]) => ({ value, label: s.label }))}
        doctors={options.doctors.map((d) => ({ value: d.id, label: d.name }))}
      />
    </div>
  );
}
