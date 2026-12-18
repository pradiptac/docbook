import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { VerificationStatus } from "@docbook/database";
import { prisma } from "@docbook/database";
import { listAdminDoctors, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { AdminDoctorsTable } from "./doctors-table";

const STATUSES = new Set([
  "DRAFT",
  "PENDING",
  "UNDER_REVIEW",
  "APPROVED",
  "REJECTED",
  "SUSPENDED",
]);

async function Content({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/doctors");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }

  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const statusParam = typeof sp.status === "string" ? sp.status : undefined;
  const status =
    statusParam && STATUSES.has(statusParam)
      ? (statusParam as VerificationStatus)
      : undefined;
  const specialityId =
    typeof sp.speciality === "string" ? sp.speciality : undefined;
  const clinicId = typeof sp.clinicId === "string" ? sp.clinicId : undefined;
  const sortParam = typeof sp.sort === "string" ? sp.sort : undefined;
  const sort =
    sortParam === "name" ||
    sortParam === "created" ||
    sortParam === "clinics" ||
    sortParam === "appointments"
      ? sortParam
      : undefined;
  const dir = sp.dir === "desc" ? "desc" : "asc";
  const pageRaw = Number(typeof sp.page === "string" ? sp.page : "1");
  const pageSizeRaw = Number(
    typeof sp.pageSize === "string" ? sp.pageSize : "25",
  );
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const pageSize = [10, 25, 50, 100].includes(pageSizeRaw) ? pageSizeRaw : 25;

  const { doctors, total } = await listAdminDoctors(prisma, {
    q,
    status,
    specialityId,
    clinicId,
    sort,
    dir,
    take: pageSize,
    skip: (page - 1) * pageSize,
  });

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Super Admin</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Doctors
        </h1>
        <p className="text-muted-foreground">
          Manage doctor profiles, clinics, and availability.
        </p>
      </div>
      <section className="uv-fade-up-delay">
        <AdminDoctorsTable
          doctors={doctors}
          total={total}
          page={page}
          pageSize={pageSize}
        />
      </section>
    </>
  );
}

export default function AdminDoctorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <p className="min-h-[60vh] text-muted-foreground">Loading doctors…</p>
      }
    >
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
