import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { AuthorizationError, listLabBookingsForLab } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { LabBoardClient } from "./board-client";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/lab-tests");
  const { t } = await getTranslator();
  const data = await listLabBookingsForLab(prisma, ctx.me.user.id).catch((e: unknown) => {
    if (e instanceof AuthorizationError) return null;
    throw e;
  });
  if (!data) {
    return (
      <div className="uv-panel flex max-w-xl flex-col gap-2 p-6">
        <h1 className="font-heading text-2xl font-semibold">{t("labs.portalTitle")}</h1>
        <p className="text-sm text-muted-foreground">{t("labs.portalNotLab")}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-5">
      <div className="uv-fade-up flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <p className="uv-label">{data.lab.name}</p>
          <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">{t("labs.portalTitle")}</h1>
          <p className="text-sm text-muted-foreground">{t("labs.portalIntro")}</p>
        </div>
        <Link href="/clinic/lab-tests/catalogue" className="uv-btn-secondary h-10">
          {t("labs.catalogueTitle")}
        </Link>
      </div>
      <LabBoardClient initial={data} />
    </div>
  );
}

export default function ClinicLabTestsPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">…</p>}>
      <Content />
    </Suspense>
  );
}
