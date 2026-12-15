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

export default function AppointmentsScreen() {
  const [rows, setRows] = useState<AppointmentDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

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
    setError(null);
    try {
      await api.cancelAppointment(id, "Cancelled from mobile");
      await load();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Cancel failed.",
      );
    }
  }

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <Title>My visits</Title>
      <Muted>Patient appointments from /api/v1/appointments/me.</Muted>
      <ErrorText>{error}</ErrorText>
      <ScrollView
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void load()} />
        }
        contentContainerStyle={{ gap: 10, paddingBottom: 40 }}
      >
        {rows.length === 0 ? <Muted>No appointments yet.</Muted> : null}
        {rows.map((row) => (
          <Panel key={row.id}>
            <Text style={{ fontWeight: "600", color: colors.ink }}>
              {row.doctor?.displayName ?? "Doctor"} · {row.status}
            </Text>
            <Text style={{ color: colors.muted }}>{formatIst(row.startsAt)}</Text>
            {row.status === "CONFIRMED" || row.status === "HELD" ? (
              <Button
                label="Cancel"
                variant="danger"
                onPress={() => void cancel(row.id)}
              />
            ) : null}
          </Panel>
        ))}
      </ScrollView>
    </Screen>
  );
}
