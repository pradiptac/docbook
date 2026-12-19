import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listAdminHealthConcerns, listSpecialities, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { ConcernManager } from "./concern-manager";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/health-concerns");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const [rows, specialities] = await Promise.all([listAdminHealthConcerns(prisma), listSpecialities(prisma)]);

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Super Admin · Directory</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">Problems &amp; body areas</h1>
        <p className="max-w-2xl text-muted-foreground">
          Everyday problems and body areas patients pick on{" "}
          <Link href="/find-by-problem" className="underline-offset-4 hover:underline" target="_blank">
            Find by problem
          </Link>
          . Each opens doctors of one speciality, and its keywords (English, Hindi or Hinglish such as
          &ldquo;daant dard&rdquo;) let search understand typed symptoms. Changes show within five minutes.
        </p>
      </div>
      <section className="uv-fade-up-delay mt-6">
        <ConcernManager
          initial={rows.map((r) => ({
            id: r.id,
            slug: r.slug,
            name: r.name,
            hindiName: r.hindiName,
            kind: r.kind,
            keywords: r.keywords,
            icon: r.icon,
            sortOrder: r.sortOrder,
            isActive: r.isActive,
            speciality: r.speciality,
          }))}
          specialities={specialities.map((s) => ({ id: s.id, name: s.name, slug: s.slug }))}
        />
      </section>
    </>
  );
}

export default function AdminHealthConcernsPage() {
  return (
    <Suspense fallback={<p className="min-h-[60vh] text-muted-foreground">Loading…</p>}>
      <Content />
    </Suspense>
  );
}
