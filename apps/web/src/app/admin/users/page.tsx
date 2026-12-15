import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listAdminUsers, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { AdminNav } from "../admin-nav";
import { UserRoleControls } from "./role-controls";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/users");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/login?next=/admin/users");
  }

  const users = await listAdminUsers(prisma, { take: 100 });

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Super Admin
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Users
        </h1>
        <p className="text-muted-foreground">
          Search-ready directory with role grants for platform operators.
        </p>
      </div>
      <AdminNav current="/admin/users" />
      <section className="uv-fade-up-delay flex flex-col gap-3">
        {users.map((user) => (
          <article key={user.id} className="uv-panel flex flex-col gap-3 p-5">
            <div>
              <h2 className="font-heading text-xl font-medium">{user.name}</h2>
              <p className="text-sm text-muted-foreground">
                {user.email}
                {user.phone ? ` · ${user.phone}` : ""}
              </p>
              <p className="mt-1 text-sm">
                Roles: {user.roles.join(", ") || "—"}
              </p>
            </div>
            <UserRoleControls userId={user.id} roles={user.roles} />
          </article>
        ))}
      </section>
    </>
  );
}

export default function AdminUsersPage() {
  return (
    <PageShell>
      <Suspense fallback={<p className="text-muted-foreground">Loading users…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
