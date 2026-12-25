import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Baby, UserPlus } from "lucide-react";
import { prisma } from "@docbook/database";
import { getChildHealth, listChildren } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { ChildHealthBoard } from "@/components/child/child-health-board";
import { formatDateKey } from "@/lib/format-ist";

async function Content({
  searchParams,
}: {
  searchParams: Promise<{ child?: string }>;
}) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/children");
  const userId = ctx.me.user.id;
  const { child: wanted } = await searchParams;
  const list = await listChildren(prisma, userId);
  const activeKey =
    list.children.find((c) => c.key === wanted)?.key ?? list.children[0]?.key;
  const child = activeKey
    ? await getChildHealth(prisma, userId, activeKey)
    : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="uv-fade-up flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hue-peach-soft text-hue-peach">
          <Baby className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            Child health
          </h1>
          <p className="text-sm text-muted-foreground">
            Growth on WHO charts, everyday milestones and the vaccine schedule,
            for each child in one place.
          </p>
        </div>
      </div>

      {list.needDob.map((m) => (
        <Link
          key={m.key}
          href="/patient/family"
          className="uv-panel flex items-center gap-2 p-3 text-sm hover:border-brand"
        >
          <UserPlus className="size-4 text-brand" aria-hidden />
          Add {m.name}&apos;s date of birth to see their growth chart and
          vaccines
        </Link>
      ))}

      {list.children.length > 1 ? (
        <nav aria-label="Choose a child" className="flex flex-wrap gap-2">
          {list.children.map((c) => (
            <Link
              key={c.key}
              href={`/patient/children?child=${c.key}`}
              aria-current={c.key === activeKey ? "page" : undefined}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors ${
                c.key === activeKey
                  ? "border-brand bg-brand-soft text-brand"
                  : "border-border hover:border-brand"
              }`}
            >
              <span className="grid size-7 place-items-center rounded-lg bg-hue-peach-soft text-hue-peach">
                <Baby className="size-4" aria-hidden />
              </span>
              <span className="flex flex-col leading-tight">
                <span className="font-medium">{c.name}</span>
                <span className="text-xs text-muted-foreground">{c.age}</span>
              </span>
            </Link>
          ))}
        </nav>
      ) : null}

      {child ? (
        <>
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{child.name}</span> ·{" "}
            {child.age} · born {formatDateKey(child.dob)}
            {child.sex ? ` · ${child.sex === "female" ? "girl" : "boy"}` : ""}
          </p>
          <ChildHealthBoard key={child.key} initial={child} mode="parent" />
        </>
      ) : (
        <div className="uv-panel flex items-start gap-3 p-5">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-mint-soft text-hue-mint">
            <Baby className="size-5" aria-hidden />
          </span>
          <div className="flex min-w-0 flex-1 flex-col items-start gap-3">
            <p className="text-sm text-muted-foreground">
              Add a child with their date of birth to start a growth chart, a
              milestone checklist and their vaccine schedule.
            </p>
            <Link
              href="/patient/family"
              className="uv-btn-primary h-10 px-4 text-sm"
            >
              Add a child
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ChildHealthPage({
  searchParams,
}: {
  searchParams: Promise<{ child?: string }>;
}) {
  return (
    <PageShell width="lg" chrome="app">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}
