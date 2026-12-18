import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { FacilityType, VerificationStatus } from "@docbook/database";
import { prisma } from "@docbook/database";
import { listAdminClinics, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { AdminClinicsTable } from "./clinics-table";

const STATUSES = new Set([
  "DRAFT",
  "PENDING",
  "UNDER_REVIEW",
  "APPROVED",
  "REJECTED",
  "SUSPENDED",
]);
const FACILITY = new Set([
  "CLINIC",
  "HOSPITAL",
  "DIAGNOSTIC_CENTRE",
  "POLYCLINIC",
  "OTHER",
]);

async function Content({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/clinics");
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
  const typeParam = typeof sp.type === "string" ? sp.type : undefined;
  const facilityType =
    typeParam && FACILITY.has(typeParam)
      ? (typeParam as FacilityType)
      : undefined;
  const state = typeof sp.state === "string" ? sp.state : undefined;
  const city = typeof sp.city === "string" ? sp.city : undefined;
  const showSandbox = sp.sandbox === "1";
  const sortParam = typeof sp.sort === "string" ? sp.sort : undefined;
  const sort =
    sortParam === "name" ||
    sortParam === "created" ||
    sortParam === "doctors" ||
    sortParam === "branches"
      ? sortParam
      : undefined;
  const dir = sp.dir === "desc" ? "desc" : "asc";
  const pageRaw = Number(typeof sp.page === "string" ? sp.page : "1");
  const pageSizeRaw = Number(
    typeof sp.pageSize === "string" ? sp.pageSize : "25",
  );
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const pageSize = [10, 25, 50, 100].includes(pageSizeRaw) ? pageSizeRaw : 25;

  const { clinics, total } = await listAdminClinics(prisma, {
    q,
    status,
    facilityType,
    state,
    city,
    showSandbox,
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
          Clinics & Hospitals
        </h1>
        <p className="text-muted-foreground">
          Directory of facilities, registered doctors, and owners.
        </p>
      </div>
      <section className="uv-fade-up-delay">
        <AdminClinicsTable
          clinics={clinics}
          total={total}
          page={page}
          pageSize={pageSize}
        />
      </section>
    </>
  );
}

export default function AdminClinicsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <p className="min-h-[60vh] text-muted-foreground">Loading clinics…</p>
      }
    >
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
