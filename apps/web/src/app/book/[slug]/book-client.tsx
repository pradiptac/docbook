"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { usePaymentsAvailable } from "@/components/payments/use-payments-available";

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
  paymentStatus?: string;
  startsAt: string;
  endsAt: string;
  expiresAt: string | null;
  feePaise: number | null;
};

type BookingContext = {
  locations: Array<{
    id: string;
    name: string;
    city: string;
    state: string;
    isPrimary: boolean;
    kind: "practice";
  }>;
  associations: Array<{
    id: string;
    kind: "clinic";
    clinicName: string;
    clinicSlug: string;
    branch: { id: string; name: string; city: string; state: string };
    hasSchedule: boolean;
  }>;
};

type FamilyMember = {
  id: string;
  fullName: string;
  relationship: string;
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
  associationId: string | null,
): Promise<Availability> {
  const params = new URLSearchParams({ date });
  if (locationId) params.set("locationId", locationId);
  if (associationId) params.set("associationId", associationId);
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
  offersTelemedicine = false,
  contexts,
  isAuthed,
  initialAssociationId,
  initialLocationId = null,
  initialDate = null,
  initialStartsAt = null,
  initialModality = "IN_PERSON",
  fromWaitlist = false,
  waitlistId = null,
}: {
  slug: string;
  doctorName: string;
  offersTelemedicine?: boolean;
  contexts: BookingContext;
  isAuthed: boolean;
  initialAssociationId?: string | null;
  initialLocationId?: string | null;
  initialDate?: string | null;
  initialStartsAt?: string | null;
  initialModality?: "IN_PERSON" | "TELEMEDICINE";
  fromWaitlist?: boolean;
  waitlistId?: string | null;
}) {
  const router = useRouter();
  const payments = usePaymentsAvailable();
  const defaultContextKey = initialAssociationId
    ? `assoc:${initialAssociationId}`
    : initialLocationId
      ? `loc:${initialLocationId}`
      : contexts.locations[0]
        ? `loc:${contexts.locations[0].id}`
        : contexts.associations[0]
          ? `assoc:${contexts.associations[0].id}`
          : "";

  const [contextKey, setContextKey] = useState(defaultContextKey);
  const [date, setDate] = useState(initialDate ?? "");
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [selected, setSelected] = useState<string | null>(initialStartsAt);
  const [hold, setHold] = useState<AppointmentDto | null>(null);
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [familyMemberId, setFamilyMemberId] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [familyLoaded, setFamilyLoaded] = useState(false);
  const [modality, setModality] = useState<"IN_PERSON" | "TELEMEDICINE">(
    offersTelemedicine && initialModality === "TELEMEDICINE"
      ? "TELEMEDICINE"
      : "IN_PERSON",
  );
  const [slotGone, setSlotGone] = useState(false);
  const prefillsApplied = useRef(false);

  const loginNext = useMemo(() => {
    const params = new URLSearchParams();
    if (initialAssociationId) params.set("associationId", initialAssociationId);
    if (initialLocationId) params.set("locationId", initialLocationId);
    if (initialDate) params.set("date", initialDate);
    if (initialStartsAt) params.set("startsAt", initialStartsAt);
    if (initialModality === "TELEMEDICINE") params.set("modality", "TELEMEDICINE");
    if (fromWaitlist) params.set("from", "waitlist");
    if (waitlistId) params.set("waitlistId", waitlistId);
    const q = params.toString();
    return `/book/${encodeURIComponent(slug)}${q ? `?${q}` : ""}`;
  }, [
    slug,
    initialAssociationId,
    initialLocationId,
    initialDate,
    initialStartsAt,
    initialModality,
    fromWaitlist,
    waitlistId,
  ]);

  const selectedContext = useMemo(() => {
    if (contextKey.startsWith("loc:")) {
      const id = contextKey.slice(4);
      const loc = contexts.locations.find((l) => l.id === id);
      return loc
        ? { practiceLocationId: loc.id, associationId: null as string | null }
        : null;
    }
    if (contextKey.startsWith("assoc:")) {
      const id = contextKey.slice(6);
      const assoc = contexts.associations.find((a) => a.id === id);
      return assoc
        ? { practiceLocationId: null as string | null, associationId: assoc.id }
        : null;
    }
    return null;
  }, [contextKey, contexts]);

  async function ensureFamily() {
    if (!isAuthed || familyLoaded) return;
    const res = await fetch("/api/v1/patients/me/family");
    if (!res.ok) return;
    const rows = (await res.json()) as FamilyMember[];
    setFamilyMembers(rows);
    setFamilyMemberId(rows.find((m) => m.relationship === "SELF")?.id ?? rows[0]?.id ?? "");
    setFamilyLoaded(true);
  }

  async function loadSlots(
    nextDate: string,
    preferStartsAt?: string | null,
  ) {
    if (!selectedContext) {
      setError("Select a practice location or clinic branch.");
      return;
    }
    setError(null);
    setHold(null);
    setLoading(true);
    try {
      const result = await fetchAvailability(
        slug,
        nextDate,
        selectedContext.practiceLocationId,
        selectedContext.associationId,
      );
      setAvailability(result);
      setLoadedOnce(true);
      if (preferStartsAt) {
        const stillOpen = result.slots.some((s) => s.startsAt === preferStartsAt);
        if (stillOpen) {
          setSelected(preferStartsAt);
          setSlotGone(false);
        } else {
          setSelected(null);
          setSlotGone(true);
        }
      } else {
        setSelected(null);
      }
      await ensureFamily();
    } catch (err) {
      setAvailability(null);
      setError(err instanceof Error ? err.message : "Could not load slots.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (prefillsApplied.current) return;
    if (!initialDate || !selectedContext) return;
    prefillsApplied.current = true;
    void loadSlots(initialDate, initialStartsAt);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot waitlist/deep-link prefill
  }, [initialDate, initialStartsAt, selectedContext]);

  const selectedSlot = useMemo(
    () => availability?.slots.find((s) => s.startsAt === selected) ?? null,
    [availability, selected],
  );

  async function createHold(opts?: { andConfirm?: boolean }) {
    if (!selectedSlot || !selectedContext) return;
    if (!isAuthed) {
      router.push(`/login?next=${encodeURIComponent(loginNext)}`);
      return;
    }
    setPending(true);
    setError(null);
    try {
      await ensureFamily();
      const idempotencyKey =
        waitlistId && selectedSlot.startsAt
          ? `wl_${waitlistId}_${selectedSlot.startsAt}`
          : crypto.randomUUID();
      const res = await fetch("/api/v1/appointments/holds", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          doctorSlug: slug,
          startsAt: selectedSlot.startsAt,
          practiceLocationId: selectedContext.practiceLocationId ?? undefined,
          associationId: selectedContext.associationId ?? undefined,
          familyMemberId: familyMemberId || undefined,
          modality,
          idempotencyKey,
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
        void loadSlots(date, selectedSlot.startsAt);
        return;
      }
      const held = body as AppointmentDto;
      setHold(held);
      if (opts?.andConfirm) {
        await confirmHold(held);
      }
    } finally {
      setPending(false);
    }
  }

  async function confirmHold(target?: AppointmentDto) {
    const held = target ?? hold;
    if (!held) return;
    setPending(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/appointments/holds/${encodeURIComponent(held.id)}/confirm`,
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
      const confirmed = body as AppointmentDto;
      const fee = confirmed.feePaise;
      const needsPay =
        Boolean(fee && fee > 0) &&
        confirmed.paymentStatus &&
        confirmed.paymentStatus !== "NOT_REQUIRED" &&
        confirmed.paymentStatus !== "PAID";

      if (needsPay) {
        if (payments && !payments.available) {
          setError(
            payments.message ??
              "Booking confirmed, but online payment is unavailable. Pay at the clinic.",
          );
          router.push(
            `/book/confirmed?id=${encodeURIComponent(confirmed.id)}`,
          );
          return;
        }
        const checkoutRes = await fetch(
          "/api/v1/payments/appointments/checkout",
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              appointmentId: confirmed.id,
              idempotencyKey: crypto.randomUUID(),
            }),
          },
        );
        const checkout = (await checkoutRes.json().catch(() => null)) as {
          message?: string;
          payment?: { id: string };
          order?: { provider: string };
        } | null;
        if (!checkoutRes.ok) {
          setError(checkout?.message ?? "Checkout failed.");
          return;
        }
        if (
          checkout?.order?.provider === "sandbox" &&
          checkout.payment?.id
        ) {
          const cap = await fetch(
            `/api/v1/payments/${encodeURIComponent(checkout.payment.id)}/simulate-capture`,
            { method: "POST" },
          );
          if (!cap.ok) {
            const err = (await cap.json().catch(() => null)) as {
              message?: string;
            } | null;
            setError(err?.message ?? "Sandbox capture failed.");
            return;
          }
          router.push(
            `/book/confirmed?id=${encodeURIComponent(confirmed.id)}&paid=1`,
          );
          router.refresh();
          return;
        }
        if (checkout?.payment?.id) {
          router.push(`/pay/${encodeURIComponent(checkout.payment.id)}`);
          return;
        }
      }

      router.push(`/book/confirmed?id=${encodeURIComponent(confirmed.id)}`);
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="uv-page-stagger flex flex-col gap-8">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          Book appointment
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">
          {doctorName}
        </h1>
        <p className="max-w-xl text-muted-foreground">
          Choose a location, day, and patient. Hold a slot for five minutes,
          then confirm. Times in IST.
        </p>
        {fromWaitlist ? (
          <p className="max-w-xl text-sm text-primary">
            Waitlist offer — this slot opened after a cancellation. Book soon.
          </p>
        ) : null}
        {slotGone ? (
          <p className="max-w-xl text-sm text-destructive" role="alert">
            That exact time is no longer open. Pick another slot below.
          </p>
        ) : null}
      </div>

      <section className="uv-fade-up-delay flex flex-col gap-4">
        {offersTelemedicine ? (
          <label className="flex max-w-xl flex-col gap-1.5 text-sm font-medium">
            Visit type
            <select
              className="uv-field"
              value={modality}
              onChange={(e) =>
                setModality(e.target.value as "IN_PERSON" | "TELEMEDICINE")
              }
            >
              <option value="IN_PERSON">In person</option>
              <option value="TELEMEDICINE">Video consult</option>
            </select>
          </label>
        ) : null}
        <label className="flex max-w-xl flex-col gap-1.5 text-sm font-medium">
          Location / branch
          <select
            className="uv-field"
            value={contextKey}
            onChange={(e) => {
              setContextKey(e.target.value);
              setAvailability(null);
              setLoadedOnce(false);
              setSelected(null);
              setHold(null);
            }}
          >
            {contexts.locations.map((l) => (
              <option key={l.id} value={`loc:${l.id}`}>
                Chamber — {l.name}, {l.city}
              </option>
            ))}
            {contexts.associations.map((a) => (
              <option key={a.id} value={`assoc:${a.id}`}>
                {a.clinicName} — {a.branch.name}, {a.branch.city}
              </option>
            ))}
          </select>
        </label>

        {isAuthed && familyMembers.length > 0 ? (
          <label className="flex max-w-xl flex-col gap-1.5 text-sm font-medium">
            Patient
            <select
              className="uv-field"
              value={familyMemberId}
              onChange={(e) => setFamilyMemberId(e.target.value)}
            >
              {familyMembers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName} ({m.relationship.toLowerCase()})
                </option>
              ))}
            </select>
          </label>
        ) : null}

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
              {fromWaitlist && isAuthed ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => void createHold({ andConfirm: true })}
                  className="uv-btn-primary h-10"
                >
                  {pending ? "Booking…" : "Book this slot"}
                </button>
              ) : null}
              <button
                type="button"
                disabled={pending}
                onClick={() => void createHold()}
                className={
                  fromWaitlist && isAuthed
                    ? "uv-btn-ghost h-10"
                    : "uv-btn-primary h-10"
                }
              >
                {isAuthed
                  ? pending
                    ? "Holding…"
                    : "Hold slot"
                  : "Sign in to book"}
              </button>
              {!isAuthed ? (
                <Link
                  href={`/login?next=${encodeURIComponent(loginNext)}`}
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
