import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ShieldPlus } from "lucide-react";
import { prisma } from "@docbook/database";
import { listEmergencyCards } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { EmergencyBoard } from "@/components/engagement/emergency-board";
import { publicBaseUrl, qrSvg } from "@/lib/share-qr";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/emergency");
  const view = await listEmergencyCards(prisma, ctx.me.user.id);
  const base = publicBaseUrl();
  const qr: Record<string, string> = {};
  for (const p of view)
    if (p.card)
      qr[p.familyMemberId ?? "self"] = await qrSvg(
        `${base}/share/emergency/${p.card.token}`,
        "#9F1239",
      );
  return (
    <div className="flex flex-col gap-4">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-rose-soft text-hue-rose">
          <ShieldPlus className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            Emergency card
          </h1>
          <p className="text-sm text-muted-foreground">
            What a paramedic or a stranger needs to help you: blood group,
            allergies, conditions, medicines and who to call.
          </p>
        </div>
      </div>
      <EmergencyBoard people={view} qr={qr} base={base} />
    </div>
  );
}

export default function Page() {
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
