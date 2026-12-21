"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { CalendarPlus, CheckCircle2, Clock, MapPin, UserRound } from "lucide-react";
import { PhoneField, phoneFieldError } from "@/components/forms/phone-field";
import { DateField } from "@/components/forms/date-field";
import { useDialogKeys } from "@/lib/hooks/use-dialog-keys";
import { formatDateKey, formatDateTime, formatIstTime, istDateKey } from "@/lib/format-ist";
import { cn } from "@/lib/utils";

/** One place a visit can be booked: a doctor's own chamber or their clinic sitting. */
export type BookingPlace = {
  key: string;
  label: string;
  doctorProfileId: string;
  doctorSlug: string;
  doctorName: string;
  practiceLocationId?: string;
  associationId?: string;
};

type Slot = { startsAt: string; endsAt: string; feePaise: number | null };

/**
 * "Book for a patient": the doctor, their assistant or the clinic desk picks
 * a place, a date and a free slot, then enters the patient. The fee is paid
 * at the visit and the patient gets the usual confirmation.
 */
export function BookForPatient({
  places,
  defaultDate,
  showDoctor = false,
}: {
  places: BookingPlace[];
  defaultDate?: string;
  /** Clinic desks book for several doctors, so the doctor is named in the place list. */
  showDoctor?: boolean;
}) {
  const router = useRouter();
  const today = istDateKey();
  const [open, setOpen] = useState(false);
  const [placeKey, setPlaceKey] = useState(places[0]?.key ?? "");
  const [date, setDate] = useState(defaultDate && defaultDate >= today ? defaultDate : today);
  const [loaded, setLoaded] = useState<{ key: string; slots: Slot[]; error: string | null } | null>(null);
  const [startsAt, setStartsAt] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const close = () => setOpen(false);
  const ref = useDialogKeys<HTMLDivElement>(open, close);
  const titleId = useId();

  const place = places.find((p) => p.key === placeKey) ?? places[0];
  const loadKey = `${place?.key}|${date}`;
  const slots = loaded?.key === loadKey ? loaded.slots : null;
  const slotError = loaded?.key === loadKey ? loaded.error : null;

  useEffect(() => {
    if (!open || !place) return;
    let live = true;
    const key = `${place.key}|${date}`;
    const qs = new URLSearchParams({ date });
    if (place.associationId) qs.set("associationId", place.associationId);
    if (place.practiceLocationId) qs.set("locationId", place.practiceLocationId);
    fetch(`/api/v1/doctors/${encodeURIComponent(place.doctorSlug)}/availability?${qs}`)
      .then(async (res) => {
        const body = (await res.json().catch(() => null)) as { slots?: Slot[]; message?: string } | null;
        if (!live) return;
        if (!res.ok) {
          setLoaded({ key, slots: [], error: body?.message ?? "Could not load free times." });
          return;
        }
        setLoaded({ key, slots: (body?.slots ?? []).filter((s) => new Date(s.startsAt).getTime() > Date.now()), error: null });
      })
      .catch(() => {
        if (live) setLoaded({ key, slots: [], error: "Could not load free times." });
      });
    return () => {
      live = false;
    };
  }, [open, place, date]);

  function reset() {
    setName("");
    setPhone("");
    setEmail("");
    setNote("");
    setStartsAt("");
    setError(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!place) return;
    if (!startsAt) return setError("Pick a time.");
    if (!name.trim()) return setError("Enter the patient's name.");
    if (!phone.trim() && !email.trim()) return setError("Enter a phone number or email for the patient.");
    const phoneErr = phoneFieldError(phone);
    if (phoneErr) return setError(phoneErr);

    const payload: Record<string, string> = {
      idempotencyKey: crypto.randomUUID(),
      doctorProfileId: place.doctorProfileId,
      startsAt,
      patientName: name.trim(),
    };
    if (place.associationId) payload.associationId = place.associationId;
    if (place.practiceLocationId) payload.practiceLocationId = place.practiceLocationId;
    if (phone.trim()) payload.patientPhone = phone.trim();
    if (email.trim()) payload.patientEmail = email.trim();
    if (note.trim()) payload.note = note.trim();

    setBusy(true);
    const res = await fetch("/api/v1/appointments/book-for-patient", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => null);
    setBusy(false);
    if (!res || !res.ok) {
      const body = (await res?.json().catch(() => null)) as { message?: string } | null;
      setError(body?.message ?? "Booking failed. Try another time.");
      return;
    }
    setDone(`${name.trim()} is booked for ${formatDateTime(startsAt)}.`);
    reset();
    setOpen(false);
    startTransition(() => router.refresh());
  }

  if (places.length === 0) return null;

  return (
    <>
      <button
        type="button"
        className="uv-btn-primary inline-flex h-10 items-center gap-2"
        onClick={() => {
          setDone(null);
          setOpen(true);
        }}
      >
        <CalendarPlus className="size-4" aria-hidden />
        Book for a patient
      </button>
      {done ? (
        <p
          className="db-pop-in flex w-full items-center gap-2 rounded-xl bg-hue-mint-soft px-3 py-2 text-sm text-hue-mint"
          role="status"
        >
          <CheckCircle2 className="size-4 shrink-0" aria-hidden /> {done}
        </p>
      ) : null}

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              className="fixed inset-0 z-[90] grid place-items-end bg-foreground/25 backdrop-blur-[2px] sm:place-items-center sm:p-4"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) close();
              }}
            >
              <div
                ref={ref}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="db-pop-in flex max-h-[92dvh] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-t-2xl border border-border bg-card p-5 text-card-foreground shadow-high sm:rounded-2xl"
              >
                <div className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-hue-teal-soft text-hue-teal">
                    <CalendarPlus className="size-5" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <h2 id={titleId} className="font-heading text-base font-semibold">
                      Book for a patient
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      For phone calls and the front desk. The fee is paid at the visit.
                    </p>
                  </div>
                </div>

                <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="flex flex-col gap-1 text-sm sm:col-span-2">
                      <span className="flex items-center gap-1.5">
                        <MapPin className="size-3.5 text-hue-sky" aria-hidden />
                        {showDoctor ? "Doctor and place" : "Place"}
                      </span>
                      <select
                        className="uv-input h-10"
                        value={place?.key}
                        onChange={(e) => {
                          setPlaceKey(e.target.value);
                          setStartsAt("");
                        }}
                      >
                        {places.map((p) => (
                          <option key={p.key} value={p.key}>
                            {showDoctor ? `${p.doctorName} · ${p.label}` : p.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="flex flex-col gap-1 text-sm sm:col-span-2">
                      <span className="flex items-center gap-1.5">
                        <Clock className="size-3.5 text-hue-lavender" aria-hidden />
                        Date
                      </span>
                      <DateField
                        value={date}
                        min={today}
                        onChange={(d) => {
                          setDate(d);
                          setStartsAt("");
                        }}
                        aria-label="Visit date"
                        required
                      />
                    </div>
                  </div>

                  <fieldset className="flex flex-col gap-2">
                    <legend className="mb-1 text-sm">Free times</legend>
                    {slots === null ? (
                      <p className="text-sm text-muted-foreground">Loading free times…</p>
                    ) : slots.length === 0 ? (
                      <p className="rounded-xl bg-hue-amber-soft px-3 py-2 text-sm text-hue-amber">
                        {slotError ?? `No free times on ${formatDateKey(date)}. Try another date.`}
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {slots.map((s) => (
                          <button
                            key={s.startsAt}
                            type="button"
                            aria-pressed={startsAt === s.startsAt}
                            onClick={() => setStartsAt(s.startsAt)}
                            className={cn(
                              "h-9 rounded-lg border px-3 text-sm tabular-nums transition-colors",
                              startsAt === s.startsAt
                                ? "border-transparent bg-brand text-brand-foreground"
                                : "border-border bg-background hover:bg-hue-teal-soft",
                            )}
                          >
                            {formatIstTime(s.startsAt)}
                          </button>
                        ))}
                      </div>
                    )}
                  </fieldset>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="flex flex-col gap-1 text-sm sm:col-span-2">
                      <span className="flex items-center gap-1.5">
                        <UserRound className="size-3.5 text-hue-peach" aria-hidden />
                        Patient name
                      </span>
                      <input
                        className="uv-input h-10"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        autoComplete="off"
                        required
                      />
                    </label>
                    <PhoneField
                      label="Phone"
                      value={phone}
                      onChange={setPhone}
                      className="uv-input h-10"
                      placeholder="9876543210"
                    />
                    <label className="flex flex-col gap-1 text-sm">
                      Email
                      <input
                        className="uv-input h-10"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="off"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-sm sm:col-span-2">
                      <span>
                        Note for the doctor <span className="text-xs text-muted-foreground">(optional)</span>
                      </span>
                      <input
                        className="uv-input h-10"
                        value={note}
                        maxLength={300}
                        onChange={(e) => setNote(e.target.value)}
                      />
                    </label>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    A phone or email is needed. If it matches an existing patient, the visit goes on their
                    record; otherwise a new patient record is made.
                  </p>

                  {error ? <p className="text-sm text-destructive">{error}</p> : null}

                  <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <button type="button" className="uv-btn-ghost h-10 px-4" onClick={close}>
                      Cancel
                    </button>
                    <button type="submit" className="uv-btn-primary h-10 px-4" disabled={busy || !startsAt}>
                      {busy ? "Booking…" : startsAt ? `Book ${formatIstTime(startsAt)}` : "Book visit"}
                    </button>
                  </div>
                </form>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
