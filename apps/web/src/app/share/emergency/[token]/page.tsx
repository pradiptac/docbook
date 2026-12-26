import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import {
  Droplets,
  HeartPulse,
  Info,
  Phone,
  PhoneCall,
  Pill,
  ShieldAlert,
  ShieldPlus,
  Wind,
} from "lucide-react";
import { prisma } from "@docbook/database";
import { openEmergencyCard } from "@docbook/business-logic";
import { formatDate } from "@/lib/format-ist";

export const metadata: Metadata = {
  title: "Emergency card",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false },
  },
  referrer: "no-referrer",
};

function Unavailable() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-20 text-center">
      <span className="grid size-11 place-items-center rounded-xl bg-hue-rose-soft text-hue-rose">
        <ShieldPlus className="size-5" aria-hidden />
      </span>
      <h1 className="font-heading text-xl font-semibold">
        This card isn&apos;t available
      </h1>
      <p className="text-sm text-muted-foreground">
        It may have been turned off or replaced. In an emergency, call 112.
      </p>
      <a href="tel:112" className="uv-btn-primary h-11 px-6">
        Call 112
      </a>
    </div>
  );
}

function Row({
  icon: Icon,
  tone,
  label,
  children,
}: {
  icon: typeof Pill;
  tone: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex items-start gap-3 py-3">
      <span
        className={`grid size-10 shrink-0 place-items-center rounded-xl ${tone}`}
      >
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <div className="text-base">{children}</div>
      </div>
    </li>
  );
}

async function Card({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const c = await openEmergencyCard(prisma, token).catch(() => null);
  if (!c) return <Unavailable />;
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 py-6">
      <header className="overflow-hidden rounded-2xl border-2 border-hue-rose">
        <div className="flex items-center gap-2 bg-hue-rose px-4 py-2 text-white">
          <ShieldPlus className="size-5" aria-hidden />
          <p className="text-sm font-semibold">Emergency card</p>
        </div>
        <div className="flex items-end justify-between gap-3 p-4">
          <div>
            <h1 className="font-heading text-2xl font-semibold leading-tight">
              {c.name}
            </h1>
            {c.age != null ? (
              <p className="text-sm text-muted-foreground">{c.age} years</p>
            ) : null}
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Blood group</p>
            <p className="text-3xl font-bold text-hue-rose">
              {c.bloodGroup ?? "–"}
            </p>
          </div>
        </div>
      </header>

      <a
        href="tel:112"
        className="flex items-center justify-center gap-2 rounded-xl bg-hue-rose px-4 py-3 font-semibold text-white"
      >
        <PhoneCall className="size-5" aria-hidden /> Call ambulance (112)
      </a>

      <ul className="uv-panel flex flex-col divide-y divide-border px-4">
        <Row
          icon={ShieldAlert}
          tone="bg-hue-amber-soft text-hue-amber"
          label="Allergies"
        >
          {c.allergies.length ? (
            <span className="font-semibold text-hue-rose">
              {c.allergies.join(", ")}
            </span>
          ) : (
            "None known"
          )}
        </Row>
        <Row
          icon={HeartPulse}
          tone="bg-hue-sky-soft text-hue-sky"
          label="Conditions"
        >
          {c.conditions.length ? c.conditions.join(", ") : "None listed"}
        </Row>
        <Row
          icon={Pill}
          tone="bg-hue-lavender-soft text-hue-lavender"
          label="Current medicines"
        >
          {c.medicines.length ? c.medicines.join(", ") : "None listed"}
        </Row>
        {c.breathing ? (
          <Row
            icon={Wind}
            tone="bg-hue-sky-soft text-hue-sky"
            label={`Breathing plan: ${c.breathing.condition}`}
          >
            <p>
              Reliever:{" "}
              <span className="font-semibold">{c.breathing.reliever}</span>
              {c.breathing.preventer
                ? ` · Preventer: ${c.breathing.preventer}`
                : ""}
            </p>
            <p className="mt-1 text-sm font-medium text-hue-rose">
              If very breathless:
            </p>
            <ol className="list-decimal pl-5 text-sm">
              {c.breathing.redSteps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </Row>
        ) : null}
        {c.bloodGroup ? null : (
          <Row
            icon={Droplets}
            tone="bg-hue-rose-soft text-hue-rose"
            label="Blood group"
          >
            Not known
          </Row>
        )}
        {c.notes ? (
          <Row
            icon={Info}
            tone="bg-hue-teal-soft text-hue-teal"
            label="Also good to know"
          >
            {c.notes}
          </Row>
        ) : null}
      </ul>

      {c.contacts.length ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">Family to call</h2>
          {c.contacts.map((p) => (
            <a
              key={p.phone}
              href={`tel:${p.phone}`}
              className="uv-panel flex items-center gap-3 p-3"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-mint-soft text-hue-mint">
                <Phone className="size-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{p.name}</p>
                <p className="text-sm text-muted-foreground">
                  {p.relation ? `${p.relation} · ` : ""}
                  {p.phone}
                </p>
              </div>
              <span className="text-sm font-semibold text-hue-mint">Call</span>
            </a>
          ))}
        </section>
      ) : null}

      <p className="text-center text-xs text-muted-foreground">
        Kept up to date by {c.name.split(" ")[0]} on Docbook · last changed{" "}
        {formatDate(c.updatedAt)}. The owner is told when this card is opened.
      </p>
    </div>
  );
}

export default function EmergencyCardPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto h-64 max-w-lg animate-pulse rounded-2xl bg-muted" />
      }
    >
      <Card params={params} />
    </Suspense>
  );
}
