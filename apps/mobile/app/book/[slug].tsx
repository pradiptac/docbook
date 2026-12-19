import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import type {
  AvailabilityResponse,
  BookingContexts,
  FamilyMemberDto,
} from "@docbook/api-client";
import { ApiClientError } from "@docbook/api-client";
import {
  Button,
  ErrorText,
  Field,
  Muted,
  Panel,
  Screen,
  Title,
} from "@/components/ui";
import { api } from "@/lib/api";
import {
  appointmentNeedsPayment,
  payForAppointment,
} from "@/lib/payments";
import { colors } from "@/lib/theme";

function tomorrowIsoDate() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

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

  const [contexts, setContexts] = useState<BookingContexts | null>(null);
  const [family, setFamily] = useState<FamilyMemberDto[]>([]);
  const [date, setDate] = useState(tomorrowIsoDate());
  const [locationId, setLocationId] = useState<string | null>(null);
  const [associationId, setAssociationId] = useState<string | null>(null);
  const [familyMemberId, setFamilyMemberId] = useState<string | undefined>();
  const [modality, setModality] = useState<"IN_PERSON" | "TELEMEDICINE">(
    "IN_PERSON",
  );
  const [availability, setAvailability] = useState<AvailabilityResponse | null>(
    null,
  );
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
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
  }, [slug, params.locationId, params.associationId, params.modality]);

  const canLoadSlots = useMemo(
    () => Boolean(slug && date && (locationId || associationId)),
    [slug, date, locationId, associationId],
  );

  const offersTelemedicine = Boolean(contexts?.doctor?.offersTelemedicine);

  async function loadSlots() {
    if (!slug || !canLoadSlots) return;
    setBusy(true);
    setError(null);
    setSelectedSlot(null);
    try {
      const res = await api.getAvailability(slug, {
        date,
        locationId,
        associationId,
      });
      setAvailability(res);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not load availability.",
      );
    } finally {
      setBusy(false);
    }
  }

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
      setMessage("Added to waitlist. We will notify you if a slot opens.");
      router.push("/(app)/waitlist");
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Waitlist join failed.",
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
        setMessage(`Rescheduled to ${formatIst(selectedSlot)}`);
        router.replace("/(app)/appointments");
        return;
      }

      const hold = await api.createHold({
        doctorSlug: slug,
        startsAt: selectedSlot,
        idempotencyKey: `mobile_${slug}_${selectedSlot}_${Date.now()}`,
        modality,
        ...(locationId ? { practiceLocationId: locationId } : {}),
        ...(associationId ? { associationId } : {}),
        ...(familyMemberId ? { familyMemberId } : {}),
      });
      const fee = hold.feePaise ?? availability.feePaise;
      const needsPay = appointmentNeedsPayment(hold.paymentStatus, fee);
      // Online-fee visits are confirmed by the payment itself, not before it.
      const confirmed = needsPay ? hold : await api.confirmHold(hold.id);

      if (needsPay) {
        const result = await payForAppointment(confirmed.id);
        if (result.mode === "sandbox" || result.mode === "already_paid") {
          setMessage(
            `Booked & paid for ${formatIst(confirmed.startsAt)}`,
          );
        } else {
          setMessage(
            `Visit held for ${formatIst(confirmed.startsAt)}. Finish payment within 15 minutes (Pay now on My visits) to keep this slot.`,
          );
        }
      } else {
        setMessage(`Booked for ${formatIst(confirmed.startsAt)}`);
      }
      router.replace("/(app)/appointments");
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Booking failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <Title>{rescheduleId ? "Reschedule visit" : "Book visit"}</Title>
      <Muted>
        {rescheduleId
          ? "Pick a new slot. Your previous visit will move to the new time."
          : "Confirm a slot. Fees open Razorpay; unfinished payments stay on My visits as Pay now."}
      </Muted>
      <ErrorText>{error}</ErrorText>
      {message ? <Text style={{ color: colors.primary }}>{message}</Text> : null}
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 48 }}>
        {offersTelemedicine && !rescheduleId ? (
          <Panel>
            <Text style={{ fontWeight: "600", color: colors.ink }}>
              Visit type
            </Text>
            <Pressable onPress={() => setModality("IN_PERSON")}>
              <Text
                style={{
                  color:
                    modality === "IN_PERSON" ? colors.primary : colors.muted,
                  fontWeight: modality === "IN_PERSON" ? "700" : "400",
                }}
              >
                In person
              </Text>
            </Pressable>
            <Pressable onPress={() => setModality("TELEMEDICINE")}>
              <Text
                style={{
                  color:
                    modality === "TELEMEDICINE"
                      ? colors.primary
                      : colors.muted,
                  fontWeight: modality === "TELEMEDICINE" ? "700" : "400",
                }}
              >
                Video consult
              </Text>
            </Pressable>
          </Panel>
        ) : null}

        <Panel>
          <Text style={{ fontWeight: "600", color: colors.ink }}>Location</Text>
          {contexts?.locations.map((loc) => (
            <Pressable
              key={loc.id}
              onPress={() => {
                setLocationId(loc.id);
                setAssociationId(null);
              }}
            >
              <Text
                style={{
                  color:
                    locationId === loc.id ? colors.primary : colors.muted,
                  fontWeight: locationId === loc.id ? "700" : "400",
                }}
              >
                {loc.name} · {loc.city}
              </Text>
            </Pressable>
          ))}
          {contexts?.associations.map((assoc) => (
            <Pressable
              key={assoc.id}
              onPress={() => {
                setAssociationId(assoc.id);
                setLocationId(null);
              }}
            >
              <Text
                style={{
                  color:
                    associationId === assoc.id ? colors.primary : colors.muted,
                  fontWeight: associationId === assoc.id ? "700" : "400",
                }}
              >
                {assoc.clinicName} · {assoc.branch.name}
              </Text>
            </Pressable>
          ))}
        </Panel>

        {family.length > 0 && !rescheduleId ? (
          <Panel>
            <Text style={{ fontWeight: "600", color: colors.ink }}>
              Patient
            </Text>
            <Pressable onPress={() => setFamilyMemberId(undefined)}>
              <Text
                style={{
                  color: !familyMemberId ? colors.primary : colors.muted,
                  fontWeight: !familyMemberId ? "700" : "400",
                }}
              >
                Myself
              </Text>
            </Pressable>
            {family.map((m) => (
              <Pressable key={m.id} onPress={() => setFamilyMemberId(m.id)}>
                <Text
                  style={{
                    color:
                      familyMemberId === m.id ? colors.primary : colors.muted,
                    fontWeight: familyMemberId === m.id ? "700" : "400",
                  }}
                >
                  {m.fullName} ({m.relationship})
                </Text>
              </Pressable>
            ))}
          </Panel>
        ) : null}

        <Panel>
          <Text style={{ fontWeight: "600", color: colors.ink }}>
            Date (YYYY-MM-DD, IST calendar)
          </Text>
          <Field value={date} onChangeText={setDate} autoCapitalize="none" />
          <Button
            label="Load slots"
            variant="ghost"
            onPress={() => void loadSlots()}
            loading={busy}
            disabled={!canLoadSlots}
          />
        </Panel>

        {availability ? (
          <Panel>
            <Text style={{ fontWeight: "600", color: colors.ink }}>
              Slots ({availability.slots.length})
            </Text>
            {availability.slots.length === 0 ? (
              <>
                <Muted>No open slots for this date.</Muted>
                {!rescheduleId ? (
                  <Button
                    label="Join waitlist"
                    variant="ghost"
                    onPress={() => void joinWaitlist()}
                    loading={busy}
                  />
                ) : null}
              </>
            ) : (
              availability.slots.map((slot) => (
                <Pressable
                  key={slot.startsAt}
                  onPress={() => setSelectedSlot(slot.startsAt)}
                >
                  <Text
                    style={{
                      color:
                        selectedSlot === slot.startsAt
                          ? colors.primary
                          : colors.ink,
                      fontWeight:
                        selectedSlot === slot.startsAt ? "700" : "400",
                      paddingVertical: 4,
                    }}
                  >
                    {formatIst(slot.startsAt)}
                  </Text>
                </Pressable>
              ))
            )}
            <Button
              label={rescheduleId ? "Confirm reschedule" : "Confirm booking"}
              onPress={() => void book()}
              loading={busy}
              disabled={!selectedSlot}
            />
          </Panel>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
