import { connection } from "next/server";
import Link from "next/link";
import { prisma } from "@docbook/database";
import { listMyWaitlist, toWaitlistDto } from "@docbook/business-logic";
import { PageShell } from "@/components/layout/page-shell";
import { requireAuthedUser } from "@/lib/api-auth";
import { WaitlistForm } from "./waitlist-form";

export default async function PatientWaitlistPage() {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) {
    return (
      <PageShell>
        <p className="text-sm text-muted-foreground">
          <Link href="/login" className="underline">
            Sign in
          </Link>{" "}
          to join a waitlist.
        </p>
      </PageShell>
    );
  }

  const rows = (await listMyWaitlist(prisma, authed.userId)).map(toWaitlistDto);

  return (
    <PageShell>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            Waitlist
          </h1>
          <p className="text-sm text-muted-foreground">
            Get notified when a cancelled slot opens for a doctor on a given IST
            day.
          </p>
        </div>
        <WaitlistForm />
        <ul className="flex flex-col gap-3">
          {rows.length === 0 ? (
            <li className="text-sm text-muted-foreground">No waitlist entries.</li>
          ) : (
            rows.map((r) => (
              <li key={r.id} className="uv-panel p-4 text-sm">
                <p className="font-medium">
                  {r.doctor.displayName ?? r.doctor.slug} · {r.preferredDate}
                </p>
                <p className="text-muted-foreground">
                  {r.notifiedAt
                    ? `Notified ${r.notifiedAt.slice(0, 10)}`
                    : "Waiting"}
                </p>
              </li>
            ))
          )}
        </ul>
      </div>
    </PageShell>
  );
}
