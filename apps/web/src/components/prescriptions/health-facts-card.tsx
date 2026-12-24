"use client";

import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { HealthFactsForm, type HealthFacts } from "./health-facts-form";

type Person = HealthFacts & {
  familyMemberId: string | null;
  name: string;
  relationship: string;
};

/** Patient's own card: allergies, sex, date of birth and pregnancy for each person on the account. */
export function HealthFactsCard() {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    void fetch("/api/v1/me/health-profile", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { people?: Person[] } | null) => setPeople(j?.people ?? []))
      .catch(() => setPeople([]));
  }, []);

  if (!people?.length) return null;
  const person = people[active] ?? people[0]!;

  async function save(next: HealthFacts) {
    const res = await fetch("/api/v1/me/health-profile", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ familyMemberId: person.familyMemberId, ...next }),
    }).catch(() => null);
    if (!res?.ok) {
      const j = (await res?.json().catch(() => null)) as {
        message?: string;
      } | null;
      return j?.message ?? "Could not save.";
    }
    const saved = (await res.json()) as HealthFacts;
    setPeople(
      (list) =>
        list?.map((p, i) => (i === active ? { ...p, ...saved } : p)) ?? null,
    );
    return null;
  }

  return (
    <section className="uv-panel flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-hue-mint-soft text-hue-mint">
          <ShieldCheck className="size-4.5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">Medicine safety facts</h2>
          <p className="text-xs text-muted-foreground">
            Your doctor&apos;s prescription is checked against these, so keep
            allergies and pregnancy up to date.
          </p>
        </div>
      </div>
      {people.length > 1 ? (
        <div
          className="flex flex-wrap gap-1.5"
          role="tablist"
          aria-label="Person"
        >
          {people.map((p, i) => (
            <button
              key={p.familyMemberId ?? "self"}
              type="button"
              role="tab"
              aria-selected={i === active}
              onClick={() => setActive(i)}
              className={`h-8 rounded-full border px-3 text-xs font-medium ${
                i === active
                  ? "border-brand bg-brand-soft text-brand"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {p.relationship === "SELF" ? "Me" : p.name}
            </button>
          ))}
        </div>
      ) : null}
      <HealthFactsForm
        key={person.familyMemberId ?? "self"}
        value={person}
        onSave={save}
      />
    </section>
  );
}
