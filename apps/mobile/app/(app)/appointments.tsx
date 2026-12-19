import { useCallback, useEffect, useState } from "react";
import { Linking, RefreshControl, ScrollView, Text } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import type { AppointmentDto } from "@docbook/api-client";
import { ApiClientError } from "@docbook/api-client";
import {
  Button,
  ErrorText,
  Muted,
  Panel,
  Screen,
  Title,
} from "@/components/ui";
import { api } from "@/lib/api";
import { formatIst, formatIstTime } from "@/lib/format";
import {
  appointmentNeedsPayment,
  isAwaitingPayment,
  payScreenHref,
  paymentLabel,
  startAppointmentPayment,
} from "@/lib/payments";
import { colors } from "@/lib/theme";

function canCancel(status: string) {
  return (
    status === "HELD" ||
    status === "CONFIRMED" ||
    status === "PENDING_CONFIRMATION"
  );
}

function canReschedule(status: string) {
  return status === "HELD" || status === "CONFIRMED";
}

function canJoinVideo(row: AppointmentDto) {
  return (
    row.modality === "TELEMEDICINE" &&
    (row.status === "CONFIRMED" ||
      row.status === "CHECKED_IN" ||
      row.status === "IN_CONSULTATION")
  );
}

const NOTICES: Record<string, string> = {
  booked: "Your visit is booked.",
  paid: "Payment received — your visit is confirmed.",
  rescheduled: "Your visit has moved to the new time.",
};

export default function AppointmentsScreen() {
  const { notice } = useLocalSearchParams<{ notice?: string }>();
  const [rows, setRows] = useState<AppointmentDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (typeof notice === "string" && NOTICES[notice]) {
      setMessage(NOTICES[notice]);
      router.setParams({ notice: undefined });
    }
  }, [notice]);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      setRows(await api.listMyAppointments());
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not load appointments.",
      );
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function cancel(id: string) {
    setBusyId(id);
    setError(null);
    setMessage(null);
    try {
      await api.cancelAppointment(id, "Cancelled from mobile");
      setMessage("Visit cancelled.");
      await load();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Cancel failed.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function pay(row: AppointmentDto) {
    setBusyId(row.id);
    setError(null);
    setMessage(null);
    try {
      const result = await startAppointmentPayment(row.id);
      if (result.mode === "razorpay") {
        router.push(payScreenHref(result.paymentId));
        return;
      }
      setMessage("Payment received — your visit is confirmed.");
      await load();
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? `Payment couldn't start: ${err.message}`
          : "Payment couldn't start. Check your connection and tap Pay now again.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function joinVideo(row: AppointmentDto) {
    setBusyId(row.id);
    setError(null);
    setMessage(null);
    try {
      const session = await api.joinVideo(row.id);
      const url = session.videoJoinUrl;
      if (!url) {
        setError("Video room is not ready yet. Try again shortly.");
        return;
      }
      const canOpen = await Linking.canOpenURL(url);
      if (!canOpen) {
        setError("Could not open the video link on this device.");
        return;
      }
      await Linking.openURL(url);
      setMessage("Opening video consult…");
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Could not join video.",
      );
    } finally {
      setBusyId(null);
    }
  }

  function openReschedule(row: AppointmentDto) {
    const slug = row.doctor?.slug;
    if (!slug) {
      setError("Missing doctor profile for reschedule.");
      return;
    }
    const qs = new URLSearchParams({ rescheduleId: row.id });
    if (row.practiceLocationId) qs.set("locationId", row.practiceLocationId);
    if (row.associationId) qs.set("associationId", row.associationId);
    if (row.modality === "TELEMEDICINE") qs.set("modality", "TELEMEDICINE");
    router.push(`/book/${encodeURIComponent(slug)}?${qs.toString()}`);
  }

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <Title>My visits</Title>
      <Muted>Upcoming and past bookings. Pay, join video, or reschedule here.</Muted>
      <Button
        label="Waitlist"
        variant="ghost"
        onPress={() => router.push("/(app)/waitlist")}
      />
      <ErrorText>{error}</ErrorText>
      {message ? (
        <Text style={{ color: colors.primary, marginBottom: 4 }}>{message}</Text>
      ) : null}
      <ScrollView
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void load()} />
        }
        contentContainerStyle={{ gap: 10, paddingBottom: 40 }}
      >
        {rows.length === 0 ? <Muted>No appointments yet.</Muted> : null}
        {rows.map((row) => {
          const unpaid = appointmentNeedsPayment(
            row.paymentStatus,
            row.feePaise,
          );
          const fee =
            row.feePaise != null
              ? `₹${(row.feePaise / 100).toFixed(0)}`
              : null;
          const modalityLabel =
            row.modality === "TELEMEDICINE" ? " · Video" : "";
          return (
            <Panel key={row.id}>
              <Text style={{ fontWeight: "600", color: colors.ink }}>
                {row.doctor?.displayName ?? "Doctor"} · {row.status}
                {modalityLabel}
              </Text>
              <Text style={{ color: colors.muted }}>
                {formatIst(row.startsAt)}
              </Text>
              <Muted>
                {paymentLabel(row.paymentStatus)}
                {fee ? ` · ${fee}` : ""}
              </Muted>
              {isAwaitingPayment(row) ? (
                <Text
                  style={{
                    color: colors.ink,
                    backgroundColor: colors.primarySoft,
                    borderRadius: 10,
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    fontSize: 14,
                  }}
                >
                  {row.expiresAt
                    ? `Finish payment by ${formatIstTime(row.expiresAt)} to keep this slot.`
                    : "Finish payment within 15 minutes to keep this slot."}
                </Text>
              ) : null}
              {canJoinVideo(row) ? (
                <Button
                  label="Join video"
                  onPress={() => void joinVideo(row)}
                  loading={busyId === row.id}
                  disabled={busyId != null && busyId !== row.id}
                />
              ) : null}
              {unpaid ? (
                <Button
                  label="Pay now"
                  onPress={() => void pay(row)}
                  loading={busyId === row.id}
                  disabled={busyId != null && busyId !== row.id}
                />
              ) : null}
              {canReschedule(row.status) && row.doctor?.slug ? (
                <Button
                  label="Reschedule"
                  variant="ghost"
                  onPress={() => openReschedule(row)}
                  disabled={busyId != null}
                />
              ) : null}
              {canCancel(row.status) ? (
                <Button
                  label="Cancel"
                  variant="danger"
                  onPress={() => void cancel(row.id)}
                  loading={busyId === row.id && !unpaid}
                  disabled={busyId != null && busyId !== row.id}
                />
              ) : null}
            </Panel>
          );
        })}
      </ScrollView>
    </Screen>
  );
}
