import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { ApiClientError, type DoseSlotItem } from "@docbook/api-client";
import { Button, ErrorText, Muted, Panel, Screen, Title } from "@/components/ui";
import { api } from "@/lib/api";
import { API_BASE_URL } from "@/lib/config";
import { colors } from "@/lib/theme";

const LABEL: Record<DoseSlotItem["status"], string> = {
  taken: "Taken",
  skipped: "Skipped",
  due: "Due now",
  upcoming: "Later today",
  missed: "Missed",
};

export default function MedicinesScreen() {
  const [today, setToday] = useState<DoseSlotItem[]>([]);
  const [adherence, setAdherence] = useState<number | null>(null);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await api.medicineDashboard();
      setToday(r.today);
      setAdherence(r.adherence7d);
      setCount(r.reminders.filter((x) => x.active).length);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not load medicines.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function mark(d: DoseSlotItem, status: "taken" | "skipped" | "undo") {
    const id = `${d.reminderId}:${d.time}`;
    setBusy(id);
    try {
      await api.logDose({ reminderId: d.reminderId, slot: d.time, status });
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not save.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen>
      <ScrollView refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} />} contentContainerStyle={{ gap: 12 }}>
        <Title>Today's medicines</Title>
        <Muted>
          {count} active reminder{count === 1 ? "" : "s"}
          {adherence != null ? ` · ${adherence}% taken this week` : ""}
        </Muted>
        {error ? <ErrorText>{error}</ErrorText> : null}
        {today.map((d) => {
          const id = `${d.reminderId}:${d.time}`;
          const done = d.status === "taken" || d.status === "skipped";
          return (
            <Panel key={id} style={{ gap: 6 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={{ color: colors.primary, fontWeight: "800", width: 52 }}>{d.time}</Text>
                <Text style={{ color: colors.ink, fontWeight: "700", flex: 1 }}>{d.medicineName}</Text>
                <Text style={{ color: d.status === "due" ? colors.primary : colors.muted, fontSize: 12, fontWeight: "600" }}>
                  {LABEL[d.status]}
                </Text>
              </View>
              {d.dosage || d.instructions ? (
                <Muted>{[d.dosage, d.instructions].filter(Boolean).join(" · ")}</Muted>
              ) : null}
              {done ? (
                <Button label="Undo" variant="ghost" disabled={busy === id} onPress={() => void mark(d, "undo")} />
              ) : (
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Button label="Mark taken" disabled={busy === id} onPress={() => void mark(d, "taken")} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Button label="Skip" variant="ghost" disabled={busy === id} onPress={() => void mark(d, "skipped")} />
                  </View>
                </View>
              )}
            </Panel>
          );
        })}
        {!loading && !today.length && !error ? (
          <Panel>
            <Muted>No doses today. Add reminders from a prescription with "Remind me".</Muted>
            <Button
              label="Manage reminders on the web"
              variant="ghost"
              onPress={() => void WebBrowser.openBrowserAsync(`${API_BASE_URL}/patient/medicines`)}
            />
          </Panel>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
