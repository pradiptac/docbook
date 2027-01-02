"use client";

import { trackEvent } from "@/lib/track";
import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Banknote, CalendarX, CreditCard, House, Info, MapPin, Moon, Sun, Sunrise, Sunset, Video } from "lucide-react";
import { usePaymentsAvailable } from "@/components/payments/use-payments-available";
import {
  formatPublicFee,
  formatIstDateTime,
  formatIstDay,
  formatIstTime,
  initialsOf,
  istHour,
  nextIstDateKeys,
} from "@/lib/format-ist";
import { RatingInline } from "@/components/profile/profile-parts";
import { OffersBox, type OfferChoice } from "@/components/offers/offers-box";
import { PriceBreakdown, type PriceInfo } from "@/components/booking/price-breakdown";

const NO_OFFER: OfferChoice = { couponCode: null, useCredit: false, payablePaise: null };

type Slot = { startsAt: string; endsAt: string; feePaise: number | null };

type Modality = "IN_PERSON" | "TELEMEDICINE" | "HOME_VISIT";

const VISIT_TYPES = [
  ["IN_PERSON", "In person", MapPin, "text-hue-teal"],
  ["TELEMEDICINE", "Video consult", Video, "text-hue-sky"],
  ["HOME_VISIT", "Home visit", House, "text-hue-peach"],
] as const;

type Availability = {
  timezone: string;
  durationMin: number;
  feePaise: number | null;
  practiceLocationId: string | null;
  associationId: string | null;
  clinicBranchId: string | null;
  /** Doctor's / clinic's rule for paying the fee. */
  paymentMode?: "ONLINE" | "ONLINE_OR_IN_HAND" | "IN_HAND";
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

/** Someone this account helps as a caregiver (they agreed). */
type CaringFor = { id: string; name: string; relationLabel: string; status: string };

type DoctorSummary = {
  specialities: string | null;
  yearsExperience: number | null;
  feePaise: number | null;
  photoUrl: string | null;
  averageRating: number | null;
  reviewCount: number;
};

const STRIP_DAYS = 14;
const PROBE_BATCH = 4;
const LATE_NIGHT_END_HOUR = 5;

const SLOT_GROUPS = [
  { id: "morning", label: "Morning", icon: Sunrise, from: 5, to: 12 },
  { id: "afternoon", label: "Afternoon", icon: Sun, from: 12, to: 17 },
  { id: "evening", label: "Evening", icon: Sunset, from: 17, to: 24 },
] as const;

function isLateNight(slot: Slot) {
  return istHour(slot.startsAt) < LATE_NIGHT_END_HOUR;
}

function dayAnchor(dateKey: string) {
  return new Date(`${dateKey}T12:00:00+05:30`);
}

const weekdayFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short" });
const dayNumFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric" });
const monthFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", month: "long", year: "numeric" });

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
    | { code?: string; message?: string }
    | null;
  if (!res.ok) {
    if (body && "code" in body && body.code === "NO_AVAILABILITY") {
      throw new Error("This doctor hasn't opened online booking hours yet. Please check back soon or try another doctor.");
    }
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
  doctorSummary,
  offersTelemedicine = false,
  homeVisit = null,
  contexts,
  isAuthed,
  initialAssociationId,
  initialLocationId = null,
  initialDate = null,
  initialStartsAt = null,
  initialModality = "IN_PERSON",
  fromWaitlist = false,
  waitlistId = null,
  channel = null,
  priceInfo = null,
  initialForLinkId = null,
}: {
  slug: string;
  doctorName: string;
  doctorSummary?: DoctorSummary;
  offersTelemedicine?: boolean;
  /** Set when the doctor makes home visits: the fee and PIN codes served. */
  homeVisit?: { feePaise: number | null; pincodes: string[] } | null;
  contexts: BookingContext;
  isAuthed: boolean;
  initialAssociationId?: string | null;
  initialLocationId?: string | null;
  initialDate?: string | null;
  initialStartsAt?: string | null;
  initialModality?: Modality;
  fromWaitlist?: boolean;
  waitlistId?: string | null;
  /** Came from a doctor's or clinic's booking widget on their own site. */
  channel?: { channel: "embed"; ref: string | null } | null;
  /** Fee rules, refunds and insurance hint for the price card. */
  priceInfo?: PriceInfo | null;
  /** Caregiver link to book for (from "Book for them"). */
  initialForLinkId?: string | null;
}) {
  const router = useRouter();
  const payments = usePaymentsAvailable();
  // A link can name a place the doctor no longer books at; fall back to the
  // first open one instead of waiting forever for slots that never load.
  const defaultContextKey =
    initialAssociationId && contexts.associations.some((a) => a.id === initialAssociationId)
    ? `assoc:${initialAssociationId}`
    : initialLocationId && contexts.locations.some((l) => l.id === initialLocationId)
      ? `loc:${initialLocationId}`
      : contexts.locations[0]
        ? `loc:${contexts.locations[0].id}`
        : contexts.associations[0]
          ? `assoc:${contexts.associations[0].id}`
          : "";

  const [days] = useState(() => nextIstDateKeys(STRIP_DAYS));
  const [contextKey, setContextKey] = useState(defaultContextKey);
  const [date, setDate] = useState(initialDate ?? "");
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [selected, setSelected] = useState<string | null>(initialStartsAt);
  const [hold, setHold] = useState<AppointmentDto | null>(null);
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [familyMemberId, setFamilyMemberId] = useState<string>("");
  const [caring, setCaring] = useState<CaringFor[]>([]);
  // "care:<linkId>" in the patient picker books for someone this account helps.
  const careLinkId = familyMemberId.startsWith("care:") ? familyMemberId.slice(5) : null;
  const careFor = careLinkId ? (caring.find((c) => c.id === careLinkId) ?? null) : null;
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [payChoice, setPayChoice] = useState<"online" | "in_hand">("online");
  const [loading, setLoading] = useState(defaultContextKey !== "");
  const [probing, setProbing] = useState(false);
  const [emptyDays, setEmptyDays] = useState<Set<string>>(() => new Set());
  const [noneInWindow, setNoneInWindow] = useState(false);
  const [showLateNight, setShowLateNight] = useState(false);
  const [familyLoaded, setFamilyLoaded] = useState(false);
  const [modality, setModality] = useState<Modality>(
    offersTelemedicine && initialModality === "TELEMEDICINE"
      ? "TELEMEDICINE"
      : homeVisit && initialModality === "HOME_VISIT"
        ? "HOME_VISIT"
        : "IN_PERSON",
  );
  const [visitAddress, setVisitAddress] = useState("");
  const [visitPincode, setVisitPincode] = useState("");
  const isHomeVisit = modality === "HOME_VISIT";
  const pinComplete = /^[1-9]\d{5}$/.test(visitPincode);
  const pinServed = Boolean(homeVisit && pinComplete && homeVisit.pincodes.includes(visitPincode));
  const homeVisitReady = !isHomeVisit || (pinServed && visitAddress.trim().length >= 10);
  const [slotGone, setSlotGone] = useState(false);
  const [offer, setOffer] = useState<OfferChoice>(NO_OFFER);
  const requestId = useRef(0);
  const userChangedContext = useRef(false);

  // Where to come back to after signing in or creating an account: the
  // choices made on this page (place, day, slot, visit type), not just the
  // link the page was opened with, so the booking carries on where it was.
  const loginNext = useMemo(() => {
    const params = new URLSearchParams();
    if (contextKey.startsWith("assoc:")) params.set("associationId", contextKey.slice(6));
    else if (contextKey.startsWith("loc:")) params.set("locationId", contextKey.slice(4));
    if (date) params.set("date", date);
    if (selected) params.set("startsAt", selected);
    if (modality === "TELEMEDICINE" || modality === "HOME_VISIT") params.set("modality", modality);
    if (fromWaitlist) params.set("from", "waitlist");
    if (waitlistId) params.set("waitlistId", waitlistId);
    if (channel) {
      params.set("src", channel.channel);
      if (channel.ref) params.set("ref", channel.ref);
    }
    const q = params.toString();
    return `/book/${encodeURIComponent(slug)}${q ? `?${q}` : ""}`;
  }, [slug, contextKey, date, selected, modality, fromWaitlist, waitlistId, channel]);

  const selectedContext = useMemo(() => {
    if (contextKey.startsWith("loc:")) {
      const id = contextKey.slice(4);
      const loc = contexts.locations.find((l) => l.id === id);
      return loc
        ? {
            practiceLocationId: loc.id,
            associationId: null as string | null,
            label: loc.name,
            sublabel: `${loc.city}, ${loc.state}`,
          }
        : null;
    }
    if (contextKey.startsWith("assoc:")) {
      const id = contextKey.slice(6);
      const assoc = contexts.associations.find((a) => a.id === id);
      return assoc
        ? {
            practiceLocationId: null as string | null,
            associationId: assoc.id,
            label: `${assoc.clinicName}, ${assoc.branch.name}`,
            sublabel: `${assoc.branch.city}, ${assoc.branch.state}`,
          }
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
    const care = await fetch("/api/v1/me/caregivers").catch(() => null);
    if (care?.ok) {
      const body = (await care.json()) as { caringFor?: CaringFor[] };
      const active = (body.caringFor ?? []).filter((c) => c.status === "ACTIVE");
      setCaring(active);
      if (initialForLinkId && active.some((c) => c.id === initialForLinkId)) setFamilyMemberId(`care:${initialForLinkId}`);
    }
  }

  function markEmpty(dateKey: string, empty: boolean) {
    setEmptyDays((prev) => {
      if (prev.has(dateKey) === empty) return prev;
      const next = new Set(prev);
      if (empty) next.add(dateKey);
      else next.delete(dateKey);
      return next;
    });
  }

  /** True when the preferred time is still open. */
  async function loadSlots(nextDate: string, preferStartsAt?: string | null): Promise<boolean> {
    if (!selectedContext) {
      setError("Select a practice location or clinic branch.");
      return false;
    }
    const id = ++requestId.current;
    setError(null);
    setHold(null);
    setLoading(true);
    setProbing(false);
    try {
      const result = await fetchAvailability(
        slug,
        nextDate,
        selectedContext.practiceLocationId,
        selectedContext.associationId,
      );
      if (id !== requestId.current) return false;
      setAvailability(result);
      markEmpty(nextDate, result.slots.length === 0);
      if (preferStartsAt) {
        const match = result.slots.find((s) => s.startsAt === preferStartsAt);
        setSelected(match ? preferStartsAt : null);
        setSlotGone(!match);
        if (match && isLateNight(match)) setShowLateNight(true);
      } else {
        setSelected(null);
      }
      void ensureFamily();
      return result.slots.some((s) => s.startsAt === preferStartsAt);
    } catch (err) {
      if (id !== requestId.current) return false;
      setAvailability(null);
      setError(err instanceof Error ? err.message : "Could not load slots.");
      return false;
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }

  async function findFirstAvailable() {
    if (!selectedContext) return;
    const id = ++requestId.current;
    setError(null);
    setHold(null);
    setSelected(null);
    setLoading(true);
    setProbing(true);
    setNoneInWindow(false);
    const empties = new Set<string>();
    let fallback: { date: string; result: Availability } | null = null;
    try {
      // Ask about the first day on its own: if the doctor has no hours at all
      // the server says so once, instead of failing for every day in a batch.
      for (let i = 0; i < days.length; i += i === 0 ? 1 : PROBE_BATCH) {
        const batch = i === 0 ? days.slice(0, 1) : days.slice(i, i + PROBE_BATCH);
        const results = await Promise.all(
          batch.map((d) =>
            fetchAvailability(
              slug,
              d,
              selectedContext.practiceLocationId,
              selectedContext.associationId,
            ),
          ),
        );
        if (id !== requestId.current) return;
        for (let j = 0; j < batch.length; j++) {
          const result = results[j];
          const d = batch[j];
          if (result.slots.length === 0) {
            empties.add(d);
            continue;
          }
          if (result.slots.some((s) => !isLateNight(s))) {
            setEmptyDays(empties);
            setDate(d);
            setAvailability(result);
            setShowLateNight(false);
            void ensureFamily();
            return;
          }
          fallback ??= { date: d, result };
        }
      }
      setEmptyDays(empties);
      if (fallback) {
        setDate(fallback.date);
        setAvailability(fallback.result);
        setShowLateNight(true);
      } else {
        setNoneInWindow(true);
        setDate(days[0]);
        setAvailability(null);
      }
      void ensureFamily();
    } catch (err) {
      if (id !== requestId.current) return;
      setDate((d) => d || days[0]);
      setAvailability(null);
      setError(err instanceof Error ? err.message : "Could not load slots.");
    } finally {
      if (id === requestId.current) {
        setLoading(false);
        setProbing(false);
      }
    }
  }

  useEffect(() => {
    if (!selectedContext) return;
    const useDeepLink =
      Boolean(initialDate) &&
      !userChangedContext.current &&
      contextKey === defaultContextKey;
    if (useDeepLink && initialDate) {
      void loadSlots(initialDate, initialStartsAt);
    } else {
      void findFirstAvailable();
    }
    // Re-probe only when the practice location / branch changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contextKey]);

  const selectedSlot = useMemo(
    () => availability?.slots.find((s) => s.startsAt === selected) ?? null,
    [availability, selected],
  );

  const grouped = useMemo(() => {
    const slots = availability?.slots ?? [];
    const lateNight = slots.filter(isLateNight);
    const groups = SLOT_GROUPS.map((g) => ({
      ...g,
      slots: slots.filter((s) => {
        const h = istHour(s.startsAt);
        return h >= g.from && h < g.to;
      }),
    })).filter((g) => g.slots.length > 0);
    return { groups, lateNight };
  }, [availability]);

  // A home visit has its own fee; the slot's fee is for the clinic visit.
  const feePaise =
    isHomeVisit && homeVisit
      ? homeVisit.feePaise
      : (selectedSlot?.feePaise ?? availability?.feePaise ?? doctorSummary?.feePaise ?? null);
  const feeLabel = formatPublicFee(feePaise);
  const paymentsDown = Boolean(payments && !payments.available);
  const needsPayment = Boolean(feePaise && feePaise > 0);
  const payMode = availability?.paymentMode ?? "IN_HAND";
  // What this booking will do about the fee (gateway down → pay in hand).
  const payOnline =
    !careLinkId &&
    needsPayment && !paymentsDown && (payMode === "ONLINE" || (payMode === "ONLINE_OR_IN_HAND" && payChoice === "online"));
  const inHandLabel =
    modality === "TELEMEDICINE" ? "Pay the doctor directly" : isHomeVisit ? "Pay the doctor at the visit" : "Pay at the clinic";

  async function createHold(opts?: { andConfirm?: boolean }) {
    if (!selectedSlot || !selectedContext) return;
    if (!homeVisitReady) {
      setError(pinComplete && !pinServed ? "The doctor does not visit this PIN code." : "Add your address and PIN code for the home visit.");
      return;
    }
    if (!isAuthed) {
      router.push(`/login?next=${encodeURIComponent(loginNext)}`);
      return;
    }
    setPending(true);
    setError(null);
    try {
      await ensureFamily();
      if (careLinkId) {
        // A caregiver's booking is held and confirmed in one step for the
        // person they help; the fee is paid at the visit.
        const res = await fetch(`/api/v1/me/caring/${encodeURIComponent(careLinkId)}/book`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            doctorSlug: slug,
            startsAt: selectedSlot.startsAt,
            practiceLocationId: selectedContext.practiceLocationId ?? undefined,
            associationId: selectedContext.associationId ?? undefined,
            modality,
            ...(isHomeVisit ? { visitAddress: visitAddress.trim(), visitPincode } : {}),
            idempotencyKey: crypto.randomUUID(),
          }),
        });
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        if (!res.ok) {
          // Loading clears the message, and a time that went has its own notice.
          if (await loadSlots(date, selectedSlot.startsAt)) setError(body?.message ?? "Could not book this slot.");
          return;
        }
        trackEvent("book_done", { slug, paid: false });
        router.push(`/patient/caring/${encodeURIComponent(careLinkId)}?booked=1`);
        router.refresh();
        return;
      }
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
          ...(isHomeVisit ? { visitAddress: visitAddress.trim(), visitPincode } : {}),
          payMode: payMode === "ONLINE_OR_IN_HAND" ? payChoice : undefined,
          idempotencyKey,
          ...(channel ? { channel: channel.channel, channelRef: channel.ref ?? undefined } : {}),
        }),
      });
      const body = (await res.json().catch(() => null)) as
        | AppointmentDto
        | { message?: string }
        | null;
      if (!res.ok) {
        if (await loadSlots(date, selectedSlot.startsAt)) {
          setError((body && "message" in body && body.message) || "Could not hold this slot.");
        }
        return;
      }
      const held = body as AppointmentDto;
      setHold(held);
      if (opts?.andConfirm) {
        await confirmHold(held);
      }
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  /** Start (or resume) online payment; the payment confirms the visit. */
  async function payForVisit(visit: AppointmentDto): Promise<void> {
    const checkoutRes = await fetch("/api/v1/payments/appointments/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        appointmentId: visit.id,
        // Stable per visit: a retry reuses the same order, never a second charge.
        idempotencyKey: `appt-${visit.id}`,
        // Coupons and credit only apply to online payment, never to pay at the clinic.
        couponCode: (payOnline ? offer.couponCode : null) ?? undefined,
        useCredit: (payOnline && offer.useCredit) || undefined,
      }),
    });
    const checkout = (await checkoutRes.json().catch(() => null)) as {
      message?: string;
      payment?: { id: string };
      order?: { provider: string };
    } | null;
    if (!checkoutRes.ok) {
      setError(checkout?.message ?? "Checkout failed. Please try again.");
      return;
    }
    if (checkout?.order?.provider === "sandbox" && checkout.payment?.id) {
      const cap = await fetch(
        `/api/v1/payments/${encodeURIComponent(checkout.payment.id)}/simulate-capture`,
        { method: "POST" },
      );
      if (!cap.ok) {
        const err = (await cap.json().catch(() => null)) as { message?: string } | null;
        setError(err?.message ?? "Sandbox capture failed.");
        return;
      }
      trackEvent("book_done", { slug, paid: true });
      router.push(`/book/confirmed?id=${encodeURIComponent(visit.id)}&paid=1`);
      router.refresh();
      return;
    }
    if (checkout?.payment?.id) {
      trackEvent("book_done", { slug, paid: true });
      router.push(`/pay/${encodeURIComponent(checkout.payment.id)}`);
      return;
    }
    setError("Checkout failed. Please try again.");
  }

  async function confirmHold(target?: AppointmentDto) {
    const held = target ?? hold;
    if (!held) return;
    setPending(true);
    setError(null);
    try {
      const fee = held.feePaise;
      const needsPay =
        Boolean(fee && fee > 0) &&
        held.paymentStatus === "PENDING" &&
        payments?.available !== false;
      if (needsPay) {
        await payForVisit(held);
        return;
      }

      const res = await fetch(
        `/api/v1/appointments/holds/${encodeURIComponent(held.id)}/confirm`,
        { method: "POST" },
      );
      const body = (await res.json().catch(() => null)) as
        | AppointmentDto
        | { code?: string; message?: string }
        | null;
      if (res.status === 402) {
        await payForVisit(held);
        return;
      }
      if (!res.ok) {
        setError(
          (body && "message" in body && body.message) ||
            "Could not confirm booking.",
        );
        return;
      }
      const confirmed = body as AppointmentDto;
      trackEvent("book_done", { slug, paid: false });
      router.push(`/book/confirmed?id=${encodeURIComponent(confirmed.id)}`);
      router.refresh();
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  function pickDate(d: string) {
    if (d === date && !error) return;
    setDate(d);
    setSlotGone(false);
    setShowLateNight(false);
    void loadSlots(d);
  }

  const contextCount = contexts.locations.length + contexts.associations.length;
  const monthLabel = date ? monthFmt.format(dayAnchor(date)) : monthFmt.format(dayAnchor(days[0]));
  const slotCount = availability?.slots.length ?? 0;

  return (
    <div className={`flex flex-col gap-6 ${selectedSlot ? "pb-28 md:pb-24" : ""}`}>
      <div className="grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-8">
        <aside className="uv-fade-up flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 lg:sticky lg:top-24">
          <div className="flex items-center gap-4 lg:flex-col lg:items-start">
            {doctorSummary?.photoUrl ? (
              <Image
                src={doctorSummary.photoUrl}
                alt=""
                width={64}
                height={64}
                unoptimized
                className="size-14 shrink-0 rounded-full object-cover lg:size-16"
              />
            ) : (
              <span
                aria-hidden
                className="inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-brand-soft text-lg font-semibold text-brand-ink lg:size-16"
              >
                {initialsOf(doctorName)}
              </span>
            )}
            <div className="min-w-0">
              <p className="text-sm text-muted-foreground">Booking with</p>
              <h1 className="font-sans text-xl font-semibold leading-tight tracking-[-0.01em] text-foreground">
                <Link href={`/doctor/${slug}`} className="underline-offset-4 hover:underline">
                  {doctorName}
                </Link>
              </h1>
              {doctorSummary?.specialities ? (
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {doctorSummary.specialities}
                  {doctorSummary.yearsExperience != null
                    ? `, ${doctorSummary.yearsExperience}+ yrs`
                    : ""}
                </p>
              ) : null}
              {doctorSummary ? (
                <div className="mt-1">
                  <RatingInline
                    average={doctorSummary.averageRating}
                    count={doctorSummary.reviewCount}
                    compact
                  />
                </div>
              ) : null}
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-3 border-t border-border/60 pt-4 text-sm lg:grid-cols-1">
            <div>
              <dt className="text-muted-foreground">Consultation fee</dt>
              <dd className="font-semibold text-foreground">{feeLabel ?? "On request"}</dd>
            </div>
            {selectedContext ? (
              <div className="min-w-0">
                <dt className="text-muted-foreground">
                  {modality === "TELEMEDICINE" ? "Billing location" : isHomeVisit ? "Doctor comes from" : "Visit at"}
                </dt>
                <dd className="truncate font-semibold text-foreground">{selectedContext.label}</dd>
                <dd className="truncate text-muted-foreground">{selectedContext.sublabel}</dd>
              </div>
            ) : null}
          </dl>
          {fromWaitlist ? (
            <p className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-ink">
              Waitlist offer: this slot opened after a cancellation. Book soon.
            </p>
          ) : null}
          {priceInfo ? (
            <PriceBreakdown
              feePaise={feePaise}
              payOnline={payOnline}
              inHandLabel={inHandLabel}
              info={priceInfo}
              contextKey={contextKey}
              forName={careFor?.name ?? null}
            />
          ) : null}
          {isAuthed && payOnline && selectedSlot && feePaise ? (
            <OffersBox
              compact
              target={{ kind: "appointment", ...(hold ? { appointmentId: hold.id } : { doctorSlug: slug, feePaise }) }}
              onChange={setOffer}
            />
          ) : null}
        </aside>

        <section className="uv-fade-up-delay flex min-w-0 flex-col gap-6 rounded-2xl border border-border bg-card p-5 sm:p-6">
          {offersTelemedicine || homeVisit || contextCount > 1 || (isAuthed && (familyMembers.length > 1 || caring.length > 0)) ? (
            <div className="flex flex-col gap-4">
              {offersTelemedicine || homeVisit ? (
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-2 text-sm font-semibold text-foreground">Visit type</legend>
                  <div
                    className={`grid gap-1 rounded-xl bg-muted p-1 ${
                      offersTelemedicine && homeVisit ? "max-w-lg grid-cols-3" : "max-w-sm grid-cols-2"
                    }`}
                  >
                    {VISIT_TYPES.filter(
                      ([value]) =>
                        value === "IN_PERSON" ||
                        (value === "TELEMEDICINE" && offersTelemedicine) ||
                        (value === "HOME_VISIT" && homeVisit),
                    ).map(([value, label, Icon, iconClass]) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={modality === value}
                        onClick={() => setModality(value)}
                        className={`db-press inline-flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring ${
                          modality === value
                            ? "bg-card text-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <Icon className={`size-4 ${iconClass}`} aria-hidden />
                        {label}
                      </button>
                    ))}
                  </div>
                </fieldset>
              ) : null}
              {isHomeVisit && homeVisit ? (
                <div className="flex max-w-xl flex-col gap-3 rounded-xl border border-hue-peach/25 bg-hue-peach-soft/50 p-4">
                  <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <House className="size-4 text-hue-peach" aria-hidden /> Where should the doctor come?
                  </p>
                  <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
                    Address
                    <textarea
                      className="uv-input min-h-[4.5rem] py-2 font-normal"
                      value={visitAddress}
                      onChange={(e) => setVisitAddress(e.target.value)}
                      maxLength={300}
                      placeholder="House or flat, building, street, area, landmark"
                      autoComplete="street-address"
                    />
                  </label>
                  <label className="flex max-w-[12rem] flex-col gap-1.5 text-sm font-medium text-foreground">
                    PIN code
                    <input
                      className="uv-input h-10 font-normal tabular-nums"
                      value={visitPincode}
                      onChange={(e) => setVisitPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      inputMode="numeric"
                      autoComplete="postal-code"
                      placeholder="6 digits"
                      aria-invalid={pinComplete && !pinServed}
                      aria-describedby="hv-pin-status"
                    />
                  </label>
                  <p id="hv-pin-status" className="text-xs" role="status">
                    {!pinComplete ? (
                      <span className="text-muted-foreground">
                        The doctor visits {homeVisit.pincodes.length} PIN code{homeVisit.pincodes.length === 1 ? "" : "s"}.
                      </span>
                    ) : pinServed ? (
                      <span className="text-success">The doctor visits {visitPincode}.</span>
                    ) : (
                      <span className="text-destructive">
                        The doctor does not visit {visitPincode}. Choose an in-person{offersTelemedicine ? " or video" : ""} visit instead.
                      </span>
                    )}
                  </p>
                </div>
              ) : null}
              {contextCount > 1 ? (
                <label className="flex max-w-xl flex-col gap-2 text-sm font-semibold text-foreground">
                  Location
                  <select
                    className="h-11 w-full rounded-xl border border-border bg-card px-3 text-[15px] font-normal text-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20"
                    value={contextKey}
                    onChange={(e) => {
                      userChangedContext.current = true;
                      setSlotGone(false);
                      setContextKey(e.target.value);
                    }}
                  >
                    {contexts.locations.map((l) => (
                      <option key={l.id} value={`loc:${l.id}`}>
                        {l.name}, {l.city}
                      </option>
                    ))}
                    {contexts.associations.map((a) => (
                      <option key={a.id} value={`assoc:${a.id}`}>
                        {a.clinicName}, {a.branch.name}, {a.branch.city}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              {isAuthed && (familyMembers.length > 1 || caring.length > 0) ? (
                <label className="flex max-w-xl flex-col gap-2 text-sm font-semibold text-foreground">
                  Patient
                  <select
                    className="h-11 w-full rounded-xl border border-border bg-card px-3 text-[15px] font-normal text-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20"
                    value={familyMemberId}
                    onChange={(e) => setFamilyMemberId(e.target.value)}
                  >
                    {familyMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName} ({m.relationship.toLowerCase()})
                      </option>
                    ))}
                    {caring.length ? (
                      <optgroup label="People you help">
                        {caring.map((c) => (
                          <option key={c.id} value={`care:${c.id}`}>
                            {c.name} (you help them)
                          </option>
                        ))}
                      </optgroup>
                    ) : null}
                  </select>
                  {careFor ? (
                    <span className="text-xs font-normal text-muted-foreground">
                      Booked on {careFor.name}&apos;s account. They get a notice, and the fee is paid at the visit.
                    </span>
                  ) : null}
                </label>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-sans text-base font-semibold text-foreground">Choose a day</h2>
              <span className="text-sm text-muted-foreground">{monthLabel}</span>
            </div>
            <div
              role="listbox"
              aria-label="Appointment date"
              className="-mx-5 flex snap-x snap-proximity gap-2 overflow-x-auto scroll-px-5 px-5 pb-1 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6"
            >
              {days.map((d, i) => {
                const active = d === date;
                const empty = emptyDays.has(d);
                const anchor = dayAnchor(d);
                return (
                  <button
                    key={d}
                    type="button"
                    role="option"
                    aria-selected={active}
                    aria-label={`${formatIstDay(anchor)}${empty ? ", no open slots" : ""}`}
                    onClick={() => pickDate(d)}
                    disabled={probing}
                    className={`db-press flex h-16 w-14 shrink-0 snap-start flex-col items-center justify-center gap-0.5 rounded-xl border text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-wait ${
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : empty
                          ? "border-border/60 bg-muted text-muted-foreground/80"
                          : "border-border bg-card text-foreground hover:border-foreground/30"
                    }`}
                  >
                    <span className={`text-xs ${active ? "text-primary-foreground/80" : empty ? "" : "text-muted-foreground"}`}>
                      {i === 0 ? "Today" : weekdayFmt.format(anchor)}
                    </span>
                    <span className={`text-lg font-semibold leading-none ${empty && !active ? "line-through decoration-1" : ""}`}>
                      {dayNumFmt.format(anchor)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {slotGone ? (
            <p className="rounded-xl border border-info/15 bg-info-soft px-4 py-3 text-sm text-info" role="alert">
              That exact time is no longer open. Pick another slot below.
            </p>
          ) : null}

          {error ? (
            <p className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}

          <div className="flex flex-col gap-5" aria-live="polite" aria-busy={loading}>
            {loading ? (
              <SlotSkeleton label={probing ? "Finding the next open day…" : "Loading times…"} />
            ) : noneInWindow ? (
              <div className="flex items-start gap-3 rounded-xl border border-dashed border-border p-5">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-hue-amber-soft text-hue-amber">
                  <CalendarX className="size-5" aria-hidden />
                </span>
                <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
                  <p className="font-semibold text-foreground">No open slots in the next two weeks</p>
                  <p className="text-sm text-muted-foreground">
                    {contextCount > 1
                      ? "Try another location, or check back later."
                      : "Check back later or explore other doctors."}
                  </p>
                  <WaitlistJoin
                    slug={slug}
                    days={days}
                    initialDate={date || days[0]}
                    practiceLocationId={selectedContext?.practiceLocationId ?? null}
                    associationId={selectedContext?.associationId ?? null}
                    isAuthed={isAuthed}
                    loginNext={loginNext}
                  />
                  <Link href="/search" className="mt-2 text-sm font-semibold text-foreground underline underline-offset-4">
                    Find another doctor
                  </Link>
                </div>
              </div>
            ) : availability && slotCount === 0 ? (
              <div className="flex items-start gap-3 rounded-xl border border-dashed border-border p-5">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-hue-amber-soft text-hue-amber">
                  <CalendarX className="size-5" aria-hidden />
                </span>
                <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
                  <p className="font-semibold text-foreground">No open times on {formatIstDay(dayAnchor(date))}</p>
                  <p className="text-sm text-muted-foreground">Pick another day above, or join the waitlist.</p>
                  <WaitlistJoin
                    key={date}
                    slug={slug}
                    days={days}
                    initialDate={date}
                    practiceLocationId={selectedContext?.practiceLocationId ?? null}
                    associationId={selectedContext?.associationId ?? null}
                    isAuthed={isAuthed}
                    loginNext={loginNext}
                  />
                </div>
              </div>
            ) : availability ? (
              <>
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="font-sans text-base font-semibold text-foreground">
                    {formatIstDay(dayAnchor(date))}
                  </h2>
                  <span className="text-sm text-muted-foreground">
                    {availability.durationMin} min visits, IST
                  </span>
                </div>
                {grouped.groups.map((g) => (
                  <SlotGroup
                    key={g.id}
                    label={g.label}
                    icon={g.icon}
                    slots={g.slots}
                    selected={selected}
                    onSelect={(s) => {
                      setSelected(s);
                      setHold(null);
                      setSlotGone(false);
                    }}
                  />
                ))}
                {grouped.lateNight.length > 0 ? (
                  showLateNight ? (
                    <SlotGroup
                      label="Late night (midnight to 5 am)"
                      icon={Moon}
                      slots={grouped.lateNight}
                      selected={selected}
                      onSelect={(s) => {
                        setSelected(s);
                        setHold(null);
                      }}
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowLateNight(true)}
                      className="inline-flex w-fit items-center gap-2 text-sm font-medium text-foreground/75 underline-offset-4 hover:underline"
                    >
                      <Moon className="size-4" aria-hidden />
                      Show {grouped.lateNight.length} late-night time{grouped.lateNight.length === 1 ? "" : "s"}
                    </button>
                  )
                ) : null}
              </>
            ) : null}
          </div>

          {careLinkId ? null : needsPayment && !paymentsDown && payMode === "ONLINE_OR_IN_HAND" ? (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-semibold text-foreground">How would you like to pay?</legend>
              <div className="grid gap-2 sm:grid-cols-2" role="radiogroup">
                {([
                  { value: "online", label: "Pay online now", hint: "UPI, card or net banking. Refunds follow the cancellation policy.", icon: CreditCard },
                  { value: "in_hand", label: inHandLabel, hint: "Pay when you see the doctor.", icon: Banknote },
                ] as const).map((o) => {
                  const on = payChoice === o.value;
                  return (
                    <button
                      key={o.value}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => {
                        setPayChoice(o.value);
                        if (o.value === "in_hand") setOffer(NO_OFFER);
                      }}
                      className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                        on ? "border-brand bg-brand-soft ring-1 ring-brand" : "border-border bg-card hover:border-foreground/30"
                      }`}
                    >
                      <o.icon className={`mt-0.5 size-4 shrink-0 ${on ? "text-brand" : "text-muted-foreground"}`} aria-hidden />
                      <span>
                        <span className="block text-sm font-semibold text-foreground">{o.label}</span>
                        <span className="block text-xs text-muted-foreground">{o.hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ) : needsPayment && !paymentsDown && payMode === "ONLINE" ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <CreditCard className="size-4" aria-hidden /> This doctor takes the fee online when you book.
            </p>
          ) : needsPayment && payMode === "IN_HAND" ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Banknote className="size-4" aria-hidden /> {inHandLabel} when you see the doctor.
            </p>
          ) : null}

          {needsPayment && paymentsDown && payMode !== "IN_HAND" ? (
            <div className="flex items-start gap-3 rounded-xl border border-info/15 bg-info-soft px-4 py-3 text-sm text-info">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
              <p>
                Online payment is unavailable right now.{" "}
                {modality === "TELEMEDICINE" || isHomeVisit
                  ? "Your booking is still confirmed and you can pay the doctor directly."
                  : "Your booking is still confirmed and you can pay at the clinic."}
              </p>
            </div>
          ) : null}
        </section>
      </div>

      {selectedSlot ? (
        <div className="db-confirm-bar fixed inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-40 border-t border-border bg-card/95 px-4 py-3 shadow-[0_-8px_24px_-12px_rgb(0_0_0/0.15)] backdrop-blur-md md:bottom-0 md:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 sm:px-2">
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold text-foreground">
                {formatIstDateTime(selectedSlot.startsAt)}
              </p>
              <p className="truncate text-sm text-muted-foreground">
                {[
                  payOnline && offer.payablePaise != null && offer.payablePaise !== (selectedSlot.feePaise ?? availability?.feePaise ?? null)
                    ? `₹${(offer.payablePaise / 100).toLocaleString("en-IN")}`
                    : formatPublicFee(isHomeVisit ? feePaise : (selectedSlot.feePaise ?? availability?.feePaise ?? null)),
                  modality === "TELEMEDICINE" ? "Video consult" : isHomeVisit ? "Home visit" : null,
                  needsPayment ? (payOnline ? "Pay online after confirming" : inHandLabel) : null,
                ]
                  .filter(Boolean)
                  .join(", ") || `Ends ${formatIstTime(selectedSlot.endsAt)}`}
              </p>
            </div>
            {!isAuthed ? (
              <Link
                href={`/login?next=${encodeURIComponent(loginNext)}`}
                className="uv-btn-primary db-press h-12 w-[10.5rem] shrink-0 rounded-xl px-6 text-[15px] font-semibold"
              >
                Sign in to book
              </Link>
            ) : (
              <button
                type="button"
                disabled={pending || !homeVisitReady}
                onClick={() =>
                  hold ? void confirmHold() : void createHold({ andConfirm: true })
                }
                className="uv-btn-primary db-press h-12 w-[10.5rem] shrink-0 rounded-xl px-6 text-[15px] font-semibold disabled:opacity-60"
              >
                {pending ? (
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="size-4 animate-spin rounded-full border-2 border-primary-foreground/30 border-t-primary-foreground"
                      aria-hidden
                    />
                    Booking…
                  </span>
                ) : (
                  "Confirm booking"
                )}
              </button>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Empty-day action: ask to be told when a time opens (POST /api/v1/waitlist). */
function WaitlistJoin({
  slug,
  days,
  initialDate,
  practiceLocationId,
  associationId,
  isAuthed,
  loginNext,
}: {
  slug: string;
  days: string[];
  initialDate: string;
  practiceLocationId: string | null;
  associationId: string | null;
  isAuthed: boolean;
  loginNext: string;
}) {
  const router = useRouter();
  const [preferredDate, setPreferredDate] = useState(
    days.includes(initialDate) ? initialDate : days[0],
  );
  const [state, setState] = useState<"idle" | "pending" | "joined">("idle");
  const [error, setError] = useState<string | null>(null);

  async function join() {
    if (!isAuthed) {
      router.push(`/login?next=${encodeURIComponent(loginNext)}`);
      return;
    }
    setState("pending");
    setError(null);
    try {
      const res = await fetch("/api/v1/waitlist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          doctorSlug: slug,
          preferredDate,
          practiceLocationId: practiceLocationId ?? undefined,
          associationId: associationId ?? undefined,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        setError(body?.message ?? "Could not join the waitlist. Please try again.");
        setState("idle");
        return;
      }
      setState("joined");
    } catch {
      setError("Network problem. Check your connection and try again.");
      setState("idle");
    }
  }

  if (state === "joined") {
    return (
      <p className="mt-2 rounded-xl bg-brand-soft px-4 py-2 text-sm text-brand-ink" role="status">
        You&apos;re on the waitlist for {formatIstDay(dayAnchor(preferredDate))}. We&apos;ll let you know
        if a time opens up.{" "}
        <Link href="/patient/waitlist" className="font-semibold underline underline-offset-4">
          View waitlist
        </Link>
      </p>
    );
  }

  return (
    <div className="mt-2 flex flex-col items-center gap-2">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <label className="sr-only" htmlFor="waitlist-date">
          Preferred day
        </label>
        <select
          id="waitlist-date"
          className="uv-input h-10 w-auto text-sm"
          value={preferredDate}
          onChange={(e) => setPreferredDate(e.target.value)}
        >
          {days.map((d) => (
            <option key={d} value={d}>
              {formatIstDay(dayAnchor(d))}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="uv-btn-secondary h-10 disabled:opacity-50"
          disabled={state === "pending"}
          onClick={() => void join()}
        >
          {state === "pending" ? "Joining…" : "Join waitlist"}
        </button>
      </div>
      <p className="text-xs text-muted-foreground">We&apos;ll notify you if a time opens up that day.</p>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function SlotGroup({
  label,
  icon: Icon,
  slots,
  selected,
  onSelect,
}: {
  label: string;
  icon: typeof Sun;
  slots: Slot[];
  selected: string | null;
  onSelect: (startsAt: string) => void;
}) {
  return (
    <fieldset className="db-fade-in flex flex-col gap-2.5">
      <legend className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-foreground/85">
        <Icon className="size-4 text-muted-foreground" aria-hidden />
        {label}
        <span className="font-normal text-muted-foreground">({slots.length})</span>
      </legend>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-6">
        {slots.map((slot) => {
          const active = selected === slot.startsAt;
          return (
            <button
              key={slot.startsAt}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(slot.startsAt)}
              className={`db-press h-11 rounded-lg border text-sm font-semibold tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                active
                  ? "border-brand bg-brand text-on-brand"
                  : "border-border bg-card text-foreground hover:border-foreground"
              }`}
            >
              {formatIstTime(slot.startsAt)}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function SlotSkeleton({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">{label}</p>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-6" aria-hidden>
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} className="db-shimmer h-11 rounded-lg" />
        ))}
      </div>
    </div>
  );
}

export function BookSkeleton() {
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-8" aria-hidden>
      <div className="db-shimmer h-40 rounded-2xl lg:h-64" />
      <div className="flex flex-col gap-4 rounded-2xl bg-card p-6">
        <span className="db-shimmer h-5 w-32 rounded" />
        <div className="flex gap-2">
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i} className="db-shimmer h-16 w-14 rounded-xl" />
          ))}
        </div>
        <SlotSkeleton label="Loading times…" />
      </div>
    </div>
  );
}
