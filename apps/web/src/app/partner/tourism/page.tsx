import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Inbox, Info } from "lucide-react";
import { prisma } from "@docbook/database";
import { getMyTourismPartner, listTourismRequestsForPartner, TOURISM_PARTNER_MAX_QUESTIONS, TOURISM_QUOTE_MAX_DAYS } from "@docbook/business-logic";
import { PartnerPast, PartnerRequests } from "@/components/tourism/partner-desk";
import { PageHeader } from "@/components/ui/page-header";
import { isImpersonated } from "@/lib/api-auth";
import { getTranslator } from "@/lib/i18n/server-t";
import { orNotFound, requireTourismUser } from "@/lib/tourism-page";

export const metadata: Metadata = { title: "Travel requests" };

async function Content() {
  const ctx = await requireTourismUser("/partner/tourism");
  const userId = ctx.me.user.id;
  // Applicants and suspended partners read where they stand on the business page.
  if ((await getMyTourismPartner(prisma, userId))?.status !== "APPROVED") redirect("/partner/tourism/business");
  const { t } = await getTranslator();
  // An admin signed in as them sees no patient's request here.
  const { businessName, requests, past } = isImpersonated(ctx.session)
    ? { businessName: null, requests: [], past: [] }
    : await orNotFound(listTourismRequestsForPartner(prisma, userId));
  return (
    <>
      <PageHeader className="uv-fade-up" title={businessName ?? t("tourism.partner.nav")} description={t("tourism.partner.intro")} />
      <p className="flex items-start gap-2.5 rounded-2xl bg-hue-sky-soft px-4 py-3 text-sm">
        <Info className="mt-0.5 size-4 shrink-0 text-hue-sky" aria-hidden />
        {t("tourism.partner.neutral")}
      </p>
      {requests.length ? (
        <PartnerRequests requests={requests} maxQuestions={TOURISM_PARTNER_MAX_QUESTIONS} quoteDays={TOURISM_QUOTE_MAX_DAYS} />
      ) : (
        <div className="uv-panel flex items-center gap-3 p-4 text-sm text-muted-foreground">
          <Inbox className="size-5 shrink-0 text-hue-teal" aria-hidden />
          {t("tourism.req.none")}
        </div>
      )}
      {past.length ? <PartnerPast past={past} /> : null}
    </>
  );
}

export default function PartnerRequestsPage() {
  return (
    <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}>
      <Content />
    </Suspense>
  );
}
