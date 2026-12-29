"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HeartHandshake, IndianRupee, Pencil, Plus, Stethoscope, Users, X } from "lucide-react";
import type { listCarePlansAdmin, listCarePlanSubscribers } from "@docbook/business-logic";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";
import { KpiCard } from "@/components/ui/kpi-card";
import { RupeeInput, paiseToRupeesInput, rupeesInputToPaise } from "@/components/forms/rupee-input";
import { MultiPick, type PickOption } from "@/components/offers/multi-pick";
import { rupees } from "@/components/offers/money";
import { formatDate } from "@/lib/format-ist";

type Data = Awaited<ReturnType<typeof listCarePlansAdmin>>;
type Plan = Data["plans"][number];
type Subscriber = Awaited<ReturnType<typeof listCarePlanSubscribers>>[number];

const PERIODS = [
  { value: "MONTHLY", label: "Monthly" },
  { value: "QUARTERLY", label: "Quarterly" },
  { value: "YEARLY", label: "Yearly" },
] as const;

type Draft = {
  id: string | null;
  code: string;
  name: string;
  description: string;
  price: string;
  period: string;
  membersCovered: number;
  consultsPerMonth: number;
  consultsPerDay: number;
  specialityIds: string[];
  isActive: boolean;
  sortOrder: number;
};

function draftOf(p: Plan | null, nextOrder: number): Draft {
  return p
    ? {
        id: p.id,
        code: p.code,
        name: p.name,
        description: p.description ?? "",
        price: paiseToRupeesInput(p.pricePaise),
        period: p.period,
        membersCovered: p.membersCovered,
        consultsPerMonth: p.consultsPerMonth,
        consultsPerDay: p.consultsPerDay,
        specialityIds: p.specialityIds,
        isActive: p.isActive,
        sortOrder: p.sortOrder,
      }
    : {
        id: null,
        code: "",
        name: "",
        description: "",
        price: "",
        period: "MONTHLY",
        membersCovered: 1,
        consultsPerMonth: 4,
        consultsPerDay: 1,
        specialityIds: [],
        isActive: true,
        sortOrder: nextOrder,
      };
}

const PLAN_COLUMNS: DataListColumn[] = [
  { id: "name", header: "Plan" },
  { id: "code", header: "Code" },
  { id: "price", header: "Price (₹)", align: "right" },
  { id: "period", header: "Billing period" },
  { id: "perMonth", header: "Consults / month", align: "right" },
  { id: "perDay", header: "Consults / day", align: "right" },
  { id: "people", header: "People", align: "right" },
  { id: "specialities", header: "Specialities" },
  { id: "members", header: "Active members", align: "right" },
  { id: "status", header: "Status" },
  { id: "actions", header: "Actions", actions: true },
];

const SUB_COLUMNS: DataListColumn[] = [
  { id: "patient", header: "Patient" },
  { id: "email", header: "Email", hiddenByDefault: true },
  { id: "plan", header: "Plan" },
  { id: "status", header: "Status" },
  { id: "used", header: "Used this month" },
  { id: "people", header: "People", align: "right" },
  { id: "ends", header: "Period ends" },
];

const SUB_STATUS = (s: string) => (s === "ACTIVE" ? "Active" : s === "CANCELLED" ? "Ends at period end" : "Ended");

const PERIOD_SHORT: Record<string, string> = { MONTHLY: "/ month", QUARTERLY: "/ quarter", YEARLY: "/ year" };

export function CarePlanManager({
  data,
  subscribers,
  specialities,
}: {
  data: Data;
  subscribers: Subscriber[];
  specialities: PickOption[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [planFilter, setPlanFilter] = useState("");
  const [subs, setSubs] = useState(subscribers);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));

  async function save() {
    if (!draft) return;
    setError(null);
    const pricePaise = rupeesInputToPaise(draft.price);
    if (pricePaise == null) {
      setError("Enter the price in rupees, for example 299.");
      return;
    }
    const body = {
      code: draft.code,
      name: draft.name,
      description: draft.description || null,
      pricePaise,
      period: draft.period,
      membersCovered: draft.membersCovered,
      consultsPerMonth: draft.consultsPerMonth,
      consultsPerDay: draft.consultsPerDay,
      specialityIds: draft.specialityIds,
      isActive: draft.isActive,
      sortOrder: draft.sortOrder,
    };
    const res = await fetch(draft.id ? `/api/v1/admin/care-plans/${encodeURIComponent(draft.id)}` : "/api/v1/admin/care-plans", {
      method: draft.id ? "PUT" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    if (!res?.ok) {
      const b = (await res?.json().catch(() => null)) as { message?: string } | null;
      setError(b?.message ?? "Save failed.");
      return;
    }
    setDraft(null);
    startTransition(() => router.refresh());
  }

  async function filterSubs(planId: string) {
    setPlanFilter(planId);
    const res = await fetch(`/api/v1/admin/care-plans/subscribers${planId ? `?planId=${encodeURIComponent(planId)}` : ""}`).catch(() => null);
    const b = res?.ok ? await res.json().catch(() => null) : null;
    if (Array.isArray(b?.results)) setSubs(b.results);
  }

  return (
    <div className="flex flex-col gap-6">
      {!data.enabled ? (
        <p className="rounded-xl border border-warning/30 bg-warning-soft text-warning px-4 py-3 text-sm">
          Care plans are <strong>off</strong>: patients don&apos;t see them. Turn them on in{" "}
          <Link href="/admin/settings?section=offers" className="font-medium underline underline-offset-4">
            Settings → Plans and offers
          </Link>
          .
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard tone="teal" label="Active members" value={data.totals.subscribers} icon={<Users className="size-4" aria-hidden />} />
        <KpiCard tone="sky" label="Covered consults this month" value={data.totals.consultsThisMonth} icon={<Stethoscope className="size-4" aria-hidden />} />
        <KpiCard tone="lavender"
          label="Doctor payouts owed"
          value={rupees(data.totals.payoutsOwedPaise)}
          hint={`${data.totals.payoutsOwedCount} consults`}
          icon={<IndianRupee className="size-4" aria-hidden />}
        />
        <KpiCard tone="peach"
          label="Per-consult doctor rate"
          value={rupees(data.payoutPaise)}
          hint={<Link href="/admin/settings?section=offers" className="underline-offset-4 hover:underline">Change in settings</Link>}
          icon={<HeartHandshake className="size-4" aria-hidden />}
        />
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-heading text-xl font-semibold">Plans</h2>
          <button type="button" className="uv-btn-primary h-9" onClick={() => setDraft(draftOf(null, data.plans.length))}>
            <Plus className="size-4" aria-hidden /> New plan
          </button>
        </div>

        {draft ? (
          <form
            className="uv-panel grid gap-4 p-5 md:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <div className="flex items-center justify-between md:col-span-2">
              <h3 className="font-heading text-lg font-semibold">{draft.id ? `Edit ${draft.name || "plan"}` : "New care plan"}</h3>
              <button type="button" className="uv-btn-ghost h-8 px-2" onClick={() => setDraft(null)} aria-label="Close">
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <label className="flex flex-col gap-1 text-sm">
              Name
              <input className="uv-field h-10" value={draft.name} onChange={(e) => set("name", e.target.value)} required maxLength={80} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Code
              <input
                className="uv-field h-10 font-mono"
                value={draft.code}
                onChange={(e) => set("code", e.target.value.toLowerCase())}
                required
                placeholder="family-monthly"
                disabled={Boolean(draft.id)}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm md:col-span-2">
              Short description (shown to patients)
              <input className="uv-field h-10" value={draft.description} onChange={(e) => set("description", e.target.value)} maxLength={400} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-sm">
                Price
                <RupeeInput value={draft.price} onChange={(e) => set("price", e.target.value)} placeholder="299" />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Billing period
                <select className="uv-field h-10" value={draft.period} onChange={(e) => set("period", e.target.value)}>
                  {PERIODS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <label className="flex flex-col gap-1 text-sm">
                People covered
                <select className="uv-field h-10" value={draft.membersCovered} onChange={(e) => set("membersCovered", Number(e.target.value))}>
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>
                      {n === 1 ? "Just the buyer" : `Buyer + ${n - 1}`}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Consults / month
                <input type="number" min={1} max={200} className="uv-field h-10" value={draft.consultsPerMonth} onChange={(e) => set("consultsPerMonth", Number(e.target.value))} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                Consults / day
                <input type="number" min={1} max={20} className="uv-field h-10" value={draft.consultsPerDay} onChange={(e) => set("consultsPerDay", Number(e.target.value))} />
              </label>
            </div>
            <div className="flex flex-col gap-1 text-sm md:col-span-2">
              <span>Eligible specialities (none picked = all)</span>
              <MultiPick options={specialities} value={draft.specialityIds} onChange={(v) => set("specialityIds", v)} placeholder="Search specialities" emptyLabel="All specialities" />
            </div>
            <div className="flex flex-wrap items-center gap-4 md:col-span-2">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 accent-brand" checked={draft.isActive} onChange={(e) => set("isActive", e.target.checked)} />
                On sale
              </label>
              <label className="flex items-center gap-2 text-sm">
                Order
                <input type="number" min={0} max={1000} className="uv-field h-9 w-20" value={draft.sortOrder} onChange={(e) => set("sortOrder", Number(e.target.value))} />
              </label>
              <div className="ml-auto flex gap-2">
                <button type="button" className="uv-btn-ghost h-10" onClick={() => setDraft(null)}>
                  Cancel
                </button>
                <button type="submit" className="uv-btn-primary h-10" disabled={pending}>
                  Save plan
                </button>
              </div>
            </div>
            {error ? <p className="text-sm text-destructive md:col-span-2">{error}</p> : null}
          </form>
        ) : null}

        <DataList
          listId="admin-care-plans"
          label="Plans"
          columns={PLAN_COLUMNS}
          cardsClassName="grid gap-3 md:grid-cols-2 xl:grid-cols-3"
          rows={data.plans.map((p) => {
            const members = (
              <button type="button" className="text-xs font-medium text-brand hover:underline" onClick={() => void filterSubs(p.id)}>
                {p.subscribers} active member{p.subscribers === 1 ? "" : "s"}
              </button>
            );
            const edit = (
              <button type="button" className="uv-btn-ghost h-8 px-2.5 text-xs" onClick={() => setDraft(draftOf(p, 0))}>
                <Pencil className="size-3.5" aria-hidden /> Edit
              </button>
            );
            const badge = (
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${p.isActive ? "bg-brand-soft text-brand-ink" : "bg-muted text-muted-foreground"}`}>
                {p.isActive ? "On sale" : "Hidden"}
              </span>
            );
            return {
              id: p.id,
              cells: {
                name: { v: p.name, node: <span className="font-medium">{p.name}</span> },
                code: { v: p.code, node: <span className="font-mono text-xs">{p.code}</span> },
                price: { v: p.pricePaise / 100, node: rupees(p.pricePaise) },
                period: { v: PERIODS.find((x) => x.value === p.period)?.label ?? p.period },
                perMonth: { v: p.consultsPerMonth },
                perDay: { v: p.consultsPerDay },
                people: { v: p.membersCovered },
                specialities: { v: p.specialities.length ? p.specialities.join(", ") : "All specialities" },
                members: { v: p.subscribers, node: members },
                status: { v: p.isActive ? "On sale" : "Hidden", node: badge },
                actions: { v: null, node: edit },
              },
              card: (
                <article className="uv-panel flex h-full flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-heading text-base font-semibold">{p.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">{p.code}</p>
                    </div>
                    {badge}
                  </div>
                  <p className="text-sm">
                    <span className="font-heading text-xl font-semibold">{rupees(p.pricePaise)}</span>{" "}
                    <span className="text-muted-foreground">{PERIOD_SHORT[p.period]}</span>
                  </p>
                  <dl className="grid grid-cols-3 gap-2 text-xs">
                    <div className="rounded-lg bg-muted/60 p-2">
                      <dt className="text-muted-foreground">Per month</dt>
                      <dd className="font-semibold">{p.consultsPerMonth}</dd>
                    </div>
                    <div className="rounded-lg bg-muted/60 p-2">
                      <dt className="text-muted-foreground">Per day</dt>
                      <dd className="font-semibold">{p.consultsPerDay}</dd>
                    </div>
                    <div className="rounded-lg bg-muted/60 p-2">
                      <dt className="text-muted-foreground">People</dt>
                      <dd className="font-semibold">{p.membersCovered}</dd>
                    </div>
                  </dl>
                  <p className="truncate text-xs text-muted-foreground">{p.specialities.length ? p.specialities.join(", ") : "All specialities"}</p>
                  <div className="mt-auto flex items-center justify-between gap-2">
                    {members}
                    {edit}
                  </div>
                </article>
              ),
            };
          })}
          empty={<p className="uv-panel p-5 text-sm text-muted-foreground">No plans yet. Create one to start selling memberships.</p>}
        />
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-heading text-xl font-semibold">Subscribers</h2>
          <select className="uv-field h-9 w-56" value={planFilter} onChange={(e) => void filterSubs(e.target.value)} aria-label="Filter by plan">
            <option value="">All plans</option>
            {data.plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <DataList
          listId="admin-care-plan-subscribers"
          label="Subscribers"
          columns={SUB_COLUMNS}
          rows={subs.map((s) => ({
            id: s.id,
            cells: {
              patient: {
                v: s.patient,
                node: (
                  <>
                    <p className="font-medium">{s.patient}</p>
                    <p className="text-xs text-muted-foreground">{s.email}</p>
                  </>
                ),
              },
              email: { v: s.email },
              plan: { v: s.plan },
              status: {
                v: SUB_STATUS(s.status),
                node: (
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${s.status === "ACTIVE" ? "bg-brand-soft text-brand-ink" : "bg-muted text-muted-foreground"}`}>
                    {SUB_STATUS(s.status)}
                  </span>
                ),
              },
              used: { v: `${s.usedThisMonth} of ${s.consultsPerMonth}`, sort: s.usedThisMonth },
              people: { v: s.members },
              ends: { v: s.currentPeriodEnd ? formatDate(s.currentPeriodEnd) : null, sort: s.currentPeriodEnd },
            },
          }))}
          empty={<p className="uv-panel px-4 py-6 text-center text-sm text-muted-foreground">No subscribers yet.</p>}
        />
      </section>
    </div>
  );
}
