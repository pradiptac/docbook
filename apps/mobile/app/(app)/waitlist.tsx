import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, Text } from "react-native";
import { useFocusEffect } from "expo-router";
import type { WaitlistDto } from "@docbook/api-client";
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
import { formatCalendarDate } from "@/lib/format";
import { colors } from "@/lib/theme";

export default function WaitlistScreen() {
  const [rows, setRows] = useState<WaitlistDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      const res = await api.listMyWaitlist();
      setRows(res.results);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not load waitlist.",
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

  async function leave(id: string) {
    setBusyId(id);
    setError(null);
    setMessage(null);
    try {
      await api.leaveWaitlist(id);
      setMessage("Removed from waitlist.");
      await load();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Could not leave waitlist.",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <Title>Waitlist</Title>
      <Muted>
        Join from booking when a day has no open slots. We notify you if one
        frees up.
      </Muted>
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
        {rows.length === 0 ? <Muted>No waitlist entries.</Muted> : null}
        {rows.map((row) => (
          <Panel key={row.id}>
            <Text style={{ fontWeight: "600", color: colors.ink }}>
              {row.doctor.displayName ?? row.doctor.slug}
            </Text>
            <Muted>
              Preferred date {formatCalendarDate(row.preferredDate)}
              {row.notifiedAt ? " · Notified" : " · Waiting"}
            </Muted>
            <Button
              label="Leave waitlist"
              variant="danger"
              onPress={() => void leave(row.id)}
              loading={busyId === row.id}
              disabled={busyId != null && busyId !== row.id}
            />
          </Panel>
        ))}
      </ScrollView>
    </Screen>
  );
}
