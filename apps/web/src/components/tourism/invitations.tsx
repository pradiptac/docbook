"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MailOpen } from "lucide-react";
import type { TourismInvitationDto } from "@docbook/business-logic";
import { useT } from "@/components/i18n/locale-provider";
import { callTourism, TourismCard } from "./parts";

/** Phone invitations waiting for an answer. */
export function TripInvitations({ invitations }: { invitations: TourismInvitationDto[] }) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function answer(id: string, value: "accept" | "decline") {
    setBusy(true);
    setError(null);
    const res = await callTourism<{ caseId: string | null }>(t, "POST", `invitations/${id}`, { answer: value }, "tourism.eTooManyHelpers");
    setBusy(false);
    if (!res.ok) setError(res.message);
    else if (res.data.caseId) return router.push(`/patient/medical-tourism/${res.data.caseId}`);
    router.refresh();
  }

  return (
    <TourismCard icon={MailOpen} hue="amber" title={t("tourism.invitations")}>
      <ul className="flex flex-col gap-3">
        {invitations.map((i) => (
          <li key={i.id} className="flex flex-col gap-2 rounded-xl border border-border p-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{t("tourism.inviteFrom", { name: i.patientName })}</p>
              <p className="text-xs text-muted-foreground">{t(i.seesDocuments ? "tourism.seesHealth" : "tourism.seesTravel")}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" disabled={busy} className="uv-btn-primary h-9 px-4 text-sm max-md:min-h-11" onClick={() => void answer(i.id, "accept")}>
                {t("tourism.accept")}
              </button>
              <button type="button" disabled={busy} className="uv-btn-ghost h-9 px-4 text-sm max-md:min-h-11" onClick={() => void answer(i.id, "decline")}>
                {t("tourism.decline")}
              </button>
            </div>
          </li>
        ))}
      </ul>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </TourismCard>
  );
}
