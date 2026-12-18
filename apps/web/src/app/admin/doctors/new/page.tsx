import { redirect } from "next/navigation";
import Link from "next/link";
import { requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { DoctorCreateForm } from "./doctor-create-form";

export default async function AdminDoctorNewPage() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/doctors/new");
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
            New doctor
          </h1>
          <Link
            href="/admin/doctors"
            className="text-sm text-muted-foreground hover:underline"
          >
            ← Back to list
          </Link>
        </div>
        <p className="text-muted-foreground">
          Link an existing user or invite by email, then set professional
          details.
        </p>
      </div>
      <section className="uv-fade-up-delay mt-6">
        <DoctorCreateForm />
      </section>
    </>
  );
}
