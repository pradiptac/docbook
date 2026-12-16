import { useEffect, useState } from "react";
import { Text } from "react-native";
import { Redirect, router } from "expo-router";
import type { DoctorMeDto } from "@docbook/api-client";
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
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

export default function DoctorHomeScreen() {
  const { roles } = useSession();
  const isDoctor = roles.includes("DOCTOR");
  const [doctor, setDoctor] = useState<DoctorMeDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isDoctor) return;
    let cancelled = false;
    (async () => {
      try {
        const me = await api.getDoctorMe();
        if (!cancelled) setDoctor(me);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiClientError
              ? err.message
              : "Could not load doctor profile.",
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isDoctor]);

  if (!isDoctor) {
    return <Redirect href="/(app)" />;
  }

  return (
    <Screen>
      <Title>Doctor</Title>
      <Muted>Lightweight mobile view of your practice schedule.</Muted>
      <ErrorText>{error}</ErrorText>
      {doctor ? (
        <Panel>
          <Text style={{ fontWeight: "600", color: colors.ink }}>
            {doctor.displayName}
          </Text>
          <Text style={{ color: colors.muted }}>
            /{doctor.slug} · {doctor.verificationStatus}
          </Text>
          <Button
            label="My schedule"
            onPress={() => router.push("/(app)/doctor-appointments")}
          />
          <Muted>
            Full onboarding, availability editing, and subscriptions remain on
            web.
          </Muted>
        </Panel>
      ) : null}
    </Screen>
  );
}
