import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { UserRoleName } from "@docbook/database";
import { prisma } from "@docbook/database";
import {
  countAdminUsersByRole,
  listAdminUsers,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { AdminUsersTable } from "./users-table";
import { UserTypeTabs } from "./user-type-tabs";

const ROLES = new Set([
  "PATIENT",
  "DOCTOR",
  "CLINIC_OWNER",
  "CLINIC_STAFF",
  "SUPER_ADMIN",
]);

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

  const [{ users, total }, roleCounts] = await Promise.all([
    listAdminUsers(prisma, {
      q,
      role,
      take: pageSize,
      skip: (page - 1) * pageSize,
    }),
    countAdminUsersByRole(prisma, q),
  ]);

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
      <section className="uv-fade-up-delay">
        <UserTypeTabs counts={roleCounts} />
        <div role="tabpanel" id="admin-users-panel">
          <AdminUsersTable
            users={users.map((u) => ({
              id: u.id,
              name: u.name,
              email: u.email,
              phone: u.phone,
              createdAt: u.createdAt,
              roles: u.roles,
              doctorProfileId: u.doctorProfile?.id ?? null,
            }))}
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
