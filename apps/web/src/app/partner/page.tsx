import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Coffee } from "lucide-react";
import { prisma } from "@docbook/database";
import { getTourismConfig, hasAnyRole } from "@docbook/business-logic";
import { EmptyState } from "@/components/ui/empty-state";
import { getTranslator } from "@/lib/i18n/server-t";
import { getCurrentUserContext } from "@/lib/session";

export const metadata: Metadata = { title: "Travel partner" };

/** Home of a travel partner without another role: the requests, or a calm page while medical tourism is off. */
async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/partner");
  if ((await getTourismConfig(prisma)).enabled) redirect("/partner/tourism");
  if (!hasAnyRole(ctx.roles, ["TOURISM_PARTNER"])) notFound();
  const { t } = await getTranslator();
  return (
    <EmptyState
      art={false}
      icon={<Coffee aria-hidden />}
      title={t("tourism.deskOffTitle")}
      description={t("tourism.offBody")}
      action={
        <Link href="/partner/account" className="uv-btn-secondary h-9 px-4 text-sm max-md:min-h-11">
          {t("engage.menuAccount")}
        </Link>
      }
    />
  );
}

export default function PartnerHomePage() {
  return (
    <Suspense fallback={<div className="h-24 animate-pulse rounded-2xl bg-muted" />}>
      <Content />
    </Suspense>
  );
}
