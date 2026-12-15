import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, Text } from "react-native";
import { Redirect, useFocusEffect } from "expo-router";
import type { AppointmentDto } from "@docbook/api-client";
import { ApiClientError } from "@docbook/api-client";
import {
  ErrorText,
  Muted,
  Panel,
  Screen,
  Title,
} from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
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

export default function DoctorAppointmentsScreen() {
  const { roles } = useSession();
  const isDoctor = roles.includes("DOCTOR");
  const [rows, setRows] = useState<AppointmentDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!isDoctor) return;
    setRefreshing(true);
    setError(null);
    try {
      setRows(await api.listDoctorAppointments());
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not load doctor appointments.",
      );
    } finally {
      setRefreshing(false);
    }
  }, [isDoctor]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!isDoctor) {
    return <Redirect href="/(app)" />;
  }

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <Title>Doctor visits</Title>
      <Muted>From /api/v1/doctors/me/appointments.</Muted>
      <ErrorText>{error}</ErrorText>
      <ScrollView
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void load()} />
        }
        contentContainerStyle={{ gap: 10, paddingBottom: 40 }}
      >
        {rows.length === 0 ? <Muted>No upcoming visits.</Muted> : null}
        {rows.map((row) => (
          <Panel key={row.id}>
            <Text style={{ fontWeight: "600", color: colors.ink }}>
              {row.status}
            </Text>
            <Text style={{ color: colors.muted }}>{formatIst(row.startsAt)}</Text>
          </Panel>
        ))}
      </ScrollView>
    </Screen>
  );
}
