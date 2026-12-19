import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getWellnessReminders } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { WellnessClient } from "./wellness-client";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/reminders");
  const data = await getWellnessReminders(prisma, ctx.me.user.id);
  if (!data.enabled) notFound();
  const { t } = await getTranslator();
  return (
    <div className="flex flex-col gap-5 sm:gap-7">
      <div className="uv-fade-up flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-4xl">{t("labs.wellTitle")}</h1>
        <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">{t("labs.wellIntro")}</p>
      </div>
      <WellnessClient initial={data} />
    </div>
  );
}

export default function WellnessPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">…</p>}>
      <Content />
    </Suspense>
  );
}
