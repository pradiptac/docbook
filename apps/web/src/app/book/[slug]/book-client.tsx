"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Slot = { startsAt: string; endsAt: string; feePaise: number | null };

type Availability = {
  timezone: string;
  durationMin: number;
  feePaise: number | null;
  practiceLocationId: string | null;
  associationId: string | null;
  clinicBranchId: string | null;
  slots: Slot[];
};

type AppointmentDto = {
  id: string;
  status: string;
  startsAt: string;
  endsAt: string;
  expiresAt: string | null;
  feePaise: number | null;
};

function formatIst(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

function formatFee(paise: number | null) {
  if (paise == null) return "—";
  return `₹${(paise / 100).toFixed(0)}`;
}

function tomorrowIsoDate() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

async function fetchAvailability(
  slug: string,
  date: string,
  locationId: string | null,
): Promise<Availability> {
  const params = new URLSearchParams({ date });
  if (locationId) params.set("locationId", locationId);
  const res = await fetch(
    `/api/v1/doctors/${encodeURIComponent(slug)}/availability?${params}`,
  );
  const body = (await res.json().catch(() => null)) as
    | Availability
    | { message?: string }
    | null;
  if (!res.ok) {
    throw new Error(
      (body && "message" in body && body.message) ||
        "Could not load availability.",
    );
  }
  return body as Availability;
}

export function BookClient({
  slug,
  doctorName,
  locationId,
  isAuthed,
}: {
  slug: string;
  doctorName: string;
  locationId: string | null;
  isAuthed: boolean;
}) {
  const router = useRouter();
  const [date, setDate] = useState("");
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [hold, setHold] = useState<AppointmentDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadedOnce, setLoadedOnce] = useState(false);

  async function loadSlots(nextDate: string) {
    setError(null);
    setSelected(null);
    setHold(null);
    setLoading(true);
    try {
      const result = await fetchAvailability(slug, nextDate, locationId);
      setAvailability(result);
      setLoadedOnce(true);
    } catch (err) {
      setAvailability(null);
      setError(err instanceof Error ? err.message : "Could not load slots.");
    } finally {
      setLoading(false);
    }
  }

  const selectedSlot = useMemo(
    () => availability?.slots.find((s) => s.startsAt === selected) ?? null,
    [availability, selected],
  );

  async function createHold() {
    if (!selectedSlot || !availability?.practiceLocationId) return;
    if (!isAuthed) {
      router.push(`/login?next=/book/${encodeURIComponent(slug)}`);
      return;
    }
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/appointments/holds", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          doctorSlug: slug,
          startsAt: selectedSlot.startsAt,
          practiceLocationId: availability.practiceLocationId,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      const body = (await res.json().catch(() => null)) as
        | AppointmentDto
        | { message?: string }
        | null;
      if (!res.ok) {
        setError(
          (body && "message" in body && body.message) ||
            "Could not hold this slot.",
        );
        void loadSlots(date);
        return;
      }
      setHold(body as AppointmentDto);
    } finally {
      setPending(false);
    }
  }

  async function confirmHold() {
    if (!hold) return;
    setPending(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/appointments/holds/${encodeURIComponent(hold.id)}/confirm`,
        { method: "POST" },
      );
      const body = (await res.json().catch(() => null)) as
        | AppointmentDto
        | { message?: string }
        | null;
      if (!res.ok) {
        setError(
          (body && "message" in body && body.message) ||
            "Could not confirm booking.",
        );
        return;
      }
      router.push("/patient/appointments");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Book appointment
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">
          {doctorName}
        </h1>
        <p className="max-w-xl text-muted-foreground">
          Choose a day, hold a slot for five minutes, then confirm. Times shown
          in IST.
        </p>
      </div>

      <section className="uv-fade-up-delay flex flex-col gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex max-w-xs flex-col gap-1.5 text-sm font-medium">
            Date
            <input
              type="date"
              value={date}
              onFocus={() => {
                if (!date) setDate(tomorrowIsoDate());
              }}
              onChange={(e) => {
                const next = e.target.value;
                setDate(next);
                void loadSlots(next);
              }}
              className="uv-field"
            />
          </label>
          <button
            type="button"
            className="uv-btn-ghost h-10"
            disabled={loading}
            onClick={() => {
              const next = date || tomorrowIsoDate();
              if (!date) setDate(next);
              void loadSlots(next);
            }}
          >
            {loadedOnce ? "Refresh slots" : "Show slots"}
          </button>
        </div>

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        {loading ? (
          <p className="text-muted-foreground">Loading slots…</p>
        ) : null}

        {!loading && loadedOnce && availability && availability.slots.length === 0 ? (
          <p className="text-muted-foreground">
            No open slots on this day. Try another date.
          </p>
        ) : null}

        {!loading && availability && availability.slots.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {availability.slots.map((slot) => {
              const active = selected === slot.startsAt;
              return (
                <button
                  key={slot.startsAt}
                  type="button"
                  onClick={() => {
                    setSelected(slot.startsAt);
                    setHold(null);
                  }}
                  className={
                    active
                      ? "uv-btn-primary h-10 px-4 text-sm"
                      : "uv-btn-ghost h-10 px-4 text-sm"
                  }
                >
                  {formatIst(slot.startsAt)}
                </button>
              );
            })}
          </div>
        ) : null}
      </section>

      {selectedSlot ? (
        <section className="uv-fade-up-delay-2 uv-panel flex flex-col gap-4 p-6">
          <div className="flex flex-col gap-1">
            <h2 className="font-heading text-xl font-medium">Selected slot</h2>
            <p className="text-muted-foreground">
              {formatIst(selectedSlot.startsAt)} ·{" "}
              {formatFee(selectedSlot.feePaise)} ·{" "}
              {availability?.durationMin ?? "—"} min
            </p>
          </div>
          {!hold ? (
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={pending}
                onClick={() => void createHold()}
                className="uv-btn-primary h-10"
              >
                {isAuthed
                  ? pending
                    ? "Holding…"
                    : "Hold slot"
                  : "Sign in to book"}
              </button>
              {!isAuthed ? (
                <Link
                  href={`/login?next=/book/${encodeURIComponent(slug)}`}
                  className="uv-btn-ghost h-10"
                >
                  Sign in
                </Link>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">
                Held until{" "}
                {hold.expiresAt ? formatIst(hold.expiresAt) : "expiry"}. Confirm
                to lock the appointment.
              </p>
              <button
                type="button"
                disabled={pending}
                onClick={() => void confirmHold()}
                className="uv-btn-primary h-10 w-fit"
              >
                {pending ? "Confirming…" : "Confirm booking"}
              </button>
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
