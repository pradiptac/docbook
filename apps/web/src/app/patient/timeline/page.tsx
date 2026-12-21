import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listTimelinePeople } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { PageHeader } from "@/components/ui/page-header";
import { TimelineBoard } from "./timeline-board";

const RELATION: Record<string, string> = {
  SELF: "Me",
  SPOUSE: "Spouse",
  CHILD: "Child",
  PARENT: "Parent",
  SIBLING: "Sibling",
  OTHER: "Family",
};

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/timeline");
  const people = await listTimelinePeople(prisma, ctx.me.user.id);
  return (
    <TimelineBoard
      people={people.map((p) => ({
        key: p.key,
        name: p.key === "self" ? "Me" : p.name,
        relation: RELATION[p.relationship] ?? "Family",
      }))}
    />
  );
}

export default function PatientTimelinePage() {
  return (
    <PageShell width="lg" chrome="app">
      <PageHeader
        className="uv-fade-up"
        title="Health timeline"
        description="Visits, prescriptions, reports, vitals and vaccines for each person in your family, in one place."
      />
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
