import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { CalendarClock } from "lucide-react";
import { prisma } from "@docbook/database";
import { PATIENT_CANCEL_REASONS, verifyVisitActionToken, visitActionInfo } from "@docbook/business-logic";
import { PageShell } from "@/components/layout/page-shell";
import { VisitActionClient } from "./visit-action-client";

export const metadata: Metadata = {
  title: "Your visit",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type Props = { params: Promise<{ token: string }> };

function InvalidLink() {
  return (
    <div className="uv-panel flex items-start gap-3 p-6">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-sky-soft text-hue-sky">
        <CalendarClock className="size-5" aria-hidden />
      </span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-3">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">This link has expired</h1>
        <p className="text-sm text-muted-foreground">
          Visit links work until the visit ends. You can still see and change your visits after signing in.
        </p>
        <Link href="/patient/appointments" className="uv-btn-primary h-10">
          My visits
        </Link>
      </div>
    </div>
  );
}

async function Content({ params }: Props) {
  await connection();
  const { token } = await params;
  const v = verifyVisitActionToken(decodeURIComponent(token));
  if (!v) return <InvalidLink />;
  const info = await visitActionInfo(prisma, v.appointmentId).catch(() => null);
  if (!info) return <InvalidLink />;
  return (
    <VisitActionClient
      token={decodeURIComponent(token)}
      info={info}
      reasons={Object.entries(PATIENT_CANCEL_REASONS).map(([value, label]) => ({ value, label }))}
    />
  );
}

/** Public "confirm or cancel" page from the day-before reminder. The signed link is the only credential. */
export default function VisitActionPage({ params }: Props) {
  return (
    <PageShell width="sm">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content params={params} />
      </Suspense>
    </PageShell>
  );
}
