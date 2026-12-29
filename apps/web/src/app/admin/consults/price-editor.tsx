"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Search, X } from "lucide-react";
import { inr } from "@/components/consult/format";

type Spec = {
  id: string;
  name: string;
  instantFeePaise: number | null;
  concerns: { id: string; name: string; instantFeePaise: number | null }[];
};

/** Specialities whose name matches keep all problems; otherwise only matching problems show. */
function findSpecs(specs: Spec[], query: string): Spec[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return specs;
  const has = (name: string) => words.every((w) => name.toLowerCase().includes(w));
  return specs.flatMap((s) => {
    if (has(s.name)) return [s];
    const concerns = s.concerns.filter((c) => has(c.name));
    return concerns.length ? [{ ...s, concerns }] : [];
  });
}

const PRICES = [0, 9_900, 14_900, 19_900, 24_900, 29_900, 34_900, 39_900, 49_900, 59_900, 69_900, 79_900, 99_900, 149_900];

/** Per-speciality and per-problem instant consult prices. Blank = inherit. */
export function PriceEditor({ initial, defaultFeePaise, search = "" }: { initial: Spec[]; defaultFeePaise: number; search?: string }) {
  const [specs, setSpecs] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState(search);
  const searching = query.trim() !== "";
  const shown = useMemo(() => findSpecs(specs, query), [specs, query]);

  async function save(kind: "speciality" | "concern", id: string, value: string) {
    setBusy(id);
    setError(null);
    const res = await fetch("/api/v1/admin/consults/prices", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind, id, feePaise: value === "" ? null : Number(value) }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    setBusy(null);
    if (!res?.ok) {
      setError(body?.message ?? "Could not save the price.");
      return;
    }
    setSpecs(body.specialities as Spec[]);
  }

  const select = (
    kind: "speciality" | "concern",
    id: string,
    name: string,
    value: number | null,
    inherit: number,
    inheritLabel: string,
  ) => (
    <select
      aria-label={`Price for ${name}`}
      value={value ?? ""}
      disabled={busy === id}
      onChange={(e) => void save(kind, id, e.target.value)}
      className="uv-input h-9 w-40 text-sm sm:w-60"
    >
      <option value="">
        {inheritLabel} ({inr(inherit)})
      </option>
      {value != null && !PRICES.includes(value) ? <option value={value}>{inr(value)}</option> : null}
      {PRICES.map((p) => (
        <option key={p} value={p}>
          {inr(p)}
        </option>
      ))}
    </select>
  );

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Prices</h2>
          <p className="text-sm text-muted-foreground">
            What patients pay, including the doctor&apos;s share. A problem uses its speciality&apos;s price unless you set its own.
          </p>
        </div>
        <div className="relative w-full shrink-0 sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-primary" aria-hidden />
          <input
            type="text"
            role="searchbox"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setQuery("")}
            placeholder="Search speciality or problem"
            aria-label="Search speciality or problem"
            className="uv-input h-10 w-full pl-9 pr-10 text-sm"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" aria-hidden />
            </button>
          ) : null}
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <p role="status" className={searching && shown.length ? "text-sm text-muted-foreground" : "sr-only"}>
        {searching ? `${shown.length} ${shown.length === 1 ? "speciality" : "specialities"} found` : ""}
      </p>
      {searching && !shown.length ? (
        <p className="uv-panel flex items-center gap-3 p-4 text-sm text-muted-foreground">
          <Search className="size-5 shrink-0 text-primary" aria-hidden />
          Nothing matches &ldquo;{query.trim()}&rdquo;. Try a shorter word, such as such as &ldquo;skin&rdquo; or
          &ldquo;fever&rdquo;ldquo;painsuch as &ldquo;skin&rdquo; or &ldquo;fever&rdquo;rdquo; or such as &ldquo;skin&rdquo; or
          &ldquo;fever&rdquo;ldquo;feversuch as &ldquo;skin&rdquo; or &ldquo;fever&rdquo;rdquo;.
        </p>
      ) : null}
      <ul hidden={!shown.length} className="uv-panel flex flex-col divide-y divide-border p-0">
        {shown.map((s) => {
          const specFee = s.instantFeePaise ?? defaultFeePaise;
          return (
            <li key={s.id}>
              <details key={searching ? "found" : "all"} open={searching || undefined} className="group">
                <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-2.5">
                  {s.concerns.length ? (
                    <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
                  ) : (
                    <span className="size-4" aria-hidden />
                  )}
                  <span className="flex-1 font-medium">
                    {s.name}
                    {s.concerns.length ? (
                      <span className="ml-2 text-xs font-normal text-muted-foreground">
                        {s.concerns.length} {s.concerns.length === 1 ? "problem" : "problems"}
                      </span>
                    ) : null}
                  </span>
                  <span onClick={(e) => e.preventDefault()}>
                    {select("speciality", s.id, s.name, s.instantFeePaise, defaultFeePaise, "Default")}
                  </span>
                </summary>
                {s.concerns.length ? (
                  <ul className="flex flex-col gap-1 bg-muted/40 px-4 py-2 pl-11">
                    {s.concerns.map((c) => (
                      <li key={c.id} className="flex items-center gap-3 text-sm">
                        <span className="flex-1">{c.name}</span>
                        {select("concern", c.id, c.name, c.instantFeePaise, specFee, "Same as speciality")}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </details>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
