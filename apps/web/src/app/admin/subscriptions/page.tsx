import { Suspense } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  listAdminPlans,
  pageAdminSubscriptions,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { StatusBadge } from "@/components/ui/status-badge";
import { fmtDateTime } from "@/lib/status";
import { GrantPlanForm } from "./grant-form";

const PAGE_SIZES = [10, 20, 50] as const;

type SearchParams = Promise<{ page?: string; pageSize?: string }>;

async function Content({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/subscriptions");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }

  const sizeParam = Number(params.pageSize);
  const pageSize = (PAGE_SIZES as readonly number[]).includes(sizeParam)
    ? sizeParam
    : 20;
  const [result, plans] = await Promise.all([
    pageAdminSubscriptions(prisma, {
      page: Number(params.page) || 1,
      pageSize,
    }),
    listAdminPlans(prisma),
  ]);

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          Super Admin
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Subscriptions
        </h1>
        <p className="text-muted-foreground">
          Complimentary grants are audited; paid activation still goes through
          webhooks.
        </p>
      </div>
      <GrantPlanForm planCodes={plans.map((p) => p.code)} />
      <section className="uv-fade-up-delay flex flex-col gap-3">
        {result.total === 0 ? (
          <p className="uv-panel p-5 text-sm text-muted-foreground">
            No subscriptions yet.
          </p>
        ) : null}
        {result.rows.map((sub) => {
          const owner = sub.doctor
            ? {
                kind: "Doctor",
                name: sub.doctor.displayName || sub.doctor.slug,
                href: `/doctor/${sub.doctor.slug}`,
              }
            : sub.clinic
              ? {
                  kind: "Clinic",
                  name: sub.clinic.name,
                  href: `/clinic/${sub.clinic.slug}`,
                }
              : null;
          return (
            <article
              key={sub.id}
              className="uv-panel flex flex-wrap items-start gap-x-4 gap-y-2 p-5 text-sm"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {owner ? (
                    <Link
                      href={owner.href}
                      className="truncate font-heading text-lg font-semibold hover:underline"
                    >
                      {owner.name}
                    </Link>
                  ) : (
                    <span className="font-heading text-lg font-semibold text-muted-foreground">
                      Unassigned
                    </span>
                  )}
                  {owner ? (
                    <span className="rounded-full bg-foreground/[.06] px-2 py-0.5 text-xs text-muted-foreground">
                      {owner.kind}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-muted-foreground">
                  <span className="font-medium text-foreground">
                    {sub.plan.name}
                  </span>
                  {" · "}
                  Starts {fmtDateTime(sub.startsAt)}
                  {sub.endsAt ? ` · ends ${fmtDateTime(sub.endsAt)}` : ""}
                </p>
              </div>
              <StatusBadge status={sub.status} />
            </article>
          );
        })}
        {result.total > 0 ? <Pager {...result} /> : null}
      </section>
    </>
  );
}

function pageHref(page: number, pageSize: number): string {
  const qs = new URLSearchParams();
  if (page > 1) qs.set("page", String(page));
  if (pageSize !== 20) qs.set("pageSize", String(pageSize));
  const q = qs.toString();
  return q ? `/admin/subscriptions?${q}` : "/admin/subscriptions";
}

function Pager({
  total,
  page,
  pageSize,
  pageCount,
}: {
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
}) {
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const navBtn =
    "inline-flex size-9 items-center justify-center rounded-[var(--radius)] border border-border bg-card transition-colors hover:bg-foreground/[.04]";
  const disabledBtn = `${navBtn} pointer-events-none opacity-40`;
  return (
    <nav
      aria-label="Subscriptions pages"
      className="flex flex-wrap items-center justify-between gap-3 pt-1 text-sm text-muted-foreground"
    >
      <p>
        Showing {from}–{to} of {total}
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-1">
          <span className="mr-1">Rows</span>
          {PAGE_SIZES.map((size) => (
            <Link
              key={size}
              href={pageHref(1, size)}
              aria-current={size === pageSize ? "true" : undefined}
              className={
                size === pageSize
                  ? "rounded-full bg-foreground px-2.5 py-1 text-xs font-medium text-background"
                  : "rounded-full px-2.5 py-1 text-xs hover:bg-foreground/[.06]"
              }
            >
              {size}
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={pageHref(page - 1, pageSize)}
            aria-label="Previous page"
            aria-disabled={page <= 1}
            tabIndex={page <= 1 ? -1 : undefined}
            className={page <= 1 ? disabledBtn : navBtn}
          >
            <ChevronLeft aria-hidden className="size-4" />
          </Link>
          <span className="min-w-12 text-center tabular-nums text-foreground">
            {page} / {pageCount}
          </span>
          <Link
            href={pageHref(page + 1, pageSize)}
            aria-label="Next page"
            aria-disabled={page >= pageCount}
            tabIndex={page >= pageCount ? -1 : undefined}
            className={page >= pageCount ? disabledBtn : navBtn}
          >
            <ChevronRight aria-hidden className="size-4" />
          </Link>
        </div>
      </div>
    </nav>
  );
}

export default function AdminSubscriptionsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense
      fallback={<p className="text-muted-foreground">Loading subscriptions…</p>}
    >
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
