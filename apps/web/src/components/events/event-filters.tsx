"use client";

import { useRouter } from "next/navigation";
import { MapPin, Stethoscope } from "lucide-react";

type Option = { key: string; label: string };

/** Plan K1: city and topic dropdowns for the public events list, built from the events that exist. */
export function EventFilters({
  cities,
  topics,
  city,
  kind,
  topic,
}: {
  cities: Array<{ city: string; citySlug: string; count: number }>;
  topics: Option[];
  city: string | null;
  kind: string | null;
  topic: string | null;
}) {
  const router = useRouter();
  const go = (next: { city?: string | null; topic?: string | null }) => {
    const c = next.city !== undefined ? next.city : city;
    const t = next.topic !== undefined ? next.topic : topic;
    const qs = new URLSearchParams();
    if (kind) qs.set("kind", kind);
    if (t) qs.set("topic", t);
    const q = qs.toString();
    router.push(`${c ? `/events/in/${c}` : "/events"}${q ? `?${q}` : ""}`);
  };
  const select =
    "h-10 w-full appearance-none rounded-xl border border-border bg-card pl-9 pr-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40";
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="relative">
        <span className="sr-only">City</span>
        <MapPin
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-hue-peach"
          aria-hidden
        />
        <select
          className={select}
          value={city ?? ""}
          onChange={(e) => go({ city: e.target.value || null })}
        >
          <option value="">All cities</option>
          {cities.map((c) => (
            <option key={c.citySlug} value={c.citySlug}>
              {c.city} ({c.count})
            </option>
          ))}
        </select>
      </label>
      <label className="relative">
        <span className="sr-only">Topic</span>
        <Stethoscope
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-hue-teal"
          aria-hidden
        />
        <select
          className={select}
          value={topic ?? ""}
          onChange={(e) => go({ topic: e.target.value || null })}
        >
          <option value="">All topics</option>
          {topics.map((t) => (
            <option key={t.key} value={t.key}>
              {t.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
