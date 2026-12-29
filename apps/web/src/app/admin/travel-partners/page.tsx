import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Inbox, ShieldAlert } from "lucide-react";
import { prisma } from "@docbook/database";
import { listTourismPartnersForReview, requireRoles, TOURISM_PARTNER_REVIEW_STATUSES, type TourismPartnerReviewStatus } from "@docbook/business-logic";
import { PartnerLink } from "@/components/tourism/partner-link";
import { PartnerReviewCard } from "@/components/tourism/partner-review";
import { PageHeader } from "@/components/ui/page-header";
import { getTranslator } from "@/lib/i18n/server-t";
import { requireTourismUser } from "@/lib/tourism-page";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Travel partners" };

type Props = { searchParams: Promise<{ status?: string }> };

async function Content({ searchParams }: Props) {
  const ctx = await requireTourismUser("/admin/travel-partners");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const { status: asked } = await searchParams;
  const status = TOURISM_PARTNER_REVIEW_STATUSES.find((s) => s === asked) ?? ("SUBMITTED" satisfies TourismPartnerReviewStatus);
  const { partners, counts } = await listTourismPartnersForReview(prisma, ctx.me.user.id, status);
  const { t } = await getTranslator();
  return (
    <>
      <PageHeader className="uv-fade-up" title={t("tourism.partner.title")} />
      <p className="flex items-start gap-2.5 rounded-2xl bg-hue-amber-soft px-4 py-3 text-sm">
        <ShieldAlert className="mt-0.5 size-4 shrink-0 text-hue-amber" aria-hidden />
        {t("tourism.partner.reviewIntro")}
      </p>
      <PartnerLink url={`${process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ?? ""}/for-travel-partners`} />
      <nav aria-label={t("tourism.partner.title")} className="flex flex-wrap gap-2">
        {TOURISM_PARTNER_REVIEW_STATUSES.map((s) => (
          <Link
            key={s}
            href={`/admin/travel-partners?status=${s}`}
            aria-current={s === status ? "page" : undefined}
            className={cn("inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm max-md:min-h-11", s === status ? "border-brand bg-brand-soft font-medium text-brand-ink" : "border-border bg-card hover:bg-muted")}
          >
            {t(`tourism.partner.state.${s}`)}
            <span className="text-xs text-muted-foreground tabular-nums">{counts[s]}</span>
          </Link>
        ))}
      </nav>
      {partners.length ? (
        <ul className="grid items-start gap-4 xl:grid-cols-2">
          {partners.map((p) => (
            <PartnerReviewCard key={`${p.id}-${p.status}`} partner={p} />
          ))}
        </ul>
      ) : (
        <p className="uv-panel flex items-center gap-3 p-4 text-sm text-muted-foreground">
          <Inbox className="size-5 shrink-0 text-hue-teal" aria-hidden />
          {t("tourism.partner.noneHere")}
        </p>
      )}
    </>
  );
}

export default function TravelPartnersPage(props: Props) {
  return (
    <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}>
      <Content {...props} />
    </Suspense>
  );
}
