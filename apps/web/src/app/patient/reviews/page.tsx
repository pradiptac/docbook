import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  listReviewableAppointments,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageShell } from "@/components/layout/page-shell";
import { ReviewForm } from "./review-form";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/reviews");
  try {
    requireRoles(ctx.roles, ["PATIENT", "SUPER_ADMIN"]);
  } catch {
    redirect("/login");
  }

  const rows = await listReviewableAppointments(prisma, ctx.me.user.id);
  const appointments = rows
    .map((a) => {
      const canReviewDoctor = !a.review;
      const canReviewClinic = Boolean(a.clinicBranch && !a.clinicReview);
      if (!canReviewDoctor && !canReviewClinic) return null;
      return {
        id: a.id,
        label: `${a.doctor.displayName ?? a.doctor.slug}${
          a.clinicBranch?.clinic.name ? ` @ ${a.clinicBranch.clinic.name}` : ""
        } · ${a.startsAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}`,
        canReviewDoctor,
        canReviewClinic,
        clinicName: a.clinicBranch?.clinic.name ?? null,
      };
    })
    .filter((a): a is NonNullable<typeof a> => a != null);

  return (
    <div className="flex flex-col gap-8">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Feedback
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Review a visit
        </h1>
        <p className="text-muted-foreground">
          Rate the doctor and, for clinic visits, the clinic itself.
        </p>
      </div>
      <div className="uv-fade-up-delay">
        <ReviewForm appointments={appointments} />
      </div>
      <Link href="/patient" className="uv-btn-ghost h-10 w-fit">
        Back to patient home
      </Link>
    </div>
  );
}

export default function PatientReviewsPage() {
  return (
    <PageShell width="md">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
