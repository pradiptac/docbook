import { useEffect, useState } from "react";
import { Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import type { DoctorSearchResult } from "@docbook/api-client";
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

export default function DoctorProfileScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [doctor, setDoctor] = useState<
    (DoctorSearchResult & { bio?: string | null }) | null
  >(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    (async () => {
      try {
        const row = await api.getDoctor(slug);
        if (!cancelled) setDoctor(row);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiClientError ? err.message : "Could not load doctor.",
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  return (
    <Screen>
      <Title>{doctor?.displayName ?? "Doctor"}</Title>
      <ErrorText>{error}</ErrorText>
      {doctor ? (
        <Panel>
          <Text style={{ color: colors.muted }}>
            {doctor.specialities.map((s) => s.name).join(", ") || "—"}
          </Text>
          {doctor.bio ? <Muted>{doctor.bio}</Muted> : null}
          <Button
            label="Book appointment"
            onPress={() => router.push(`/book/${doctor.slug}`)}
          />
        </Panel>
      ) : null}
    </Screen>
  );
}
