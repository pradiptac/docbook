"use client";

import { useState } from "react";
import type { TourismPartnerReviewDto } from "@docbook/business-logic";
import { useT } from "@/components/i18n/locale-provider";
import { PartnerStatePill } from "@/components/tourism/partner-parts";
import { PartnerReviewCard } from "@/components/tourism/partner-review";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { formatDate } from "@/lib/format-ist";

const COLUMNS: DataListColumn[] = [
  { id: "name", header: "Business" },
  { id: "type", header: "Type" },
  { id: "owner", header: "Applied by" },
  { id: "received", header: "Received" },
  { id: "cities", header: "Cities" },
  { id: "documents", header: "Documents", align: "right" },
  { id: "reason", header: "Reason", hiddenByDefault: true },
  { id: "status", header: "Status" },
  { id: "actions", header: "Actions", actions: true },
];

/** Travel partners of one status: cards to review, or a table whose rows open the same card. */
export function PartnerList({ partners }: { partners: TourismPartnerReviewDto[] }) {
  const t = useT();
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <DataList
      listId="admin-travel-partners"
      label={t("tourism.partner.title")}
      columns={COLUMNS}
      cardsClassName="grid items-start gap-4 xl:grid-cols-2"
      rows={partners.map((p) => {
        const card = <PartnerReviewCard key={`${p.id}-${p.status}`} partner={p} />;
        const open = openId === p.id;
        return {
          id: p.id,
          cells: {
            name: { v: p.businessName ?? t(`tourism.partner.type.${p.type}`) },
            type: { v: t(`tourism.partner.type.${p.type}`) },
            owner: { v: p.ownerName },
            received: { v: p.submittedAt ? formatDate(p.submittedAt) : null, sort: p.submittedAt },
            cities: { v: p.cities.join(", ") || null },
            documents: { v: p.documents.length },
            reason: { v: p.reason },
            status: { v: t(`tourism.partner.state.${p.status}`), node: <PartnerStatePill status={p.status} t={t} /> },
            actions: {
              v: null,
              node: (
                <button
                  type="button"
                  className="uv-btn-secondary h-9 px-3 text-sm"
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? null : p.id)}
                >
                  {open ? "Close" : "Open"}
                </button>
              ),
            },
          },
          card,
          detail: open ? card : undefined,
        };
      })}
    />
  );
}
