import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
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
import { API_BASE_URL } from "@/lib/config";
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
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [contexts, setContexts] = useState<BookingContexts | null>(null);
  const [family, setFamily] = useState<FamilyMemberDto[]>([]);
  const [date, setDate] = useState(tomorrowIsoDate());
  const [locationId, setLocationId] = useState<string | null>(null);
  const [associationId, setAssociationId] = useState<string | null>(null);
  const [familyMemberId, setFamilyMemberId] = useState<string | undefined>();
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
        const primary =
          ctx.locations.find((l) => l.isPrimary) ?? ctx.locations[0];
        if (primary) {
          setLocationId(primary.id);
          setAssociationId(null);
        } else if (ctx.associations[0]) {
          setAssociationId(ctx.associations[0].id);
          setLocationId(null);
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
  }, [slug]);

  const canLoadSlots = useMemo(
    () => Boolean(slug && date && (locationId || associationId)),
    [slug, date, locationId, associationId],
  );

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

  async function book() {
    if (!slug || !selectedSlot || !availability) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const hold = await api.createHold({
        doctorSlug: slug,
        startsAt: selectedSlot,
        idempotencyKey: `mobile_${slug}_${selectedSlot}_${Date.now()}`,
        ...(locationId ? { practiceLocationId: locationId } : {}),
        ...(associationId ? { associationId } : {}),
        ...(familyMemberId ? { familyMemberId } : {}),
      });
      const confirmed = await api.confirmHold(hold.id);

      const fee = confirmed.feePaise ?? availability.feePaise;
      const needsPay =
        Boolean(fee && fee > 0) &&
        confirmed.paymentStatus &&
        confirmed.paymentStatus !== "NOT_REQUIRED" &&
        confirmed.paymentStatus !== "PAID";

      if (needsPay) {
        const checkout = await api.checkoutAppointment({
          appointmentId: confirmed.id,
          idempotencyKey: `pay_${confirmed.id}_${Date.now()}`,
        });
        if (checkout.order.provider === "sandbox") {
          await api.simulatePaymentCapture(checkout.payment.id);
          setMessage(
            `Booked & paid (sandbox) for ${formatIst(confirmed.startsAt)}`,
          );
        } else {
          const payUrl = `${API_BASE_URL}/pay/${encodeURIComponent(checkout.payment.id)}`;
          await WebBrowser.openBrowserAsync(payUrl);
          setMessage(
            `Booked for ${formatIst(confirmed.startsAt)}. Complete Razorpay checkout in the browser.`,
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
      <Title>Book visit</Title>
      <Muted>
        Hold + confirm; paid slots open Razorpay (sandbox simulates capture).
      </Muted>
      <ErrorText>{error}</ErrorText>
      {message ? <Text style={{ color: colors.primary }}>{message}</Text> : null}
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 48 }}>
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

        {family.length > 0 ? (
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
              <Muted>No open slots for this date.</Muted>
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
              label="Confirm booking"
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
