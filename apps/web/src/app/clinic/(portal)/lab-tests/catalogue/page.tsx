import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@docbook/database";
import { AuthorizationError, getLabPortal } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { CatalogueClient } from "./catalogue-client";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/lab-tests/catalogue");
  const { t } = await getTranslator();
  const data = await getLabPortal(prisma, ctx.me.user.id).catch((e: unknown) => {
    if (e instanceof AuthorizationError) return null;
    throw e;
  });
  if (!data) {
    return (
      <div className="uv-panel flex max-w-xl flex-col gap-2 p-6">
        <h1 className="font-heading text-2xl font-semibold">{t("labs.catalogueTitle")}</h1>
        <p className="text-sm text-muted-foreground">{t("labs.portalNotLab")}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-5">
      <Link href="/clinic/lab-tests" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        {t("labs.portalTitle")}
      </Link>
      <div className="uv-fade-up flex flex-col gap-1">
        <p className="uv-label">{data.lab.name}</p>
        <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">{t("labs.catalogueTitle")}</h1>
        <p className="text-sm text-muted-foreground">{t("labs.catalogueIntro")}</p>
      </div>
      <CatalogueClient initial={data} />
    </div>
  );
}

export default function LabCataloguePage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">…</p>}>
      <Content />
    </Suspense>
  );
}
