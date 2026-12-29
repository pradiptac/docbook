import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import {
  Building2,
  Hospital,
  Hourglass,
  MapPin,
  Stethoscope,
} from "lucide-react";
import type { FacilityType, VerificationStatus } from "@docbook/database";
import { prisma } from "@docbook/database";
import { listAdminClinics, requireRoles } from "@docbook/business-logic";
import { exportAllForAdmin } from "@/lib/export-all";
import { getCurrentUserContext } from "@/lib/session";
import { FilterPills } from "@/components/admin/people-ui";
import { KpiCard } from "@/components/ui/kpi-card";
import { AdminClinicsTable } from "./clinics-table";
import { STATUS_PILL_HUE, currentTime } from "./clinic-ui";

const STATUS_PILLS = [
  { value: "DRAFT", label: "Draft" },
  { value: "PENDING", label: "Pending" },
  { value: "UNDER_REVIEW", label: "Under review" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "SUSPENDED", label: "Suspended" },
] as const;

/** Counts for the KPI strip and the status pills (sandbox clinics follow the toggle). */
async function clinicStats(showSandbox: boolean) {
  const clinicWhere = showSandbox ? {} : { isSandbox: false };
  const [byStatus, byType, branches, linkedDoctors] = await Promise.all([
    prisma.clinic.groupBy({
      by: ["verificationStatus"],
      where: clinicWhere,
      _count: { _all: true },
    }),
    prisma.clinic.groupBy({
      by: ["facilityType"],
      where: clinicWhere,
      _count: { _all: true },
    }),
    prisma.clinicBranch.count({ where: { clinic: clinicWhere } }),
    prisma.clinicDoctorAssociation.groupBy({
      by: ["doctorProfileId"],
      where: { status: "ACTIVE", clinic: clinicWhere },
    }),
  ]);
  const status = new Map<string, number>(
    byStatus.map((r) => [r.verificationStatus, r._count._all]),
  );
  const type = new Map<string, number>(
    byType.map((r) => [r.facilityType, r._count._all]),
  );
  const total = [...status.values()].reduce((a, b) => a + b, 0);
  return {
    total,
    status,
    awaiting: (status.get("PENDING") ?? 0) + (status.get("UNDER_REVIEW") ?? 0),
    hospitals: type.get("HOSPITAL") ?? 0,
    clinics: type.get("CLINIC") ?? 0,
    otherTypes: total - (type.get("HOSPITAL") ?? 0) - (type.get("CLINIC") ?? 0),
    branches,
    linkedDoctors: linkedDoctors.length,
  };
}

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

  const filters = { q, status, facilityType, state, city, showSandbox, sort, dir } satisfies Omit<NonNullable<Parameters<typeof listAdminClinics>[1]>, "take" | "skip">;
  const [{ clinics, total }, stats] = await Promise.all([
    listAdminClinics(prisma, { ...filters, take: pageSize, skip: (page - 1) * pageSize }),
    clinicStats(showSandbox),
  ]);
  await connection();
  const now = currentTime();

  const hrefForStatus = (value: string) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) {
      if (typeof v === "string" && k !== "status" && k !== "page") next.set(k, v);
    }
    if (value !== "all") next.set("status", value);
    const qs = next.toString();
    return qs ? `/admin/clinics?${qs}` : "/admin/clinics";
  };

  const exportAll = async () => {
    "use server";
    return exportAllForAdmin(async (take, skip) => (await listAdminClinics(prisma, { ...filters, take, skip })).clinics);
  };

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
      <section
        aria-label="Clinic summary"
        className="uv-fade-up-delay grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
      >
        <KpiCard
          label="Clinics & hospitals"
          value={stats.total}
          icon={<Building2 />}
          tone="lavender"
        />
        <KpiCard
          label="Awaiting review"
          value={stats.awaiting}
          hint="Pending or in review"
          icon={<Hourglass />}
          tone="amber"
        />
        <KpiCard
          label="Hospitals · clinics"
          value={`${stats.hospitals} · ${stats.clinics}`}
          hint={
            stats.otherTypes > 0 ? `+${stats.otherTypes} other types` : undefined
          }
          icon={<Hospital />}
          tone="sky"
        />
        <KpiCard
          label="Branches"
          value={stats.branches}
          icon={<MapPin />}
          tone="peach"
        />
        <KpiCard
          label="Doctors linked"
          value={stats.linkedDoctors}
          hint="Active associations"
          icon={<Stethoscope />}
          tone="teal"
        />
      </section>
      <FilterPills
        active={status ?? "all"}
        hrefFor={hrefForStatus}
        options={[
          { value: "all", label: "All", count: stats.total, hue: "lavender" },
          ...STATUS_PILLS.map((o) => ({
            ...o,
            count: stats.status.get(o.value) ?? 0,
            hue: STATUS_PILL_HUE[o.value],
          })),
        ]}
      />
      <section className="uv-fade-up-delay">
        <AdminClinicsTable
          now={now}
          clinics={clinics}
          exportAll={exportAll}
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
