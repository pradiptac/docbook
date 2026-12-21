"use client";

import { useState } from "react";
import { Loader2, Pencil, Plus } from "lucide-react";
import type { listReachCampaignsAdmin, listReachPackagesAdmin } from "@docbook/business-logic";
import { rupees } from "@/components/offers/money";
import { formatDate } from "@/lib/format-ist";

type Pkg = Awaited<ReturnType<typeof listReachPackagesAdmin>>[number];
type Campaign = Awaited<ReturnType<typeof listReachCampaignsAdmin>>[number];
type Draft = { id: string | null; name: string; views: string; price: string; city: string; specialityId: string; validityDays: string; isActive: boolean; sortOrder: string };

const blank: Draft = { id: null, name: "", views: "1000", price: "", city: "", specialityId: "", validityDays: "90", isActive: true, sortOrder: "0" };

export function ReachAdminClient({
  packages: initialPackages,
  campaigns,
  specialities,
  cities,
}: {
  packages: Pkg[];
  campaigns: Campaign[];
  specialities: { id: string; name: string }[];
  cities: string[];
}) {
  const [packages, setPackages] = useState(initialPackages);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    setError(null);
    const body = {
      name: draft.name,
      views: Number(draft.views),
      pricePaise: Math.round(Number(draft.price) * 100),
      city: draft.city || null,
      specialityId: draft.specialityId || null,
      validityDays: Number(draft.validityDays),
      isActive: draft.isActive,
      sortOrder: Number(draft.sortOrder) || 0,
    };
    const res = await fetch(draft.id ? `/api/v1/admin/reach-packages/${draft.id}` : "/api/v1/admin/reach-packages", {
      method: draft.id ? "PUT" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    const out = (await res?.json().catch(() => null)) as { message?: string } | null;
    if (!res?.ok) {
      setBusy(false);
      return setError(out?.message ?? "Could not save the package.");
    }
    const list = await fetch("/api/v1/admin/reach-packages", { cache: "no-store" }).then((r) => (r.ok ? (r.json() as Promise<Pkg[]>) : packages));
    setPackages(list);
    setBusy(false);
    setDraft(null);
  }

  return (
    <div className="mt-6 flex flex-col gap-8">
      <section className="flex flex-col gap-3" aria-labelledby="packages">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="packages" className="font-heading text-xl font-medium">
            View packages
          </h2>
          <button type="button" onClick={() => setDraft({ ...blank })} className="uv-btn-primary h-10">
            <Plus className="size-4" aria-hidden />
            New package
          </button>
        </div>
        {draft ? (
          <form onSubmit={(e) => void save(e)} className="uv-panel grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex flex-col gap-1 text-sm lg:col-span-2">
              Name
              <input required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className="uv-input h-10" maxLength={80} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Views
              <input required type="number" min={100} value={draft.views} onChange={(e) => setDraft({ ...draft, views: e.target.value })} className="uv-input h-10 tabular-nums" />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Price (₹)
              <input required inputMode="decimal" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value.replace(/[^\d.]/g, "") })} className="uv-input h-10 tabular-nums" />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              City
              <select value={draft.city} onChange={(e) => setDraft({ ...draft, city: e.target.value })} className="uv-input h-10">
                <option value="">Any city</option>
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Speciality
              <select value={draft.specialityId} onChange={(e) => setDraft({ ...draft, specialityId: e.target.value })} className="uv-input h-10">
                <option value="">Any speciality</option>
                {specialities.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Valid for
              <select value={draft.validityDays} onChange={(e) => setDraft({ ...draft, validityDays: e.target.value })} className="uv-input h-10">
                {[30, 60, 90, 180, 365].map((d) => (
                  <option key={d} value={d}>
                    {d} days
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Sort order
              <input type="number" min={0} max={1000} value={draft.sortOrder} onChange={(e) => setDraft({ ...draft, sortOrder: e.target.value })} className="uv-input h-10 tabular-nums" />
            </label>
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" checked={draft.isActive} onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })} className="size-4 accent-brand" />
              On sale
            </label>
            <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-4">
              <button type="submit" disabled={busy} className="uv-btn-primary h-10 disabled:opacity-60">
                {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
                Save package
              </button>
              <button type="button" onClick={() => setDraft(null)} className="uv-btn-secondary h-10">
                Cancel
              </button>
              {error ? (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              ) : null}
            </div>
          </form>
        ) : null}
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Package</th>
                <th className="px-3 py-2 text-right font-medium">Views</th>
                <th className="px-3 py-2 text-right font-medium">Price</th>
                <th className="px-3 py-2 font-medium">Where</th>
                <th className="px-3 py-2 font-medium">Valid</th>
                <th className="px-3 py-2 font-medium">On sale</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {packages.map((p) => (
                <tr key={p.id} className="border-t border-border/70">
                  <td className="px-3 py-2 font-medium">{p.name}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{p.views.toLocaleString("en-IN")}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{rupees(p.pricePaise)}</td>
                  <td className="px-3 py-2 text-muted-foreground">{[p.speciality, p.city].filter(Boolean).join(" · ") || "Anywhere"}</td>
                  <td className="px-3 py-2 text-muted-foreground">{p.validityDays} days</td>
                  <td className="px-3 py-2">{p.isActive ? "Yes" : "No"}</td>
                  <td className="px-3 py-2 text-right">
                    <button
                      type="button"
                      aria-label={`Edit ${p.name}`}
                      onClick={() =>
                        setDraft({
                          id: p.id,
                          name: p.name,
                          views: String(p.views),
                          price: String(p.pricePaise / 100),
                          city: p.city ?? "",
                          specialityId: p.specialityId ?? "",
                          validityDays: String(p.validityDays),
                          isActive: p.isActive,
                          sortOrder: String(p.sortOrder),
                        })
                      }
                      className="inline-flex size-8 items-center justify-center rounded-full hover:bg-muted"
                    >
                      <Pencil className="size-4" aria-hidden />
                    </button>
                  </td>
                </tr>
              ))}
              {packages.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-muted-foreground">
                    No packages yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="campaigns">
        <h2 id="campaigns" className="font-heading text-xl font-medium">
          Campaigns
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">Doctor</th>
                <th className="px-3 py-2 font-medium">Package</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 text-right font-medium">Delivered</th>
                <th className="px-3 py-2 text-right font-medium">Clicks</th>
                <th className="px-3 py-2 text-right font-medium">Paid</th>
                <th className="px-3 py-2 font-medium">Ends</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((c) => (
                <tr key={c.id} className="border-t border-border/70">
                  <td className="px-3 py-2 font-medium">{c.doctor}</td>
                  <td className="px-3 py-2">{c.package}</td>
                  <td className="px-3 py-2 text-muted-foreground">{c.status.toLowerCase()}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {c.viewsDelivered.toLocaleString("en-IN")} / {c.viewsPurchased.toLocaleString("en-IN")}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{c.clicks}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{rupees(c.pricePaise)}</td>
                  <td className="px-3 py-2 text-muted-foreground">{c.endsAt ? formatDate(c.endsAt) : "—"}</td>
                </tr>
              ))}
              {campaigns.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-muted-foreground">
                    No campaigns yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
