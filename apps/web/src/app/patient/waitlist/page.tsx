import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { prisma } from "@docbook/database";
import {
  buildWaitlistBookPath,
  listMyWaitlist,
  toWaitlistDto,
} from "@docbook/business-logic";
import { PageShell } from "@/components/layout/page-shell";
import { requireAuthedUser } from "@/lib/api-auth";
import { StatusBadge } from "@/components/ui/status-badge";
import { todayIstDateString } from "@docbook/business-logic";
import { WaitlistForm } from "./waitlist-form";

export default function PatientWaitlistPage() {
  return (
    <Suspense
      fallback={
        <PageShell>
          <p className="text-sm text-muted-foreground">Loading…</p>
        </PageShell>
      }
    >
      <WaitlistContent />
    </Suspense>
  );
}

async function WaitlistContent() {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) {
    return (
      <PageShell>
        <p className="text-sm text-muted-foreground">
          <Link href="/login?next=/patient/waitlist" className="underline">
            Sign in
          </Link>{" "}
          to join a waitlist.
        </p>
      </PageShell>
    );
  }

  const raw = await listMyWaitlist(prisma, authed.userId);
  const today = todayIstDateString();
  const active = raw
    .map((row, i) => ({ row, dto: toWaitlistDto(row), i }))
    .filter(({ dto }) => dto.preferredDate >= today);

  // Deduplicate by doctor + preferred date (keep earliest created).
  const seen = new Set<string>();
  const entries = active.filter(({ dto }) => {
    const key = `${dto.doctor.slug}|${dto.preferredDate}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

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
        <section
          aria-label="Join a waitlist"
          className="uv-panel p-5 sm:p-6"
        >
          <WaitlistForm />
        </section>
        <ul className="flex flex-col gap-3">
          {entries.length === 0 ? (
            <li className="text-sm text-muted-foreground">
              No active waitlist entries.
            </li>
          ) : (
            entries.map(({ row: source, dto: r }) => {
              const bookHref =
                r.notifiedAt && source.startsAtPref
                  ? buildWaitlistBookPath({
                      doctorSlug: r.doctor.slug,
                      startsAt: source.startsAtPref,
                      practiceLocationId: r.practiceLocationId,
                      associationId: r.associationId,
                      waitlistId: r.id,
                    })
                  : `/book/${encodeURIComponent(r.doctor.slug)}${
                      r.associationId
                        ? `?associationId=${encodeURIComponent(r.associationId)}&date=${encodeURIComponent(r.preferredDate)}`
                        : r.practiceLocationId
                          ? `?locationId=${encodeURIComponent(r.practiceLocationId)}&date=${encodeURIComponent(r.preferredDate)}`
                          : `?date=${encodeURIComponent(r.preferredDate)}`
                    }`;
              return (
                <li
                  key={r.id}
                  className="uv-panel flex flex-col gap-2 p-4 text-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="font-medium">
                      {r.doctor.displayName ?? r.doctor.slug}, {r.preferredDate}
                    </p>
                    <StatusBadge
                      status={r.notifiedAt ? "RESOLVED" : "PENDING"}
                      label={r.notifiedAt ? "Notified" : "Waiting"}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link
                      href={bookHref}
                      className={
                        r.notifiedAt
                          ? "uv-btn-primary h-10 text-sm max-md:min-h-11"
                          : "uv-btn-ghost h-10 text-sm max-md:min-h-11"
                      }
                    >
                      {r.notifiedAt ? "Book now" : "View availability"}
                    </Link>
                  </div>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </PageShell>
  );
}
