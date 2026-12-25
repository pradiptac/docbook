import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import {
  CalendarDays,
  Clock,
  Globe2,
  Info,
  MapPin,
  Navigation,
  Ticket,
  UserRound,
  Users,
} from "lucide-react";
import { prisma } from "@docbook/database";
import { publicHealthEvent } from "@docbook/business-logic";
import { Breadcrumbs } from "@/components/discovery/breadcrumbs";
import { PublicPage } from "@/components/discovery/public-page";
import {
  Chip,
  KIND_HUE,
  KindTile,
  TOPIC_HUE,
  feeLabel,
  seatsLabel,
} from "@/components/events/event-bits";
import { EventSignup } from "@/components/events/event-signup";
import { JsonLdScript } from "@/components/seo/json-ld";
import { absoluteUrl } from "@/lib/structured-data";
import { getCurrentUserContext } from "@/lib/session";
import { HUE_TILE } from "@/lib/hues";
import { cn } from "@/lib/utils";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const data = await publicHealthEvent(prisma, slug).catch(() => null);
  if (!data) return { title: "Event not found", robots: { index: false } };
  const e = data.event;
  const description =
    `${e.summary} ${e.whenLabel}, ${e.venue}, ${e.city}. ${feeLabel(e.feeInr)}.`.slice(
      0,
      160,
    );
  return {
    title: `${e.title} in ${e.city}`,
    description,
    alternates: { canonical: e.path },
    robots: e.status === "cancelled" || e.ended ? { index: false } : undefined,
    openGraph: { title: e.title, description, type: "website", url: e.path },
  };
}

function Row({
  icon: Icon,
  hue,
  children,
}: {
  icon: typeof MapPin;
  hue: keyof typeof HUE_TILE;
  children: React.ReactNode;
}) {
  return (
    <li className="flex items-start gap-3">
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-xl",
          HUE_TILE[hue],
        )}
      >
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0 pt-1.5 text-sm text-foreground">{children}</div>
    </li>
  );
}

async function Content({ params }: { params: Params }) {
  await connection();
  const { slug } = await params;
  const ctx = await getCurrentUserContext().catch(() => null);
  const data = await publicHealthEvent(
    prisma,
    slug,
    ctx?.me.user.id ?? null,
  ).catch(() => null);
  if (!data) notFound();
  const e = data.event;
  const cancelled = e.status === "cancelled";
  const full = e.seatsLeft <= 0;
  return (
    <>
      <JsonLdScript
        data={{
          "@context": "https://schema.org",
          "@type": "Event",
          name: e.title,
          description: e.summary,
          startDate: e.startsAt,
          endDate: e.endsAt,
          eventStatus: cancelled
            ? "https://schema.org/EventCancelled"
            : "https://schema.org/EventScheduled",
          eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
          location: {
            "@type": "Place",
            name: e.venue,
            address: {
              "@type": "PostalAddress",
              addressLocality: e.city,
              addressCountry: "IN",
            },
          },
          organizer: {
            "@type": e.hostKind === "clinic" ? "MedicalClinic" : "Physician",
            name: e.hostName,
            url: absoluteUrl(e.hostPath),
          },
          offers: {
            "@type": "Offer",
            price: e.feeInr,
            priceCurrency: "INR",
            availability: full
              ? "https://schema.org/SoldOut"
              : "https://schema.org/InStock",
            url: absoluteUrl(e.path),
          },
          url: absoluteUrl(e.path),
        }}
      />
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "Health camps and classes", path: "/events" },
          { name: e.city, path: `/events/in/${e.citySlug}` },
          {
            name: e.title.length > 48 ? `${e.title.slice(0, 46)}…` : e.title,
            path: e.path,
          },
        ]}
      />
      {cancelled ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-3xl bg-hue-amber-soft p-4"
        >
          <Info className="mt-0.5 size-5 shrink-0 text-hue-amber" aria-hidden />
          <div className="text-sm text-foreground">
            <p className="font-semibold">This event is cancelled</p>
            {e.cancelNote ? <p className="mt-0.5">{e.cancelNote}</p> : null}
            <Link
              href="/events"
              className="mt-1 inline-block font-medium text-brand hover:underline"
            >
              See other events
            </Link>
          </div>
        </div>
      ) : e.ended ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-3xl bg-muted p-4 text-sm"
        >
          <Info
            className="mt-0.5 size-5 shrink-0 text-muted-foreground"
            aria-hidden
          />
          <p>
            This event has ended.{" "}
            <Link
              href="/events"
              className="font-medium text-brand hover:underline"
            >
              See upcoming events
            </Link>
          </p>
        </div>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="flex min-w-0 flex-col gap-5">
          <header className="flex items-start gap-4">
            <KindTile kind={e.kind} className="size-14 rounded-3xl" />
            <div className="flex min-w-0 flex-col gap-2">
              <div className="flex flex-wrap gap-1.5">
                <Chip hue={KIND_HUE[e.kind]}>{e.kindLabel}</Chip>
                <Chip hue={TOPIC_HUE[e.topic]}>{e.topicLabel}</Chip>
                <Chip hue={e.feeInr ? "peach" : "teal"}>
                  {feeLabel(e.feeInr)}
                </Chip>
              </div>
              <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                {e.title}
              </h1>
              <p className="text-base text-muted-foreground">{e.summary}</p>
            </div>
          </header>

          <ul className="grid gap-3 rounded-3xl border border-border bg-card p-5 sm:grid-cols-2">
            <Row icon={CalendarDays} hue="sky">
              {e.whenLabel}
            </Row>
            <Row icon={MapPin} hue="peach">
              {e.venue}, {e.city}
            </Row>
            <Row icon={UserRound} hue="lavender">
              By{" "}
              <Link
                href={e.hostPath}
                className="font-medium text-brand hover:underline"
              >
                {e.hostName}
              </Link>
            </Row>
            <Row icon={Ticket} hue={full ? "amber" : "mint"}>
              {cancelled
                ? "Cancelled"
                : seatsLabel(e.seatsLeft, e.seats, e.waitlist)}
            </Row>
            {e.audience ? (
              <Row icon={Users} hue="rose">
                For: {e.audience}
              </Row>
            ) : null}
            {e.language ? (
              <Row icon={Globe2} hue="teal">
                Language: {e.language}
              </Row>
            ) : null}
          </ul>

          <section
            aria-labelledby="about"
            className="flex flex-col gap-2 rounded-3xl border border-border bg-card p-5"
          >
            <h2 id="about" className="font-semibold text-foreground">
              What happens at this{" "}
              {e.kind === "class"
                ? "class"
                : e.kind === "talk"
                  ? "talk"
                  : "camp"}
            </h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/90">
              {e.details}
            </p>
          </section>

          {e.sessions.length > 1 ? (
            <section
              aria-labelledby="sessions"
              className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-5"
            >
              <h2 id="sessions" className="font-semibold text-foreground">
                {e.sessions.length} sessions
              </h2>
              <ol className="flex flex-col gap-2">
                {e.sessions.map((s, i) => (
                  <li key={s.id} className="flex items-start gap-3">
                    <span
                      className={cn(
                        "grid size-8 shrink-0 place-items-center rounded-xl text-sm font-semibold",
                        HUE_TILE.lavender,
                      )}
                    >
                      {i + 1}
                    </span>
                    <div className="flex flex-col text-sm">
                      <span className="flex items-center gap-1.5 text-foreground">
                        <Clock className="size-3.5 text-hue-sky" aria-hidden />
                        {s.label}
                      </span>
                      {s.topic ? (
                        <span className="text-muted-foreground">{s.topic}</span>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </div>

        <aside className="flex flex-col gap-4">
          {!cancelled && !e.ended ? (
            <EventSignup
              slug={e.slug}
              title={e.title}
              open={e.open}
              full={full}
              signedIn={Boolean(ctx)}
              canBook={Boolean(ctx?.roles.includes("PATIENT"))}
              initialPeople={data.people}
            />
          ) : null}
          <section
            aria-labelledby="where"
            className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-5"
          >
            <div className="flex items-start gap-3">
              <span
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-2xl",
                  HUE_TILE.peach,
                )}
              >
                <MapPin className="size-5" aria-hidden />
              </span>
              <div className="flex flex-col gap-0.5">
                <h2 id="where" className="font-semibold text-foreground">
                  Where
                </h2>
                <p className="text-sm text-muted-foreground">
                  {e.venue}, {e.city}
                </p>
              </div>
            </div>
            {e.mapUrl ? (
              <a
                href={e.mapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-9 w-fit items-center gap-2 rounded-xl border border-border px-3 text-sm font-medium text-foreground hover:bg-muted"
              >
                <Navigation className="size-4 text-hue-teal" aria-hidden />
                Get directions
              </a>
            ) : null}
            {!cancelled && !e.ended ? (
              <a
                href={`/api/v1/events/${encodeURIComponent(e.slug)}/calendar`}
                className="inline-flex h-9 w-fit items-center gap-2 rounded-xl border border-border px-3 text-sm font-medium text-foreground hover:bg-muted"
              >
                <CalendarDays className="size-4 text-hue-sky" aria-hidden />
                Add to calendar
              </a>
            ) : null}
          </section>
          <p className="px-1 text-xs text-muted-foreground">
            Camps and talks are for health awareness and screening. They do not
            replace a consultation with your own doctor.
          </p>
        </aside>
      </div>
    </>
  );
}

export default function EventPage({ params }: { params: Params }) {
  return (
    <PublicPage>
      <Suspense
        fallback={
          <div className="db-shimmer min-h-[60vh] rounded-3xl" aria-hidden />
        }
      >
        <Content params={params} />
      </Suspense>
    </PublicPage>
  );
}
