import { useState } from "react";
import { Pressable, ScrollView, Text } from "react-native";
import { router } from "expo-router";
import type { DoctorSearchResult } from "@docbook/api-client";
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
import { colors } from "@/lib/theme";

export default function SearchScreen() {
  const [q, setQ] = useState("");
  const [city, setCity] = useState("");
  const [results, setResults] = useState<DoctorSearchResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function search() {
    setBusy(true);
    setError(null);
    try {
      const res = await api.searchDoctors({
        q: q.trim() || undefined,
        city: city.trim() || undefined,
        limit: 20,
      });
      setResults(res.results);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Search failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <Title>Find care</Title>
      <Muted>Search approved doctors via the shared discovery API.</Muted>
      <Field placeholder="Name or keyword" value={q} onChangeText={setQ} />
      <Field placeholder="City" value={city} onChangeText={setCity} />
      <Button label="Search" onPress={() => void search()} loading={busy} />
      <ErrorText>{error}</ErrorText>
      <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 40 }}>
        {results.map((doctor) => (
          <Pressable
            key={doctor.id}
            onPress={() => router.push(`/doctor/${doctor.slug}`)}
          >
            <Panel>
              <Text style={{ fontSize: 18, fontWeight: "600", color: colors.ink }}>
                {doctor.displayName ?? "Doctor"}
              </Text>
              <Text style={{ color: colors.muted }}>
                {doctor.specialities.map((s) => s.name).join(", ") || "—"}
                {doctor.primaryLocation?.city
                  ? ` · ${doctor.primaryLocation.city}`
                  : ""}
              </Text>
              <Button
                label="View & book"
                variant="ghost"
                onPress={() => router.push(`/doctor/${doctor.slug}`)}
              />
            </Panel>
          </Pressable>
        ))}
      </ScrollView>
    </Screen>
  );
}
