import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, Text } from "react-native";
import { useFocusEffect } from "expo-router";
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
import {
  appointmentNeedsPayment,
  payForAppointment,
  paymentLabel,
} from "@/lib/payments";
import { colors } from "@/lib/theme";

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

function canCancel(status: string) {
  return (
    status === "HELD" ||
    status === "CONFIRMED" ||
    status === "PENDING_CONFIRMATION"
  );
}

export default function AppointmentsScreen() {
  const [rows, setRows] = useState<AppointmentDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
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
      const result = await payForAppointment(row.id);
      if (result.mode === "sandbox" || result.mode === "already_paid") {
        setMessage("Payment complete.");
      } else {
        setMessage("If you finished Razorpay, pull to refresh. Otherwise tap Pay again.");
      }
      await load();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Payment failed.",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <Title>My visits</Title>
      <Muted>Upcoming and past bookings. Pay pending fees here.</Muted>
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
          return (
            <Panel key={row.id}>
              <Text style={{ fontWeight: "600", color: colors.ink }}>
                {row.doctor?.displayName ?? "Doctor"} · {row.status}
              </Text>
              <Text style={{ color: colors.muted }}>
                {formatIst(row.startsAt)}
              </Text>
              <Muted>
                {paymentLabel(row.paymentStatus)}
                {fee ? ` · ${fee}` : ""}
              </Muted>
              {unpaid ? (
                <Button
                  label="Pay now"
                  onPress={() => void pay(row)}
                  loading={busyId === row.id}
                  disabled={busyId != null && busyId !== row.id}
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
