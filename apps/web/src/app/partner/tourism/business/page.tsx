import { Suspense } from "react";
import type { Metadata } from "next";
import { Info } from "lucide-react";
import { prisma } from "@docbook/database";
import { getMyTourismPartner, getTourismPartnerTypes, hasAnyRole, listTourismCities, TOURISM_PARTNER_DOCUMENT_KINDS, TOURISM_PARTNER_MAX_DOCUMENTS } from "@docbook/business-logic";
import { PartnerBusiness } from "@/components/tourism/partner-business";
import { PageHeader } from "@/components/ui/page-header";
import { isImpersonated } from "@/lib/api-auth";
import { getTranslator } from "@/lib/i18n/server-t";
import { requireTourismUser } from "@/lib/tourism-page";

export const metadata: Metadata = { title: "Your travel business" };

async function Content() {
  // The public page says what this is, with sign-up and sign-in side by side.
  const ctx = await requireTourismUser("/partner/tourism/business", "/for-travel-partners");
  const userId = ctx.me.user.id;
  const { t } = await getTranslator();
  // An admin signed in as them does not see their business or documents here.
  const blocked = isImpersonated(ctx.session) ? "tourism.req.eGone" : hasAnyRole(ctx.roles, ["SUPER_ADMIN"]) ? "tourism.partner.eAdmin" : null;
  const [partner, types, cities] = blocked ? [null, [], []] : await Promise.all([getMyTourismPartner(prisma, userId), getTourismPartnerTypes(prisma), listTourismCities(prisma)]);
  const closed = blocked ?? (!partner && !types.length ? "tourism.partner.closedType" : null);
  return (
    <>
      <PageHeader className="uv-fade-up" title={t("tourism.partner.bizTitle")} description={partner?.status === "APPROVED" ? undefined : t("tourism.partner.bizIntro")} />
      {closed ? (
        <p className="uv-panel flex items-start gap-3 p-4 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-hue-sky" aria-hidden />
          {t(closed)}
        </p>
      ) : (
        <PartnerBusiness key={partner?.status ?? "new"} partner={partner} types={types} cities={cities} kinds={TOURISM_PARTNER_DOCUMENT_KINDS} maxDocuments={TOURISM_PARTNER_MAX_DOCUMENTS} />
      )}
    </>
  );
}

export default function PartnerBusinessPage() {
  return (
    <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}>
      <Content />
    </Suspense>
  );
}
