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
import { PageShell } from "@/components/layout/page-shell";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/prescriptions");
  try {
    requireRoles(ctx.roles, ["PATIENT", "SUPER_ADMIN"]);
  } catch {
    redirect("/login");
  }

  const rows = (
    await listPatientPrescriptions(prisma, ctx.me.user.id)
  ).map(toPrescriptionDto);

  return (
    <div className="flex flex-col gap-8">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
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
