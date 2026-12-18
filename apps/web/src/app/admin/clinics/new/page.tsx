import { redirect } from "next/navigation";
import Link from "next/link";
import { requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { ClinicCreateForm } from "./clinic-create-form";

export default async function AdminClinicNewPage() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/clinics/new");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Super Admin</p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-heading text-4xl font-semibold tracking-tight">
            New clinic / hospital
          </h1>
          <Link
            href="/admin/clinics"
            className="text-sm text-muted-foreground hover:underline"
          >
            ← Back to list
          </Link>
        </div>
        <p className="text-muted-foreground">
          Simplified create form — organization, primary branch, and owner.
        </p>
      </div>
      <section className="uv-fade-up-delay mt-6">
        <ClinicCreateForm />
      </section>
    </>
  );
}
