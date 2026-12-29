import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  BadgeCheck,
  Clock,
  PauseCircle,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import type { VerificationStatus } from "@docbook/database";
import { prisma } from "@docbook/database";
import { listAdminDoctors, requireRoles } from "@docbook/business-logic";
import { exportAllForAdmin } from "@/lib/export-all";
import { getCurrentUserContext } from "@/lib/session";
import { KpiCard } from "@/components/ui/kpi-card";
import { FilterPills } from "@/components/admin/people-ui";
import type { Hue } from "@/lib/hues";
import { AdminDoctorsTable } from "./doctors-table";

const STATUSES = new Set([
  "DRAFT",
  "PENDING",
  "UNDER_REVIEW",
  "APPROVED",
  "REJECTED",
  "SUSPENDED",
]);

const STATUS_PILLS: Array<{ value: string; label: string; hue: Hue }> = [
  { value: "PENDING", label: "Awaiting review", hue: "amber" },
  { value: "UNDER_REVIEW", label: "In review", hue: "amber" },
  { value: "APPROVED", label: "Approved", hue: "mint" },
  { value: "DRAFT", label: "Draft", hue: "sky" },
  { value: "REJECTED", label: "Rejected", hue: "rose" },
  { value: "SUSPENDED", label: "Suspended", hue: "rose" },
];

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Counts for the KPI strip and filter pills, plus the `now` used for relative dates. */
async function loadDoctorStats() {
  const now = Date.now();
  const [byStatus, newThisWeek] = await Promise.all([
    prisma.doctorProfile.groupBy({
      by: ["verificationStatus"],
      _count: { _all: true },
    }),
    prisma.doctorProfile.count({
      where: { createdAt: { gte: new Date(now - WEEK_MS) } },
    }),
  ]);
  const counts: Record<string, number> = {};
  let total = 0;
  for (const row of byStatus) {
    counts[row.verificationStatus] = row._count._all;
    total += row._count._all;
  }
  return { now, counts, total, newThisWeek };
}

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

  const filters = { q, status, specialityId, clinicId, sort, dir } satisfies Omit<NonNullable<Parameters<typeof listAdminDoctors>[1]>, "take" | "skip">;
  const [{ doctors, total }, stats] = await Promise.all([
    listAdminDoctors(prisma, { ...filters, take: pageSize, skip: (page - 1) * pageSize }),
    loadDoctorStats(),
  ]);
  const count = (s: string) => stats.counts[s] ?? 0;

  /** Same URL with a new status; other filters and search are kept, paging resets. */
  const statusHref = (value: string) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) {
      if (k === "status" || k === "page" || typeof v !== "string") continue;
      next.set(k, v);
    }
    if (value !== "ALL") next.set("status", value);
    const qs = next.toString();
    return qs ? `/admin/doctors?${qs}` : "/admin/doctors";
  };

  const exportAll = async () => {
    "use server";
    return exportAllForAdmin(async (take, skip) => (await listAdminDoctors(prisma, { ...filters, take, skip })).doctors);
  };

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
      <section
        aria-label="Doctor summary"
        className="uv-fade-up-delay grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-5"
      >
        <KpiCard
          tone="teal"
          label="Total doctors"
          value={stats.total}
          icon={<Stethoscope aria-hidden />}
        />
        <KpiCard
          tone="amber"
          label="Awaiting review"
          value={count("PENDING") + count("UNDER_REVIEW")}
          hint={`${count("UNDER_REVIEW")} in review`}
          icon={<Clock aria-hidden />}
        />
        <KpiCard
          tone="mint"
          label="Approved"
          value={count("APPROVED")}
          icon={<BadgeCheck aria-hidden />}
        />
        <KpiCard
          tone="rose"
          label="Suspended"
          value={count("SUSPENDED")}
          icon={<PauseCircle aria-hidden />}
        />
        <KpiCard
          tone="sky"
          label="New this week"
          value={stats.newThisWeek}
          hint="Last 7 days"
          icon={<Sparkles aria-hidden />}
        />
      </section>
      <section className="uv-fade-up-delay flex flex-col gap-3">
        <FilterPills
          active={status ?? "ALL"}
          hrefFor={statusHref}
          options={[
            { value: "ALL", label: "All", count: stats.total, hue: "teal" },
            ...STATUS_PILLS.map((o) => ({ ...o, count: count(o.value) })),
          ]}
        />
        <AdminDoctorsTable
          doctors={doctors}
          exportAll={exportAll}
          total={total}
          page={page}
          pageSize={pageSize}
          now={stats.now}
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
