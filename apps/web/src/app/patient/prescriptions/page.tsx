import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  listPatientPrescriptions,
  requireRoles,
  toPrescriptionDto,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { RemindMeButton } from "@/components/engagement/remind-me-button";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/prescriptions");
  try {
    requireRoles(ctx.roles, ["PATIENT", "SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden");
  }

  const rows = (
    await listPatientPrescriptions(prisma, ctx.me.user.id)
  ).map(toPrescriptionDto);
  const reminded = await prisma.medicineReminder.findMany({
    where: { userId: ctx.me.user.id, prescriptionItemId: { not: null } },
    select: { prescriptionItemId: true },
  });
  const itemIds = new Set(reminded.map((r) => r.prescriptionItemId));
  const withReminders = new Set(rows.filter((p) => p.items.some((i) => itemIds.has(i.id))).map((p) => p.id));

  return (
    <div className="flex flex-col gap-8">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          Your care
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Prescriptions
        </h1>
        <p className="text-muted-foreground">
          Medicines issued after your visits.
        </p>
      </div>

      {rows.length === 0 ? (
        <p className="text-muted-foreground">No prescriptions yet.</p>
      ) : (
        <ul className="uv-fade-up-delay flex flex-col gap-3">
          {rows.map((p) => (
            <li key={p.id} className="uv-panel flex flex-col gap-2 p-5 text-sm">
              <p className="font-heading text-lg font-medium">
                {p.doctor.displayName ?? p.doctor.slug}
              </p>
              <p className="text-muted-foreground">
                {new Date(p.createdAt).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                })}
              </p>
              <ul className="text-muted-foreground">
                {p.items.map((i) => (
                  <li key={i.id}>
                    <span className="text-foreground">{i.medicineName}</span> —{" "}
                    {i.dosage}, {i.frequency}, {i.duration}
                    {i.instructions ? ` (${i.instructions})` : ""}
                  </li>
                ))}
              </ul>
              {p.notes ? <p className="text-muted-foreground">{p.notes}</p> : null}
              <div className="flex flex-wrap gap-2 pt-1">
                <RemindMeButton prescriptionId={p.id} initiallyOn={withReminders.has(p.id)} />
                {p.appointmentId ? (
                  <Link href={`/patient/visit/${p.appointmentId}`} className="uv-btn-ghost h-9 text-sm">
                    Visit summary
                  </Link>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      <Link href="/patient" className="uv-btn-ghost h-10 w-fit">
        Back to patient home
      </Link>
    </div>
  );
}

export default function PatientPrescriptionsPage() {
  return (
    <PageShell width="lg">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
