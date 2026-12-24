import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { refillSlip } from "@docbook/business-logic";
import { rxVerifyUrl } from "@/lib/rx-pdf";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { PrintButton } from "@/components/print/print-button";
import { formatDate } from "@/lib/format-ist";

/** On paper only the slip prints, black on white. */
const PRINT_CSS = `@media print {
  body:has(#refill-slip) * { visibility: hidden; }
  #refill-slip, #refill-slip * { visibility: visible; color: #000 !important; }
  #refill-slip { position: absolute; left: 0; top: 0; width: 100%; background: #fff !important; box-shadow: none !important; border-color: #999 !important; }
}`;

function fmt(iso: string | null) {
  if (!iso) return "Not recorded";
  return formatDate(iso);
}

function Row({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-3 border-b border-border py-2 text-sm last:border-b-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium text-foreground">{value || "Not recorded"}</dd>
    </div>
  );
}

async function Slip({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=/patient/medicines/refill/${id}/print`);
  const slip = await refillSlip(prisma, ctx.me.user.id, id).catch(() => null);
  if (!slip) notFound();
  const reg = [slip.registrationNumber, slip.registrationCouncil].filter(Boolean).join(", ");
  return (
    <>
      <style>{PRINT_CSS}</style>
      <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
        <Link href="/patient/medicines" className="uv-btn-ghost h-9 text-sm">
          Back to medicines
        </Link>
        <PrintButton label="Print refill slip" />
      </div>
      <article id="refill-slip" className="uv-panel mx-auto max-w-xl p-6">
        <header className="mb-4 flex items-start justify-between gap-3 border-b border-border pb-3">
          <div>
            <p className="text-xs font-medium text-hue-teal">Docbook</p>
            <h1 className="font-heading text-xl font-semibold">Refill approval</h1>
          </div>
          <p className="text-right text-xs text-muted-foreground">
            Approved
            <br />
            <span className="font-medium text-foreground">{fmt(slip.approvedOn)}</span>
          </p>
        </header>
        <dl>
          <Row label="Patient" value={slip.patientName} />
          <Row label="Medicine" value={slip.medicineName} />
          <Row label="Dosage" value={[slip.dosage, slip.frequency].filter(Boolean).join(" · ") || null} />
          {slip.instructions ? <Row label="Instructions" value={slip.instructions} /> : null}
          <Row label="Doctor" value={slip.doctorName} />
          <Row label="Registration no." value={reg || null} />
          <Row
            label="Original prescription"
            value={[slip.rxNumber, fmt(slip.prescribedOn)].filter(Boolean).join(" · ") || null}
          />
          {slip.verifyCode ? <Row label="Verify at" value={rxVerifyUrl(slip.verifyCode)} /> : null}
          <Row label="Approved on" value={fmt(slip.approvedOn)} />
          {slip.doctorNote ? <Row label="Doctor's note" value={slip.doctorNote} /> : null}
        </dl>
        <p className="mt-4 rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
          Show this approval with your original prescription at the pharmacy. This slip is not a new prescription.
        </p>
        <p className="mt-2 text-[10px] text-muted-foreground">Reference {slip.id}</p>
      </article>
    </>
  );
}

export default function RefillSlipPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <PageShell width="lg" chrome="app">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Slip params={params} />
      </Suspense>
    </PageShell>
  );
}
