"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HeartHandshake, IndianRupee, Pencil, Plus, Stethoscope, Users, X } from "lucide-react";
import type { listCarePlansAdmin, listCarePlanSubscribers } from "@docbook/business-logic";
import { KpiCard } from "@/components/ui/kpi-card";
import { RupeeInput, paiseToRupeesInput, rupeesInputToPaise } from "@/components/forms/rupee-input";
import { MultiPick, type PickOption } from "@/components/offers/multi-pick";
import { rupees } from "@/components/offers/money";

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

function fmtDate(iso: string | null) {
  return iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";
}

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

        {data.plans.length ? (
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {data.plans.map((p) => (
              <li key={p.id} className="uv-panel flex flex-col gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-heading text-base font-semibold">{p.name}</p>
                    <p className="font-mono text-xs text-muted-foreground">{p.code}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${p.isActive ? "bg-brand-soft text-brand-ink" : "bg-muted text-muted-foreground"}`}>
                    {p.isActive ? "On sale" : "Hidden"}
                  </span>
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
                  <button type="button" className="text-xs font-medium text-brand hover:underline" onClick={() => void filterSubs(p.id)}>
                    {p.subscribers} active member{p.subscribers === 1 ? "" : "s"}
                  </button>
                  <button type="button" className="uv-btn-ghost h-8 px-2.5 text-xs" onClick={() => setDraft(draftOf(p, 0))}>
                    <Pencil className="size-3.5" aria-hidden /> Edit
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="uv-panel p-5 text-sm text-muted-foreground">No plans yet. Create one to start selling memberships.</p>
        )}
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
        <div className="uv-panel overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Patient</th>
                <th className="px-4 py-2.5 font-medium">Plan</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Used this month</th>
                <th className="px-4 py-2.5 font-medium">People</th>
                <th className="px-4 py-2.5 font-medium">Period ends</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {subs.length ? (
                subs.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-2.5">
                      <p className="font-medium">{s.patient}</p>
                      <p className="text-xs text-muted-foreground">{s.email}</p>
                    </td>
                    <td className="px-4 py-2.5">{s.plan}</td>
                    <td className="px-4 py-2.5">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${s.status === "ACTIVE" ? "bg-brand-soft text-brand-ink" : "bg-muted text-muted-foreground"}`}>
                        {s.status === "ACTIVE" ? "Active" : s.status === "CANCELLED" ? "Ends at period end" : "Ended"}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 tabular-nums">
                      {s.usedThisMonth} / {s.consultsPerMonth}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums">{s.members}</td>
                    <td className="px-4 py-2.5">{fmtDate(s.currentPeriodEnd)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">
                    No subscribers yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
