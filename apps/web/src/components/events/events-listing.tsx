import Link from "next/link";
import { CalendarHeart } from "lucide-react";
import { prisma } from "@docbook/database";
import { publicHealthEvents } from "@docbook/business-logic";
import { Breadcrumbs } from "@/components/discovery/breadcrumbs";
import { DiscoveryHero } from "@/components/discovery/discovery-hero";
import { HUE_TILE } from "@/lib/hues";
import { cn } from "@/lib/utils";
import { EventCard, KIND_HUE } from "./event-bits";
import { EventFilters } from "./event-filters";

/** Plan K1: the public list of upcoming health camps, talks and classes, optionally for one city. */
export async function EventsListing({
  citySlug,
  kind,
  topic,
}: {
  citySlug: string | null;
  kind: string | null;
  topic: string | null;
}) {
  const data = await publicHealthEvents(prisma, {
    city: citySlug,
    kind,
    topic,
  });
  const cityName = data.city;
  const base = citySlug ? `/events/in/${citySlug}` : "/events";
  const kindHref = (k: string | null) => {
    const qs = new URLSearchParams();
    if (k) qs.set("kind", k);
    if (topic) qs.set("topic", topic);
    const q = qs.toString();
    return `${base}${q ? `?${q}` : ""}`;
  };
  return (
    <>
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Health camps and classes", path: "/events" },
          ...(cityName ? [{ name: cityName, path: base }] : []),
        ]}
      />
      <DiscoveryHero
        art="calendar"
        eyebrow={
          <>
            <CalendarHeart className="size-3.5" aria-hidden />
            Health camps and classes
          </>
        }
        title={
          cityName
            ? `Health camps and classes in ${cityName}`
            : "Free health camps, talks and classes near you"
        }
        subtitle="Run by doctors and clinics on Docbook: screening camps, health talks and class series like antenatal and diabetes classes. Book a place for yourself or your family."
      />
      <div className="flex flex-col gap-3">
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Kind of event"
        >
          {[{ key: null, label: "All" }, ...data.kinds].map((k) => {
            const active =
              (k.key ?? null) ===
              (data.kinds.some((x) => x.key === kind) ? kind : null);
            return (
              <Link
                key={k.key ?? "all"}
                href={kindHref(k.key)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
                  active
                    ? k.key
                      ? HUE_TILE[KIND_HUE[k.key as keyof typeof KIND_HUE]]
                      : "bg-foreground text-background"
                    : "border border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {k.label}
              </Link>
            );
          })}
        </div>
        <EventFilters
          cities={data.cities}
          topics={data.topics}
          city={citySlug}
          kind={kind}
          topic={topic}
        />
      </div>
      {data.events.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.events.map((e) => (
            <li key={e.slug}>
              <EventCard e={e} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex items-start gap-3 rounded-3xl border border-dashed border-border bg-card p-6">
          <span
            className={cn(
              "grid size-11 shrink-0 place-items-center rounded-2xl",
              HUE_TILE.sky,
            )}
          >
            <CalendarHeart className="size-5" aria-hidden />
          </span>
          <div className="flex flex-col gap-1">
            <p className="font-semibold text-foreground">
              No events match right now
            </p>
            <p className="text-sm text-muted-foreground">
              New camps and classes are added by doctors and clinics often. Try
              another city or topic, or look again soon.
            </p>
          </div>
        </div>
      )}
      <div className="flex items-start gap-3 rounded-3xl border border-border bg-card p-5">
        <span
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-2xl",
            HUE_TILE.mint,
          )}
        >
          <CalendarHeart className="size-5" aria-hidden />
        </span>
        <div className="flex flex-col gap-1">
          <p className="font-semibold text-foreground">
            Are you a doctor or a clinic?
          </p>
          <p className="text-sm text-muted-foreground">
            Run a camp or a class and let patients book places online, with
            reminders sent for you.{" "}
            <Link
              href="/for-doctors"
              className="font-medium text-brand hover:underline"
            >
              For doctors
            </Link>{" "}
            ·{" "}
            <Link
              href="/for-clinics"
              className="font-medium text-brand hover:underline"
            >
              For clinics
            </Link>
          </p>
        </div>
      </div>
    </>
  );
}
