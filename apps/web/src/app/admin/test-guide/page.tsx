import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { prisma } from "@docbook/database";
import { listAdminTestGuide, requireRoles } from "@docbook/business-logic";
import { DataList } from "@/components/ui/data-list/data-list";
import { formatDate } from "@/lib/format-ist";
import { getCurrentUserContext } from "@/lib/session";
import { cn } from "@/lib/utils";

const chip = "inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/test-guide");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const rows = await listAdminTestGuide(prisma);
  const reviewed = rows.filter((r) => r.review).length;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <p className="uv-label">Super Admin · Directory</p>
          <h1 className="font-heading text-4xl font-semibold tracking-tight">Test guide</h1>
          <p className="max-w-2xl text-muted-foreground">
            The pages on{" "}
            <Link href="/test-guide" target="_blank" className="underline-offset-4 hover:underline">
              Lab test guide
            </Link>{" "}
            that explain each test. {reviewed} of {rows.length} are reviewed by a doctor. Other pages say so, and search engines are asked
            to skip them. Tests people can book are added by partner labs.
          </p>
        </div>
        <Link
          href="/admin/test-guide/new"
          className="uv-btn-primary inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold"
        >
          <Plus className="size-4" aria-hidden />
          Add test
        </Link>
      </div>
      <DataList
        listId="admin-test-guide"
        label="Tests in the guide"
        empty="No tests found."
        columns={[
          { id: "name", header: "Test" },
          { id: "topic", header: "Topic" },
          { id: "review", header: "Review" },
          { id: "text", header: "Text" },
          { id: "shown", header: "On the website" },
          { id: "updated", header: "Last change", hiddenByDefault: true },
          { id: "actions", header: "Actions", actions: true },
        ]}
        rows={rows.map((r) => {
          const review = r.review
            ? `${r.review.doctor}, ${formatDate(r.review.reviewedAt)}`
            : r.reviewOutdated
              ? "Text changed, review again"
              : "Not reviewed";
          return {
            id: r.slug,
            keywords: r.aka.join(" "),
            cells: {
              name: { v: r.name, node: <span className="font-medium">{r.name}</span> },
              topic: { v: r.groupLabel },
              review: {
                v: review,
                node: (
                  <span className={cn(chip, r.review ? "bg-hue-mint-soft text-hue-mint" : "bg-hue-amber-soft text-hue-amber")}>
                    {review}
                  </span>
                ),
              },
              text: { v: !r.builtIn ? "Added here" : r.edited ? "Edited" : "Built in" },
              shown: {
                v: r.hidden ? "Hidden" : "Shown",
                node: (
                  <span className={cn(chip, r.hidden ? "bg-muted text-muted-foreground" : "bg-hue-sky-soft text-hue-sky")}>
                    {r.hidden ? "Hidden" : "Shown"}
                  </span>
                ),
              },
              updated: { v: r.updatedAt ? formatDate(r.updatedAt) : "", sort: r.updatedAt },
              actions: {
                v: null,
                node: (
                  <Link
                    href={`/admin/test-guide/${r.slug}`}
                    className="font-medium text-brand-ink hover:underline"
                    aria-label={`Open ${r.name}`}
                  >
                    Open
                  </Link>
                ),
              },
            },
          };
        })}
      />
    </div>
  );
}

export default function AdminTestGuidePage() {
  return (
    <Suspense fallback={<p className="min-h-[60vh] text-muted-foreground">Loading…</p>}>
      <Content />
    </Suspense>
  );
}
