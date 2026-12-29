import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, FlaskConical } from "lucide-react";
import { prisma } from "@docbook/database";
import { listMyLabBookings } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { LAB_STATUS_KEYS, LabStatusPill, rupees, slotLabel } from "@/components/labs/lab-ui";
import { DataList } from "@/components/ui/data-list/data-list";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/lab-tests");
  const [{ t, locale }, list] = await Promise.all([getTranslator(), listMyLabBookings(prisma, ctx.me.user.id, undefined, { take: 500 })]);
  return (
    <div className="flex flex-col gap-5 sm:gap-7">
      <div className="uv-fade-up flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-4xl">{t("labs.myTitle")}</h1>
          <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">{t("labs.myIntro")}</p>
        </div>
        <Link href="/lab-tests" className="uv-btn-primary h-10">
          <FlaskConical className="size-4" aria-hidden />
          {t("labs.bookTests")}
        </Link>
      </div>
      {list.length ? (
        <DataList
          listId="patient-lab-tests"
          label={t("labs.myTitle")}
          cardsClassName="flex flex-col gap-2.5"
          columns={[
            { id: "when", header: t("engage.hDate") },
            { id: "lab", header: t("tourism.req.lab") },
            { id: "tests", header: t("labs.kindTests") },
            { id: "mode", header: t("labs.fKind") },
            { id: "status", header: t("table.colStatus") },
            { id: "total", header: `${t("labs.total")} (₹)`, align: "right" },
          ]}
          rows={list.map((b) => ({
            id: b.id,
            cells: {
              when: { v: slotLabel(b.slotStart, locale), sort: b.slotStart },
              lab: {
                v: b.lab.name,
                node: (
                  <Link href={`/patient/lab-tests/${b.id}`} className="font-medium hover:text-brand">
                    {b.lab.name}
                  </Link>
                ),
              },
              tests: { v: b.items.map((i) => i.name).join(", ") },
              mode: { v: b.mode === "HOME" ? t("labs.modeHome") : t("labs.modeVisit") },
              status: { v: t(LAB_STATUS_KEYS[b.status] ?? "labs.stBooked"), node: <LabStatusPill status={b.status} t={t} /> },
              total: { v: b.totalPaise / 100, node: rupees(b.totalPaise) },
            },
            card: (
              <Link href={`/patient/lab-tests/${b.id}`} className="uv-panel flex items-center gap-4 p-4 transition-colors hover:border-brand/40">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{b.lab.name}</span>
                    <LabStatusPill status={b.status} t={t} />
                  </div>
                  <p className="truncate text-sm text-muted-foreground">{b.items.map((i) => i.name).join(", ")}</p>
                  <p className="text-xs text-muted-foreground">
                    {b.mode === "HOME" ? t("labs.modeHome") : t("labs.modeVisit")} · {slotLabel(b.slotStart, locale)} · {rupees(b.totalPaise)}
                  </p>
                </div>
                <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            ),
          }))}
        />
      ) : (
        <p className="rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">{t("labs.myEmpty")}</p>
      )}
    </div>
  );
}

export default function MyLabTestsPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">…</p>}>
      <Content />
    </Suspense>
  );
}
