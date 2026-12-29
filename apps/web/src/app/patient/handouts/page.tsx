import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookOpenText } from "lucide-react";
import { prisma } from "@docbook/database";
import { listPatientHandouts } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { HandoutRow } from "@/components/handouts/handout-list";
import { DataList } from "@/components/ui/data-list/data-list";
import { formatDateKey } from "@/lib/format-ist";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/handouts");
  const { handouts } = await listPatientHandouts(prisma, ctx.me.user.id);
  return (
    <div className="flex flex-col gap-4">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-sky-soft text-hue-sky">
          <BookOpenText className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            Leaflets from your doctors
          </h1>
          <p className="text-sm text-muted-foreground">
            Advice given at your visits and your family&apos;s, in English and
            Hindi. Open one to read or print it.
          </p>
        </div>
      </div>
      {handouts.length ? (
        <DataList
          listId="patient-handouts"
          label="Leaflets from your doctors"
          cardsClassName="flex flex-col gap-2"
          columns={[
            { id: "date", header: "Visit date" },
            { id: "title", header: "Leaflet" },
            { id: "doctor", header: "Doctor" },
            { id: "for", header: "For" },
            { id: "language", header: "Language" },
            { id: "read", header: "Opened" },
          ]}
          rows={handouts.map((h, i) => ({
            id: h.id,
            keywords: h.titleHi ?? undefined,
            cells: {
              date: { v: formatDateKey(h.visitOn.slice(0, 10)), sort: h.visitOn },
              title: {
                v: h.title,
                node: (
                  <Link href={`/patient/handouts/${h.id}`} className="font-medium hover:text-brand">
                    {h.title}
                  </Link>
                ),
              },
              doctor: { v: h.doctorName },
              for: { v: h.forName ?? "Me" },
              language: { v: h.hasHindi ? "English and Hindi" : "English" },
              read: { v: h.readAt ? "Yes" : "New" },
            },
            card: <HandoutRow h={h} index={i} />,
          }))}
        />
      ) : (
        <p className="uv-panel p-4 text-sm text-muted-foreground">
          No leaflets yet. When a doctor gives you one at a visit, it shows up
          here and on that visit.
        </p>
      )}
    </div>
  );
}

export default function HandoutsPage() {
  return (
    <PageShell width="md" chrome="app">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
