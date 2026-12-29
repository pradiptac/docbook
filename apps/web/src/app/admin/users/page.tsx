import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { UserRoleName } from "@docbook/database";
import { prisma } from "@docbook/database";
import {
  countAdminUsersByRole,
  listAdminUsers,
  requireRoles,
} from "@docbook/business-logic";
import {
  BadgeCheck,
  Building2,
  CalendarDays,
  Clock,
  Mail,
  ShieldCheck,
  Stethoscope,
  UserPlus,
  Users,
  UsersRound,
} from "lucide-react";
import { KpiCard } from "@/components/ui/kpi-card";
import { exportAllForAdmin } from "@/lib/export-all";
import { getCurrentUserContext } from "@/lib/session";
import { AdminUsersTable } from "./users-table";
import { UserTypeTabs } from "./user-type-tabs";
import {
  loadPatientRowFacts,
  loadUserKpis,
  requestNow,
  type PatientRowFacts,
  type UserKpi,
} from "./users-data";

const KPI_ICON: Record<UserKpi["icon"], typeof Users> = {
  users: Users,
  userPlus: UserPlus,
  family: UsersRound,
  calendar: CalendarDays,
  stethoscope: Stethoscope,
  building: Building2,
  badgeCheck: BadgeCheck,
  clock: Clock,
  mail: Mail,
  shield: ShieldCheck,
};

const ROLES = new Set([
  "PATIENT",
  "DOCTOR",
  "CLINIC_OWNER",
  "CLINIC_STAFF",
  "SUPER_ADMIN",
  "TOURISM_COORDINATOR",
  "TOURISM_PARTNER",
]);

async function toRows(users: Awaited<ReturnType<typeof listAdminUsers>>["users"], withPatientFacts: boolean, now: number) {
  const facts = withPatientFacts
    ? await loadPatientRowFacts(
        users.filter((u) => u.roles.includes("PATIENT")).map((u) => ({ userId: u.id, patientProfileId: u.patientProfileId })),
        now,
      )
    : new Map<string, PatientRowFacts>();
  return users.map((u) => ({
              id: u.id,
              name: u.name,
              email: u.email,
              phone: u.phone,
              createdAt: u.createdAt,
              roles: u.roles,
              doctorProfileId: u.doctorProfile?.id ?? null,
              patient: facts.get(u.id) ?? null,
            }));
}

async function Content({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/users");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }

  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const roleParam = typeof sp.role === "string" ? sp.role : undefined;
  const role =
    roleParam && ROLES.has(roleParam)
      ? (roleParam as UserRoleName)
      : undefined;
  const pageRaw = Number(typeof sp.page === "string" ? sp.page : "1");
  const pageSizeRaw = Number(
    typeof sp.pageSize === "string" ? sp.pageSize : "25",
  );
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const pageSize = [10, 25, 50, 100].includes(pageSizeRaw) ? pageSizeRaw : 25;

  const now = await requestNow();
  const filters = { q, role } satisfies Omit<NonNullable<Parameters<typeof listAdminUsers>[1]>, "take" | "skip">;
  const [{ users, total }, roleCounts, kpis] = await Promise.all([
    listAdminUsers(prisma, { ...filters, take: pageSize, skip: (page - 1) * pageSize }),
    countAdminUsersByRole(prisma, q),
    loadUserKpis(role, now),
  ]);
  const showPatientColumns = !role || role === "PATIENT";
  const exportAll = async () => {
    "use server";
    return exportAllForAdmin(async (take, skip) => toRows((await listAdminUsers(prisma, { ...filters, take, skip })).users, showPatientColumns, now));
  };

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Super Admin</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Users
        </h1>
        <p className="text-muted-foreground">
          Platform directory with role grants for operators.
        </p>
      </div>
      <section
        aria-label="User totals"
        className="uv-fade-up grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4"
      >
        {kpis.map((k) => {
          const Icon = KPI_ICON[k.icon];
          return (
            <KpiCard
              key={k.id}
              label={k.label}
              value={k.value.toLocaleString("en-IN")}
              tone={k.tone}
              icon={<Icon aria-hidden />}
            />
          );
        })}
      </section>
      <section className="uv-fade-up-delay">
        <UserTypeTabs counts={roleCounts} />
        <div role="tabpanel" id="admin-users-panel">
          <AdminUsersTable
            users={await toRows(users, showPatientColumns, now)}
            now={now}
            showPatientColumns={showPatientColumns}
            exportAll={exportAll}
            total={total}
            page={page}
            pageSize={pageSize}
          />
        </div>
      </section>
    </>
  );
}

export default function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={<p className="text-muted-foreground">Loading users…</p>}
    >
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
