import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarCheck, Stethoscope, Waypoints } from "lucide-react";
import { prisma } from "@docbook/database";
import { listPatientReferrals } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { formatDate } from "@/lib/format-ist";
import { REF_STATUS, URGENCY } from "@/components/engagement/referral-status";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/referrals");
  const rows = await listPatientReferrals(prisma, ctx.me.user.id);
  return (
    <div className="flex flex-col gap-4">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-teal-soft text-hue-teal">
          <Waypoints className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            Referrals
          </h1>
          <p className="text-sm text-muted-foreground">
            Specialists your doctor wants you to see. Book from here; your
            doctor sees when you do.
          </p>
        </div>
      </div>
      {rows.length ? (
        <ul className="flex flex-col gap-3">
          {rows.map((r) => {
            const st = REF_STATUS[r.status];
            const open = r.status === "sent" || r.status === "accepted";
            return (
              <li
                key={r.id}
                className="uv-panel flex flex-wrap items-start justify-between gap-3 p-4"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-sky-soft text-hue-sky">
                    <Stethoscope className="size-5" aria-hidden />
                  </span>
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="flex flex-wrap items-center gap-1.5 font-semibold">
                      {r.toDoctor}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${st.chip}`}
                      >
                        {open ? "To book" : st.label}
                      </span>
                      {r.urgency !== "routine" ? (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${URGENCY[r.urgency].chip}`}
                        >
                          {URGENCY[r.urgency].label}
                        </span>
                      ) : null}
                    </span>
                    {r.toSpecialities.length ? (
                      <span className="text-xs text-muted-foreground">
                        {r.toSpecialities.join(", ")}
                      </span>
                    ) : null}
                    <span className="text-sm">{r.reason}</span>
                    <span className="text-xs text-muted-foreground">
                      For {r.patient} · referred by {r.fromDoctor} on{" "}
                      {formatDate(r.createdAt)}
                    </span>
                    {r.bookedFor ? (
                      <span className="inline-flex items-center gap-1 text-xs text-hue-mint">
                        <CalendarCheck className="size-3.5" aria-hidden />
                        Visit on {formatDate(r.bookedFor)}
                      </span>
                    ) : null}
                  </div>
                </div>
                {open ? (
                  <Link
                    href={`/doctor/${r.toSlug}`}
                    className="uv-btn-primary h-10 text-sm"
                  >
                    Book a visit
                  </Link>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="uv-panel flex items-start gap-3 p-5">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-teal-soft text-hue-teal">
            <Waypoints className="size-5" aria-hidden />
          </span>
          <p className="text-sm text-muted-foreground">
            No referrals. When a doctor refers you to a specialist, it shows
            here with a link to book.
          </p>
        </div>
      )}
    </div>
  );
}

export default function PatientReferralsPage() {
  return (
    <PageShell width="lg" chrome="app">
      <Suspense
        fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
      >
        <Content />
      </Suspense>
    </PageShell>
  );
}
