import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, ScrollView, Text, View } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import type {
  AvailabilityResponse,
  BookingContexts,
  FamilyMemberDto,
} from "@docbook/api-client";
import { ApiClientError } from "@docbook/api-client";
import {
  Button,
  Chip,
  ErrorText,
  Muted,
  Panel,
  Screen,
  Title,
} from "@/components/ui";
import { OffersBox, type OfferChoice } from "@/components/offers-box";
import { api } from "@/lib/api";
import {
  formatCalendarDate,
  formatIst,
  formatIstTime,
  istIsoDate,
} from "@/lib/format";
import {
  appointmentNeedsPayment,
  payScreenHref,
  startAppointmentPayment,
} from "@/lib/payments";
import { loginHref } from "@/lib/return-path";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

const DAYS_AHEAD = 14;

const NO_OFFER: OfferChoice = { couponCode: null, useCredit: false, payablePaise: null };

const RELATIONSHIP_LABELS: Record<string, string> = {
  SELF: "Self",
  PARENT: "Parent",
  SPOUSE: "Spouse",
  CHILD: "Child",
  OTHER: "Other",
};

function dayLabel(ymd: string, index: number) {
  if (index === 0) return "Today";
  if (index === 1) return "Tomorrow";
  return formatCalendarDate(ymd);
}

function SectionLabel({ children }: { children: string }) {
  return (
    <Text style={{ fontWeight: "600", color: colors.ink }}>{children}</Text>
  );
}

export default function BookScreen() {
  const params = useLocalSearchParams<{
    slug: string;
    rescheduleId?: string;
    locationId?: string;
    associationId?: string;
    modality?: string;
  }>();
  const slug = params.slug;
  const rescheduleId =
    typeof params.rescheduleId === "string" ? params.rescheduleId : undefined;
  const { loading: sessionLoading, me } = useSession();

  const days = useMemo(
    () => Array.from({ length: DAYS_AHEAD }, (_, i) => istIsoDate(i)),
    [],
  );
  const [contexts, setContexts] = useState<BookingContexts | null>(null);
  const [family, setFamily] = useState<FamilyMemberDto[]>([]);
  const [date, setDate] = useState(() => istIsoDate(1));
  const [locationId, setLocationId] = useState<string | null>(null);
  const [associationId, setAssociationId] = useState<string | null>(null);
  const [familyMemberId, setFamilyMemberId] = useState<string | undefined>();
  const [modality, setModality] = useState<"IN_PERSON" | "TELEMEDICINE">(
    "IN_PERSON",
  );
  const [availability, setAvailability] = useState<AvailabilityResponse | null>(
    null,
  );
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [slotsVersion, setSlotsVersion] = useState(0);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [heldId, setHeldId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [offer, setOffer] = useState<OfferChoice>(NO_OFFER);
  const [payChoice, setPayChoice] = useState<"online" | "in_hand">("online");
  const [paymentsUp, setPaymentsUp] = useState(true);
  const slotsRequest = useRef(0);

  useEffect(() => {
    let cancelled = false;
    api
      .getPaymentsStatus()
      .then((s) => {
        if (!cancelled) setPaymentsUp(s.available);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!slug || !me) return;
    let cancelled = false;
    (async () => {
      try {
        const [ctx, members] = await Promise.all([
          api.getBookingContexts(slug),
          api.listFamilyMembers().catch(() => [] as FamilyMemberDto[]),
        ]);
        if (cancelled) return;
        setContexts(ctx);
        setFamily(members);

        if (params.modality === "TELEMEDICINE" && ctx.doctor?.offersTelemedicine) {
          setModality("TELEMEDICINE");
        }

        const prefLoc =
          typeof params.locationId === "string" ? params.locationId : null;
        const prefAssoc =
          typeof params.associationId === "string"
            ? params.associationId
            : null;
        if (prefLoc && ctx.locations.some((l) => l.id === prefLoc)) {
          setLocationId(prefLoc);
          setAssociationId(null);
        } else if (
          prefAssoc &&
          ctx.associations.some((a) => a.id === prefAssoc)
        ) {
          setAssociationId(prefAssoc);
          setLocationId(null);
        } else {
          const primary =
            ctx.locations.find((l) => l.isPrimary) ?? ctx.locations[0];
          if (primary) {
            setLocationId(primary.id);
            setAssociationId(null);
          } else if (ctx.associations[0]) {
            setAssociationId(ctx.associations[0].id);
            setLocationId(null);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiClientError
              ? err.message
              : "Could not load booking options.",
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug, me, params.locationId, params.associationId, params.modality]);

  // Slots follow the chosen place and day: refetch on change, drop stale picks.
  useEffect(() => {
    setSelectedSlot(null);
    setAvailability(null);
    setSlotsError(null);
    if (!slug || !me || !date || (!locationId && !associationId)) return;
    const requestId = ++slotsRequest.current;
    setSlotsLoading(true);
    api
      .getAvailability(slug, { date, locationId, associationId })
      .then((res) => {
        if (requestId === slotsRequest.current) setAvailability(res);
      })
      .catch((err: unknown) => {
        if (requestId !== slotsRequest.current) return;
        setSlotsError(
          err instanceof ApiClientError
            ? err.message
            : "Could not load times. Check your connection.",
        );
      })
      .finally(() => {
        if (requestId === slotsRequest.current) setSlotsLoading(false);
      });
  }, [slug, me, date, locationId, associationId, slotsVersion]);

  // What this booking does about the fee (same rules as the server and web:
  // gateway down or "in hand" means pay at the clinic, so no coupon or credit).
  const slotFeePaise =
    availability?.slots.find((s) => s.startsAt === selectedSlot)?.feePaise ?? availability?.feePaise ?? null;
  const needsPayment = Boolean(slotFeePaise && slotFeePaise > 0);
  const payMode = availability?.paymentMode ?? "IN_HAND";
  const payOnline =
    needsPayment && paymentsUp && (payMode === "ONLINE" || (payMode === "ONLINE_OR_IN_HAND" && payChoice === "online"));

  // Paying at the clinic drops any coupon or credit picked for online payment.
  useEffect(() => {
    if (!payOnline) setOffer(NO_OFFER);
  }, [payOnline]);

  if (!sessionLoading && !me && slug) {
    const qs = new URLSearchParams();
    if (rescheduleId) qs.set("rescheduleId", rescheduleId);
    if (typeof params.locationId === "string") qs.set("locationId", params.locationId);
    if (typeof params.associationId === "string") {
      qs.set("associationId", params.associationId);
    }
    if (typeof params.modality === "string") qs.set("modality", params.modality);
    const suffix = qs.toString() ? `?${qs}` : "";
    return (
      <Redirect href={loginHref(`/book/${encodeURIComponent(slug)}${suffix}`)} />
    );
  }

  const offersTelemedicine = Boolean(contexts?.doctor?.offersTelemedicine);
  const placeCount =
    (contexts?.locations.length ?? 0) + (contexts?.associations.length ?? 0);

  async function joinWaitlist() {
    if (!slug || !date || (!locationId && !associationId)) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await api.joinWaitlist({
        doctorSlug: slug,
        preferredDate: date,
        ...(locationId ? { practiceLocationId: locationId } : {}),
        ...(associationId ? { associationId } : {}),
      });
      router.push("/waitlist");
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Could not join the waitlist.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function book() {
    if (!slug || !selectedSlot || !availability) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      if (rescheduleId) {
        await api.rescheduleAppointment(rescheduleId, {
          startsAt: selectedSlot,
          idempotencyKey: `mobile_resched_${rescheduleId}_${selectedSlot}`,
          ...(locationId ? { practiceLocationId: locationId } : {}),
          ...(associationId ? { associationId } : {}),
          reason: "Rescheduled from mobile",
        });
        router.replace("/(app)/appointments?notice=rescheduled");
        return;
      }

      const hold = await api.createHold({
        doctorSlug: slug,
        startsAt: selectedSlot,
        idempotencyKey: `mobile_${slug}_${selectedSlot}_${Date.now()}`,
        modality,
        ...(payMode === "ONLINE_OR_IN_HAND" ? { payMode: payChoice } : {}),
        ...(locationId ? { practiceLocationId: locationId } : {}),
        ...(associationId ? { associationId } : {}),
        ...(familyMemberId ? { familyMemberId } : {}),
      });
      const fee = hold.feePaise ?? availability.feePaise;
      // Online-fee visits are confirmed by the payment itself, not before it.
      if (!appointmentNeedsPayment(hold.paymentStatus, fee)) {
        await api.confirmHold(hold.id);
        router.replace("/(app)/appointments?notice=booked");
        return;
      }

      setHeldId(hold.id);
      try {
        const result = await startAppointmentPayment(
          hold.id,
          payOnline ? { couponCode: offer.couponCode, useCredit: offer.useCredit } : {},
        );
        if (result.mode === "razorpay") {
          router.replace(payScreenHref(result.paymentId));
        } else {
          router.replace("/(app)/appointments?notice=paid");
        }
      } catch (err) {
        setError(
          `${formatIst(hold.startsAt)} is held for you, but payment couldn't start${
            err instanceof ApiClientError ? ` (${err.message})` : ""
          }. Finish payment within 15 minutes from My visits to keep this slot.`,
        );
      }
    } catch (err) {
      if (
        err instanceof ApiClientError &&
        (err.status === 409 || err.code === "SLOT_UNAVAILABLE")
      ) {
        // The time was just taken: show fresh times.
        setSlotsVersion((v) => v + 1);
      }
      setError(
        err instanceof ApiClientError ? err.message : "Booking failed. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (sessionLoading || !me) {
    return (
      <Screen style={{ alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={colors.primary} />
      </Screen>
    );
  }

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <Title>{rescheduleId ? "Reschedule visit" : "Book visit"}</Title>
      <Muted>
        {rescheduleId
          ? "Pick a new time. Your visit moves to the new slot."
          : "Pick a time. Visits with an online fee are confirmed once paid."}
      </Muted>
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 48 }}>
        {offersTelemedicine && !rescheduleId ? (
          <Panel>
            <SectionLabel>Visit type</SectionLabel>
            <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
              <Chip
                label="In person"
                selected={modality === "IN_PERSON"}
                onPress={() => setModality("IN_PERSON")}
              />
              <Chip
                label="Video consult"
                selected={modality === "TELEMEDICINE"}
                onPress={() => setModality("TELEMEDICINE")}
              />
            </View>
          </Panel>
        ) : null}

        <Panel>
          <SectionLabel>Location</SectionLabel>
          {!contexts && !error ? <ActivityIndicator color={colors.primary} /> : null}
          {contexts && placeCount === 0 ? (
            <Muted>This doctor has no bookable locations yet.</Muted>
          ) : null}
          <View style={{ gap: 8 }}>
            {contexts?.locations.map((loc) => (
              <Chip
                key={loc.id}
                label={`${loc.name} · ${loc.city}`}
                selected={locationId === loc.id}
                onPress={() => {
                  setLocationId(loc.id);
                  setAssociationId(null);
                }}
              />
            ))}
            {contexts?.associations.map((assoc) => (
              <Chip
                key={assoc.id}
                label={`${assoc.clinicName} · ${assoc.branch.name}`}
                selected={associationId === assoc.id}
                onPress={() => {
                  setAssociationId(assoc.id);
                  setLocationId(null);
                }}
              />
            ))}
          </View>
        </Panel>

        {family.length > 0 && !rescheduleId ? (
          <Panel>
            <SectionLabel>Patient</SectionLabel>
            <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
              <Chip
                label="Myself"
                selected={!familyMemberId}
                onPress={() => setFamilyMemberId(undefined)}
              />
              {family.map((m) => (
                <Chip
                  key={m.id}
                  label={`${m.fullName} (${RELATIONSHIP_LABELS[m.relationship] ?? m.relationship})`}
                  selected={familyMemberId === m.id}
                  onPress={() => setFamilyMemberId(m.id)}
                />
              ))}
            </View>
          </Panel>
        ) : null}

        <Panel>
          <SectionLabel>Day</SectionLabel>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {days.map((d, i) => (
              <Chip
                key={d}
                label={dayLabel(d, i)}
                accessibilityLabel={formatCalendarDate(d, { year: true })}
                selected={date === d}
                onPress={() => setDate(d)}
              />
            ))}
          </ScrollView>
          <Muted>Times are in India time (IST).</Muted>
        </Panel>

        <Panel>
          <SectionLabel>
            {availability
              ? `Times · ${formatCalendarDate(date)}`
              : "Times"}
          </SectionLabel>
          {slotsLoading ? <ActivityIndicator color={colors.primary} /> : null}
          {slotsError ? (
            <>
              <ErrorText>{slotsError}</ErrorText>
              <Button
                label="Try again"
                variant="ghost"
                onPress={() => setSlotsVersion((v) => v + 1)}
              />
            </>
          ) : null}
          {!slotsLoading && !slotsError && !availability && placeCount > 0 ? (
            <Muted>Choose a location to see times.</Muted>
          ) : null}
          {availability && availability.slots.length === 0 ? (
            <>
              <Muted>No open times on this day. Try another day.</Muted>
              {!rescheduleId ? (
                <Button
                  label="Join waitlist for this day"
                  variant="ghost"
                  onPress={() => void joinWaitlist()}
                  loading={busy}
                />
              ) : null}
            </>
          ) : null}
          {availability && availability.slots.length > 0 ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {availability.slots.map((slot) => (
                <Chip
                  key={slot.startsAt}
                  label={formatIstTime(slot.startsAt)}
                  accessibilityLabel={formatIst(slot.startsAt)}
                  selected={selectedSlot === slot.startsAt}
                  onPress={() => setSelectedSlot(slot.startsAt)}
                />
              ))}
            </View>
          ) : null}
          {availability?.feePaise ? (
            <Muted>{`Consultation fee ₹${(availability.feePaise / 100).toFixed(0)}`}</Muted>
          ) : null}
        </Panel>

        {!rescheduleId && selectedSlot && needsPayment && paymentsUp && payMode === "ONLINE_OR_IN_HAND" ? (
          <Panel>
            <SectionLabel>How would you like to pay?</SectionLabel>
            <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
              <Chip
                label="Pay online now"
                selected={payChoice === "online"}
                onPress={() => setPayChoice("online")}
              />
              <Chip
                label={modality === "TELEMEDICINE" ? "Pay the doctor directly" : "Pay at the clinic"}
                selected={payChoice === "in_hand"}
                onPress={() => setPayChoice("in_hand")}
              />
            </View>
            <Muted>
              {payChoice === "online"
                ? "UPI, card or net banking. Refunds follow the cancellation policy."
                : "Pay when you see the doctor."}
            </Muted>
          </Panel>
        ) : null}

        {!rescheduleId && selectedSlot && slug && payOnline ? (
          <OffersBox
            target={{ kind: "appointment", doctorSlug: slug, feePaise: slotFeePaise }}
            onChange={setOffer}
          />
        ) : null}

        <ErrorText>{error}</ErrorText>
        {message ? <Text style={{ color: colors.primary }}>{message}</Text> : null}
        {heldId && error ? (
          <Button
            label="Go to My visits"
            variant="ghost"
            onPress={() => router.replace("/(app)/appointments")}
          />
        ) : (
          <Button
            label={
              rescheduleId
                ? "Confirm new time"
                : selectedSlot
                  ? `Book ${formatIst(selectedSlot)}`
                  : "Choose a time"
            }
            onPress={() => void book()}
            loading={busy}
            disabled={!selectedSlot}
          />
        )}
      </ScrollView>
    </Screen>
  );
}
