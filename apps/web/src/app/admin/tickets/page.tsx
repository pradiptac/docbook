import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listSupportTickets, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { TicketsTable } from "./tickets-table";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/tickets");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }

  const rows = await listSupportTickets(prisma, { take: 1000 });
  const initial = rows.map((r) => ({
    id: r.id,
    email: r.email,
    subject: r.subject,
    body: r.body,
    status: r.status,
    tags: r.tags,
    adminNote: r.adminNote,
    createdAt: r.createdAt.toISOString(),
  }));

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          Super Admin
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Support tickets
        </h1>
        <p className="text-muted-foreground">
          Triage tickets from `/support`. Guest article proposals are tagged “content”.
        </p>
      </div>
      <section className="uv-fade-up-delay">
        <TicketsTable initial={initial} />
      </section>
    </>
  );
}

export default function AdminTicketsPage() {
  return (
    <Suspense
      fallback={
        <p className="min-h-[60vh] text-muted-foreground">Loading tickets…</p>
      }
    >
      <Content />
    </Suspense>
  );
}
