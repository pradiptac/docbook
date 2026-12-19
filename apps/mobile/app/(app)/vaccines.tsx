import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { ApiClientError, type VaccineSubject } from "@docbook/api-client";
import { Button, ErrorText, Muted, Panel, Screen, Title } from "@/components/ui";
import { api } from "@/lib/api";
import { formatCalendarDate, istIsoDate } from "@/lib/format";
import { colors } from "@/lib/theme";

const STATE = { given: "Given", due: "Due now", overdue: "Overdue", upcoming: "Upcoming" } as const;

export default function VaccinesScreen() {
  const [subjects, setSubjects] = useState<VaccineSubject[]>([]);
  const [needDob, setNeedDob] = useState<{ key: string; name: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await api.vaccinePlans();
      setSubjects(r.subjects);
      setNeedDob(r.needDob);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not load vaccines.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function markToday(subjectKey: string, vaccineKey: string) {
    setBusy(`${subjectKey}:${vaccineKey}`);
    try {
      const r = await api.markVaccine({ subjectKey, vaccineKey, givenOn: istIsoDate() });
      setSubjects(r.subjects);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not save.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen>
      <ScrollView refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} />} contentContainerStyle={{ gap: 12 }}>
        <Title>Vaccines</Title>
        <Muted>Indian Academy of Pediatrics schedule. Your paediatrician has the final word.</Muted>
        {error ? <ErrorText>{error}</ErrorText> : null}
        {needDob.map((m) => (
          <Muted key={m.key}>Add a date of birth for {m.name} (Family) to see their schedule.</Muted>
        ))}
        {subjects.map((s) => {
          const now = s.items.filter((i) => i.state === "due" || i.state === "overdue");
          const next = s.items.find((i) => i.state === "upcoming");
          return (
            <Panel key={s.key} style={{ gap: 8 }}>
              <Text style={{ color: colors.ink, fontWeight: "800", fontSize: 16 }}>{s.name}</Text>
              <Muted>
                {s.age} · {s.counts.given} of {s.items.length} given
              </Muted>
              {now.map((i) => (
                <View key={i.key} style={{ gap: 4, borderTopColor: colors.border, borderTopWidth: 1, paddingTop: 8 }}>
                  <View style={{ flexDirection: "row" }}>
                    <Text style={{ color: colors.ink, fontWeight: "600", flex: 1 }}>{i.label}</Text>
                    <Text style={{ color: i.state === "due" ? colors.primary : "#b45309", fontSize: 12, fontWeight: "700" }}>
                      {STATE[i.state]}
                    </Text>
                  </View>
                  <Muted>Due {formatCalendarDate(i.dueOn, { weekday: false, year: true })}</Muted>
                  <Button label="Given today" variant="ghost" disabled={busy === `${s.key}:${i.key}`} onPress={() => void markToday(s.key, i.key)} />
                </View>
              ))}
              {!now.length && next ? <Muted>Next: {next.label} around {formatCalendarDate(next.dueOn, { weekday: false, year: true })}</Muted> : null}
            </Panel>
          );
        })}
        {!loading && !subjects.length && !needDob.length && !error ? (
          <Muted>Add a child with a date of birth under Family to see their schedule.</Muted>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
