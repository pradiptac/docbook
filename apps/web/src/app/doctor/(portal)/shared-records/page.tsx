import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ExternalLink, FileText, Info, Inbox } from "lucide-react";
import { prisma } from "@docbook/database";
import { listTourismRecordsForDoctor, requireRoles } from "@docbook/business-logic";
import type { MessageKey } from "@docbook/i18n";
import { InitialsAvatar } from "@/components/dashboard/home-parts";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { isImpersonated } from "@/lib/api-auth";
import { formatDate, formatDateKey } from "@/lib/format-ist";
import { getTranslator } from "@/lib/i18n/server-t";
import { requireTourismUser } from "@/lib/tourism-page";
import { DataList } from "@/components/ui/data-list/data-list";

export const metadata: Metadata = { title: "Shared for travel care" };

async function Content() {
  const ctx = await requireTourismUser("/doctor/shared-records");
  try {
    requireRoles(ctx.roles, ["DOCTOR"]);
  } catch {
    redirect("/forbidden");
  }
  const { t } = await getTranslator();
  // An admin signed in as the doctor sees no patient's records here.
    const shared = isImpersonated(ctx.session) ? [] : await listTourismRecordsForDoctor(prisma, ctx.me.user.id, undefined, 1000);
  return (
    <>
      <PageHeader className="uv-fade-up" title={t("tourism.consent.docNav")} description={t("tourism.consent.docIntro")} />
      <p className="flex items-start gap-2.5 rounded-2xl bg-hue-sky-soft px-4 py-3 text-sm">
        <Info className="mt-0.5 size-4 shrink-0 text-hue-sky" aria-hidden />
        {t("tourism.consent.docNeutral")}
      </p>
      {shared.length ? (
        <DataList
          listId="doctor-shared-records"
          label={t("tourism.consent.docNav")}
          columns={[
            { id: "patient", header: t("table.colPatient") },
            { id: "purpose", header: t("tourism.reason") },
            { id: "via", header: t("portal.clinicLabel") },
            { id: "until", header: t("tourism.req.validUntil") },
            { id: "records", header: t("engage.hTab_files") },
          ]}
          cardsClassName="grid items-start gap-4 lg:grid-cols-2"
          rows={shared.map((g) => ({
            id: g.id,
            cells: {
              patient: { v: g.patientName },
              purpose: { v: t(`tourism.consent.purpose.${g.purpose}` as MessageKey) },
              via: { v: g.viaClinic },
              until: { v: formatDate(g.expiresAt), sort: new Date(g.expiresAt).getTime() },
              records: {
                v: g.records.map((r) => r.title).join(", "),
                node: (
                  <span className="flex flex-col gap-1">
                    {g.records.map((r) => (
                      <a key={r.id} href={r.url} target="_blank" rel="noreferrer" className="text-brand hover:underline">
                        {r.title}
                      </a>
                    ))}
                  </span>
                ),
              },
            },
            card: (
              <div className="uv-panel flex min-w-0 flex-col gap-3 p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <InitialsAvatar name={g.patientName} />
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-semibold break-words">{g.patientName}</h2>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {t("tourism.untilDate", { date: formatDate(g.expiresAt) })}
                      {g.viaClinic ? ` · ${t("tourism.consent.via", { name: g.viaClinic })}` : ""}
                    </p>
                    <Badge tone="lavender" className="mt-1.5">
                      {t(`tourism.consent.purpose.${g.purpose}` as MessageKey)}
                    </Badge>
                  </div>
                </div>
                <ul className="flex flex-col divide-y divide-border border-t border-border">
                  {g.records.map((r) => (
                    <li key={r.id} className="flex items-center gap-3 py-2.5 last:pb-0">
                      <FileText className="size-4 shrink-0 text-hue-sky" aria-hidden />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm break-words">{r.title}</p>
                        <p className="text-xs text-muted-foreground tabular-nums">
                          {t(`engage.hKind_${r.kind}` as MessageKey)} · {formatDateKey(r.recordDate)}
                        </p>
                      </div>
                      <a
                        href={r.url}
                        target="_blank"
                        rel="noreferrer"
                        className="uv-btn-secondary h-9 shrink-0 gap-1.5 px-3 text-sm max-md:min-h-11"
                      >
                        <ExternalLink className="size-4" aria-hidden />
                        {t("tourism.consent.openFile")}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ),
          }))}
        />
      ) : (
        <div className="uv-panel flex items-center gap-3 p-4 text-sm text-muted-foreground">
          <Inbox className="size-5 shrink-0 text-hue-teal" aria-hidden />
          {t("tourism.consent.docEmpty")}
        </div>
      )}
    </>
  );
}

export default function SharedRecordsPage() {
  return (
    <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}>
      <Content />
    </Suspense>
  );
}
