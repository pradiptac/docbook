import { redirect } from "next/navigation";
import { Inbox, Info } from "lucide-react";
import { prisma } from "@docbook/database";
import { listTourismRequestsForProvider, requireRoles, TOURISM_MAX_QUESTIONS, TOURISM_OPTION_MAX_DAYS, type TourismProviderArea } from "@docbook/business-logic";
import { PageHeader } from "@/components/ui/page-header";
import { isImpersonated } from "@/lib/api-auth";
import { hasClinicPortalRole } from "@/lib/clinic-portal";
import { getTranslator } from "@/lib/i18n/server-t";
import type { requireTourismUser } from "@/lib/tourism-page";
import { ProviderRequests } from "./provider-requests";

/** Travel care requests in the doctor and in the clinic portal, where labs work too. */
export async function ProviderRequestsPage({ ctx, area }: { ctx: Awaited<ReturnType<typeof requireTourismUser>>; area: TourismProviderArea }) {
  if (area === "clinic") {
    if (!hasClinicPortalRole(ctx.roles)) redirect("/forbidden");
  } else {
    try {
      requireRoles(ctx.roles, ["DOCTOR"]);
    } catch {
      redirect("/forbidden");
    }
  }
  const { t } = await getTranslator();
  // An admin signed in as them sees no patient's request here.
  const requests = isImpersonated(ctx.session) ? [] : await listTourismRequestsForProvider(prisma, ctx.me.user.id, area);
  return (
    <>
      <PageHeader className="uv-fade-up" title={t("tourism.req.nav")} description={t("tourism.req.intro")} />
      <p className="flex items-start gap-2.5 rounded-2xl bg-hue-sky-soft px-4 py-3 text-sm">
        <Info className="mt-0.5 size-4 shrink-0 text-hue-sky" aria-hidden />
        {t("tourism.req.neutral")}
      </p>
      {requests.length ? (
        <ProviderRequests requests={requests} maxQuestions={TOURISM_MAX_QUESTIONS} optionDays={TOURISM_OPTION_MAX_DAYS} />
      ) : (
        <div className="uv-panel flex items-center gap-3 p-4 text-sm text-muted-foreground">
          <Inbox className="size-5 shrink-0 text-hue-teal" aria-hidden />
          {t("tourism.req.none")}
        </div>
      )}
    </>
  );
}
