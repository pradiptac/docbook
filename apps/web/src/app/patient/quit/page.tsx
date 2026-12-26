import { Suspense } from "react";
import { redirect } from "next/navigation";
import { CigaretteOff } from "lucide-react";
import { prisma } from "@docbook/database";
import { myQuit, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { QuitPanel } from "@/components/quit/quit-panel";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/quit");
  try {
    requireRoles(ctx.roles, ["PATIENT"]);
  } catch {
    redirect("/forbidden");
  }
  const { t } = await getTranslator();
  const data = await myQuit(prisma, ctx.me.user.id);
  return (
    <div className="flex flex-col gap-5">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-mint-soft text-hue-mint">
          <CigaretteOff className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            {t("engage.quitTitle")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("engage.quitIntro")}
          </p>
        </div>
      </div>
      <QuitPanel initial={data} />
    </div>
  );
}

/** Plan N1: quit tobacco: a daily tick, money saved and help with cravings. */
export default function QuitPage() {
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
