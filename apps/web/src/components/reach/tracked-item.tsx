"use client";

import type { ReactNode } from "react";
import { useT } from "@/components/i18n/locale-provider";
import { trackListingClick, useListingImpression } from "./listing-tracker";

/** A list item that records paid listing views and clicks (no-op for unpaid ones). */
export function TrackedListItem({
  doctorId,
  placement,
  campaignId,
  className,
  children,
}: {
  doctorId: string;
  placement: "sponsored" | "featured" | null | undefined;
  campaignId?: string | null;
  className?: string;
  children: ReactNode;
}) {
  const ref = useListingImpression(doctorId, placement, campaignId);
  return (
    <li ref={ref} className={className} onClickCapture={placement ? () => trackListingClick(doctorId, placement, campaignId) : undefined}>
      {children}
    </li>
  );
}

/** "Sponsored" (bought views) or "Featured" (promoted): paid cards are always labelled. */
export function PlacementBadge({ placement }: { placement: "sponsored" | "featured" | null | undefined }) {
  const t = useT();
  if (!placement) return null;
  return placement === "sponsored" ? (
    <span className="inline-flex w-fit items-center rounded-full border border-border bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground" title={t("labs.sponsoredTitle")}>
      {t("labs.sponsored")}
    </span>
  ) : (
    <span className="inline-flex w-fit items-center rounded-full bg-info-soft px-2 py-0.5 text-[11px] font-semibold text-info">{t("labs.featured")}</span>
  );
}
