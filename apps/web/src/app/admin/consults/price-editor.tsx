"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { inr } from "@/components/consult/format";

type Spec = {
  id: string;
  name: string;
  instantFeePaise: number | null;
  concerns: { id: string; name: string; instantFeePaise: number | null }[];
};

const PRICES = [0, 9_900, 14_900, 19_900, 24_900, 29_900, 34_900, 39_900, 49_900, 59_900, 69_900, 79_900, 99_900, 149_900];

/** Per-speciality and per-problem instant consult prices. Blank = inherit. */
export function PriceEditor({ initial, defaultFeePaise }: { initial: Spec[]; defaultFeePaise: number }) {
  const [specs, setSpecs] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  const select = (kind: "speciality" | "concern", id: string, value: number | null, inherit: number, inheritLabel: string) => (
    <select
      aria-label="Price"
      value={value ?? ""}
      disabled={busy === id}
      onChange={(e) => void save(kind, id, e.target.value)}
      className="uv-input h-9 w-44 text-sm"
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
      <div>
        <h2 className="text-lg font-semibold">Prices</h2>
        <p className="text-sm text-muted-foreground">
          What patients pay, including the doctor&apos;s share. A problem uses its speciality&apos;s price unless you set its own.
        </p>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <ul className="uv-panel flex flex-col divide-y divide-border p-0">
        {specs.map((s) => {
          const specFee = s.instantFeePaise ?? defaultFeePaise;
          return (
            <li key={s.id}>
              <details className="group">
                <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-2.5">
                  {s.concerns.length ? (
                    <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
                  ) : (
                    <span className="size-4" aria-hidden />
                  )}
                  <span className="flex-1 font-medium">
                    {s.name}
                    {s.concerns.length ? <span className="ml-2 text-xs font-normal text-muted-foreground">{s.concerns.length} {s.concerns.length === 1 ? "problem" : "problems"}</span> : null}
                  </span>
                  <span onClick={(e) => e.preventDefault()}>{select("speciality", s.id, s.instantFeePaise, defaultFeePaise, "Default")}</span>
                </summary>
                {s.concerns.length ? (
                  <ul className="flex flex-col gap-1 bg-muted/40 px-4 py-2 pl-11">
                    {s.concerns.map((c) => (
                      <li key={c.id} className="flex items-center gap-3 text-sm">
                        <span className="flex-1">{c.name}</span>
                        {select("concern", c.id, c.instantFeePaise, specFee, "Same as speciality")}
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
