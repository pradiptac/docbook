import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { AuthorizationError, getDoctorReach } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { ReachClient } from "./reach-client";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/reach");
  const data = await getDoctorReach(prisma, ctx.me.user.id, undefined, 500).catch((e: unknown) => {
    if (e instanceof AuthorizationError) return null;
    throw e;
  });
  if (!data) redirect("/register/doctor");
  if (!data.enabled) notFound();
  const { t } = await getTranslator();
  return (
    <div className="flex flex-col gap-5">
      <div className="uv-fade-up flex flex-col gap-1">
        <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">{t("labs.reachTitle")}</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">{t("labs.reachIntro")}</p>
      </div>
      <ReachClient initial={data} />
    </div>
  );
}

export default function DoctorReachPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">…</p>}>
      <Content />
    </Suspense>
  );
}
