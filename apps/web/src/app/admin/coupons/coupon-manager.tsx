"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BadgePercent, ChevronDown, IndianRupee, Pencil, Plus, Power, TicketPercent, Users, X } from "lucide-react";
import type { CouponDto } from "@docbook/business-logic";
import { KpiCard } from "@/components/ui/kpi-card";
import { RupeeInput, paiseToRupeesInput, rupeesInputToPaise } from "@/components/forms/rupee-input";
import { MultiPick, type PickOption } from "@/components/offers/multi-pick";
import { rupees } from "@/components/offers/money";
import { formatDate } from "@/lib/format-ist";

const SCOPES = [
  { value: "ALL", label: "Everything" },
  { value: "APPOINTMENTS", label: "Appointments only" },
  { value: "INSTANT_CONSULT", label: "Online consults only" },
  { value: "SPECIALITIES", label: "Chosen specialities" },
  { value: "DOCTORS", label: "Chosen doctors" },
] as const;

type Draft = {
  id: string | null;
  code: string;
  description: string;
  kind: "PERCENT" | "FLAT";
  percent: string;
  flat: string;
  maxDiscount: string;
  totalLimit: string;
  perUserLimit: string;
  startsAt: string;
  endsAt: string;
  firstVisitOnly: boolean;
  scope: string;
  specialityIds: string[];
  doctorProfileIds: string[];
  isActive: boolean;
};

type Redemption = {
  id: string;
  patient: string;
  status: string;
  discountPaise: number;
  paidPaise: number;
  paymentStatus: string;
  purpose: string;
  releaseReason: string | null;
  createdAt: string;
};

/** ISO → value for <input type="datetime-local"> in the viewer's time zone. */
function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function draftOf(c: CouponDto | null): Draft {
  return {
    id: c?.id ?? null,
    code: c?.code ?? "",
    description: c?.description ?? "",
    kind: c?.kind ?? "PERCENT",
    percent: c?.kind === "PERCENT" ? String(c.value) : "10",
    flat: c?.kind === "FLAT" ? paiseToRupeesInput(c.value) : "",
    maxDiscount: paiseToRupeesInput(c?.maxDiscountPaise ?? null),
    totalLimit: c?.totalLimit != null ? String(c.totalLimit) : "",
    perUserLimit: c ? (c.perUserLimit != null ? String(c.perUserLimit) : "") : "1",
    startsAt: toLocalInput(c?.startsAt ?? null),
    endsAt: toLocalInput(c?.endsAt ?? null),
    firstVisitOnly: c?.firstVisitOnly ?? false,
    scope: c?.scope ?? "ALL",
    specialityIds: c?.specialityIds ?? [],
    doctorProfileIds: c?.doctorProfileIds ?? [],
    isActive: c?.isActive ?? true,
  };
}

function valueLabel(c: CouponDto) {
  if (c.kind === "PERCENT") return `${c.value}% off${c.maxDiscountPaise ? ` (up to ${rupees(c.maxDiscountPaise)})` : ""}`;
  return `${rupees(c.value)} off`;
}

function windowLabel(c: CouponDto) {
  const f = (iso: string) => formatDate(iso);
  if (c.startsAt && c.endsAt) return `${f(c.startsAt)} – ${f(c.endsAt)}`;
  if (c.endsAt) return `Until ${f(c.endsAt)}`;
  if (c.startsAt) return `From ${f(c.startsAt)}`;
  return "No end date";
}

function state(c: CouponDto, now: number) {
  if (!c.isActive) return { label: "Off", cls: "bg-muted text-muted-foreground" };
  if (c.endsAt && new Date(c.endsAt).getTime() < now) return { label: "Expired", cls: "bg-muted text-muted-foreground" };
  if (c.startsAt && new Date(c.startsAt).getTime() > now) return { label: "Scheduled", cls: "bg-info-soft text-info" };
  if (c.totalLimit != null && c.usedCount >= c.totalLimit) return { label: "Used up", cls: "bg-warning-soft text-warning" };
  return { label: "Live", cls: "bg-brand-soft text-brand-ink" };
}

const int = (s: string) => (s.trim() === "" ? null : Number.parseInt(s, 10));

export function CouponManager({
  initial,
  specialities,
  doctors,
}: {
  initial: CouponDto[];
  specialities: PickOption[];
  doctors: PickOption[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [redemptions, setRedemptions] = useState<Record<string, Redemption[]>>({});
  const [now] = useState(() => Date.now());
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));

  const totals = useMemo(() => {
    const live = initial.filter((c) => state(c, now).label === "Live").length;
    const used = initial.reduce((s, c) => s + (c.stats?.confirmed ?? 0), 0);
    const given = initial.reduce((s, c) => s + (c.stats?.discountPaise ?? 0), 0);
    const people = initial.reduce((s, c) => s + (c.stats?.patients ?? 0), 0);
    return { live, used, given, people };
  }, [initial, now]);

  async function save() {
    if (!draft) return;
    setError(null);
    const value = draft.kind === "PERCENT" ? int(draft.percent) : rupeesInputToPaise(draft.flat);
    if (value == null || !Number.isFinite(value)) {
      setError(draft.kind === "PERCENT" ? "Enter a percentage." : "Enter the discount in rupees.");
      return;
    }
    const body = {
      code: draft.code,
      description: draft.description || null,
      kind: draft.kind,
      value,
      maxDiscountPaise: draft.kind === "PERCENT" ? rupeesInputToPaise(draft.maxDiscount) : null,
      totalLimit: int(draft.totalLimit),
      perUserLimit: int(draft.perUserLimit),
      startsAt: draft.startsAt ? new Date(draft.startsAt).toISOString() : null,
      endsAt: draft.endsAt ? new Date(draft.endsAt).toISOString() : null,
      firstVisitOnly: draft.firstVisitOnly,
      scope: draft.scope,
      specialityIds: draft.scope === "SPECIALITIES" ? draft.specialityIds : [],
      doctorProfileIds: draft.scope === "DOCTORS" ? draft.doctorProfileIds : [],
      isActive: draft.isActive,
    };
    const res = await fetch(draft.id ? `/api/v1/admin/coupons/${encodeURIComponent(draft.id)}` : "/api/v1/admin/coupons", {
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

  async function toggle(c: CouponDto) {
    const res = await fetch(`/api/v1/admin/coupons/${encodeURIComponent(c.id)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ isActive: !c.isActive }),
    }).catch(() => null);
    if (res?.ok) startTransition(() => router.refresh());
  }

  async function showUses(id: string) {
    if (open === id) {
      setOpen(null);
      return;
    }
    setOpen(id);
    if (redemptions[id]) return;
    const res = await fetch(`/api/v1/admin/coupons/${encodeURIComponent(id)}/redemptions`).catch(() => null);
    const b = res?.ok ? await res.json().catch(() => null) : null;
    setRedemptions((r) => ({ ...r, [id]: Array.isArray(b?.results) ? b.results : [] }));
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard tone="teal" label="Live coupons" value={totals.live} icon={<TicketPercent className="size-4" aria-hidden />} />
        <KpiCard tone="sky" label="Paid uses" value={totals.used} icon={<BadgePercent className="size-4" aria-hidden />} />
        <KpiCard tone="lavender" label="Discount given" value={rupees(totals.given)} icon={<IndianRupee className="size-4" aria-hidden />} />
        <KpiCard tone="peach" label="Patients reached" value={totals.people} icon={<Users className="size-4" aria-hidden />} />
      </div>

      <div className="flex items-center justify-between gap-3">
        <h2 className="font-heading text-xl font-semibold">All coupons</h2>
        <button type="button" className="uv-btn-primary h-9" onClick={() => setDraft(draftOf(null))}>
          <Plus className="size-4" aria-hidden /> New coupon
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
            <h3 className="font-heading text-lg font-semibold">{draft.id ? `Edit ${draft.code}` : "New coupon"}</h3>
            <button type="button" className="uv-btn-ghost h-8 px-2" onClick={() => setDraft(null)} aria-label="Close">
              <X className="size-4" aria-hidden />
            </button>
          </div>
          <label className="flex flex-col gap-1 text-sm">
            Code
            <input
              className="uv-field h-10 font-mono uppercase"
              value={draft.code}
              onChange={(e) => set("code", e.target.value.toUpperCase())}
              required
              placeholder="WELCOME50"
              maxLength={24}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Note (shown to patients)
            <input className="uv-field h-10" value={draft.description} onChange={(e) => set("description", e.target.value)} maxLength={200} placeholder="Welcome offer" />
          </label>
          <div className="grid grid-cols-[auto_1fr_1fr] items-end gap-3 md:col-span-2">
            <label className="flex flex-col gap-1 text-sm">
              Type
              <select className="uv-field h-10" value={draft.kind} onChange={(e) => set("kind", e.target.value as Draft["kind"])}>
                <option value="PERCENT">Percent off</option>
                <option value="FLAT">Flat amount off</option>
              </select>
            </label>
            {draft.kind === "PERCENT" ? (
              <>
                <label className="flex flex-col gap-1 text-sm">
                  Percent
                  <div className="relative">
                    <input type="number" min={1} max={100} className="uv-field h-10 w-full pr-8" value={draft.percent} onChange={(e) => set("percent", e.target.value)} />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">%</span>
                  </div>
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  Max discount
                  <RupeeInput value={draft.maxDiscount} onChange={(e) => set("maxDiscount", e.target.value)} placeholder="No cap" />
                </label>
              </>
            ) : (
              <label className="col-span-2 flex flex-col gap-1 text-sm">
                Amount off
                <RupeeInput value={draft.flat} onChange={(e) => set("flat", e.target.value)} placeholder="100" />
              </label>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-sm">
              Total uses
              <input type="number" min={1} className="uv-field h-10" value={draft.totalLimit} onChange={(e) => set("totalLimit", e.target.value)} placeholder="Unlimited" />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Uses per patient
              <input type="number" min={1} className="uv-field h-10" value={draft.perUserLimit} onChange={(e) => set("perUserLimit", e.target.value)} placeholder="Unlimited" />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-sm">
              Starts
              <input type="datetime-local" className="uv-field h-10" value={draft.startsAt} onChange={(e) => set("startsAt", e.target.value)} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Ends
              <input type="datetime-local" className="uv-field h-10" value={draft.endsAt} onChange={(e) => set("endsAt", e.target.value)} />
            </label>
          </div>
          <label className="flex flex-col gap-1 text-sm">
            Applies to
            <select className="uv-field h-10" value={draft.scope} onChange={(e) => set("scope", e.target.value)}>
              {SCOPES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-wrap items-end gap-4 pb-2">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 accent-brand" checked={draft.firstVisitOnly} onChange={(e) => set("firstVisitOnly", e.target.checked)} />
              First paid visit only
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 accent-brand" checked={draft.isActive} onChange={(e) => set("isActive", e.target.checked)} />
              Active
            </label>
          </div>
          {draft.scope === "SPECIALITIES" ? (
            <div className="flex flex-col gap-1 text-sm md:col-span-2">
              <span>Specialities</span>
              <MultiPick options={specialities} value={draft.specialityIds} onChange={(v) => set("specialityIds", v)} placeholder="Search specialities" />
            </div>
          ) : null}
          {draft.scope === "DOCTORS" ? (
            <div className="flex flex-col gap-1 text-sm md:col-span-2">
              <span>Doctors</span>
              <MultiPick options={doctors} value={draft.doctorProfileIds} onChange={(v) => set("doctorProfileIds", v)} placeholder="Search doctors" />
            </div>
          ) : null}
          {error ? <p className="text-sm text-destructive md:col-span-2">{error}</p> : null}
          <div className="flex justify-end gap-2 md:col-span-2">
            <button type="button" className="uv-btn-ghost h-10" onClick={() => setDraft(null)}>
              Cancel
            </button>
            <button type="submit" className="uv-btn-primary h-10" disabled={pending}>
              Save coupon
            </button>
          </div>
        </form>
      ) : null}

      <div className="uv-panel relative overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">Code</th>
              <th className="px-4 py-2.5 font-medium">Discount</th>
              <th className="px-4 py-2.5 font-medium">Applies to</th>
              <th className="px-4 py-2.5 font-medium">Valid</th>
              <th className="px-4 py-2.5 font-medium">Uses</th>
              <th className="px-4 py-2.5 font-medium">Given</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
              <th className="px-4 py-2.5 font-medium sr-only">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {initial.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-6 text-center text-muted-foreground">
                  No coupons yet.
                </td>
              </tr>
            ) : null}
            {initial.map((c) => {
              const st = state(c, now);
              const scope = SCOPES.find((s) => s.value === c.scope)?.label ?? c.scope;
              const extra = c.scope === "SPECIALITIES" ? c.specialityIds.length : c.scope === "DOCTORS" ? c.doctorProfileIds.length : 0;
              return (
                <FragmentRow key={c.id}>
                  <tr className="align-top">
                    <td className="px-4 py-2.5">
                      <p className="font-mono font-semibold">{c.code}</p>
                      {c.description ? <p className="text-xs text-muted-foreground">{c.description}</p> : null}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="whitespace-nowrap">{valueLabel(c)}</span>
                      {c.firstVisitOnly ? <p className="text-xs text-muted-foreground">First visit only</p> : null}
                    </td>
                    <td className="px-4 py-2.5">
                      {scope}
                      {extra ? <span className="text-muted-foreground"> ({extra})</span> : null}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap">{windowLabel(c)}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap tabular-nums">
                      {c.usedCount}
                      {c.totalLimit != null ? ` / ${c.totalLimit}` : ""}
                      {c.stats?.reserved ? <p className="text-xs text-muted-foreground">{c.stats.reserved} at checkout</p> : null}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums">{rupees(c.stats?.discountPaise ?? 0)}</td>
                    <td className="px-4 py-2.5">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${st.cls}`}>{st.label}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex justify-end gap-1">
                        <button type="button" className="uv-btn-ghost h-8 px-2 text-xs" onClick={() => void showUses(c.id)} aria-expanded={open === c.id}>
                          Uses <ChevronDown className={`size-3.5 transition-transform ${open === c.id ? "rotate-180" : ""}`} aria-hidden />
                        </button>
                        <button type="button" className="uv-btn-ghost h-8 px-2 text-xs" onClick={() => setDraft(draftOf(c))}>
                          <Pencil className="size-3.5" aria-hidden /> Edit
                        </button>
                        <button type="button" className="uv-btn-ghost h-8 px-2 text-xs" onClick={() => void toggle(c)}>
                          <Power className="size-3.5" aria-hidden /> {c.isActive ? "Disable" : "Enable"}
                        </button>
                      </div>
                    </td>
                  </tr>
                  {open === c.id ? (
                    <tr className="bg-muted/40">
                      <td colSpan={8} className="px-4 py-3">
                        {!redemptions[c.id] ? (
                          <p className="text-xs text-muted-foreground">Loading…</p>
                        ) : redemptions[c.id]!.length === 0 ? (
                          <p className="text-xs text-muted-foreground">Not used yet.</p>
                        ) : (
                          <ul className="grid gap-1 text-xs sm:grid-cols-2">
                            {redemptions[c.id]!.map((r) => (
                              <li key={r.id} className="flex items-center justify-between gap-3 rounded-lg bg-card px-3 py-1.5">
                                <span className="truncate">
                                  {r.patient} · {r.purpose === "INSTANT_CONSULT" ? "Consult" : "Appointment"}
                                </span>
                                <span className="shrink-0 tabular-nums text-muted-foreground">
                                  −{rupees(r.discountPaise)} · paid {rupees(r.paidPaise)} · {r.status.toLowerCase()}
                                  {r.releaseReason ? ` (${r.releaseReason})` : ""}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                    </tr>
                  ) : null}
                </FragmentRow>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FragmentRow({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
