import { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import type { DoctorPlaceDto, DoctorSearchResult } from "@docbook/api-client";
import { ApiClientError } from "@docbook/api-client";
import {
  Button,
  ErrorText,
  Muted,
  Panel,
  Title,
} from "@/components/ui";
import { api } from "@/lib/api";
import { loginHref } from "@/lib/return-path";
import { useSession } from "@/lib/session";
import { rupees } from "@/lib/format";
import { colors, hueFor, hues, radius, shadow, spacing, type } from "@/lib/theme";

export default function DoctorProfileScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { me } = useSession();
  const [doctor, setDoctor] = useState<
    (DoctorSearchResult & { bio?: string | null; places?: DoctorPlaceDto[] }) | null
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

  const places = doctor?.places ?? [];
  const book = (place?: DoctorPlaceDto) => {
    if (!doctor) return;
    const qs = place ? `?${place.kind === "chamber" ? "locationId" : "associationId"}=${encodeURIComponent(place.id)}` : "";
    const target = `/book/${encodeURIComponent(doctor.slug)}${qs}`;
    router.push(me ? target : loginHref(target));
  };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: spacing.screen, gap: spacing.lg, paddingBottom: spacing.xxl }}>
      {doctor ? null : <Title>Doctor</Title>}
      <ErrorText>{error}</ErrorText>
      {doctor ? (
        <Panel>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
            <View
              style={[
                {
                  width: 64,
                  height: 64,
                  borderRadius: 32,
                  backgroundColor: hues[hueFor(doctor.slug)].soft,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 3,
                  borderColor: colors.panel,
                },
                shadow.card,
              ]}
            >
              <Text style={[type.title, { color: hues[hueFor(doctor.slug)].ink }]}>{initials(doctor.displayName)}</Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text accessibilityRole="header" style={[type.title, { color: colors.ink }]}>
                {doctor.displayName ?? "Doctor"}
              </Text>
              <Text style={[type.footnote, { color: colors.muted }]}>
                {doctor.specialities.map((s) => s.name).join(", ") || "General practice"}
              </Text>
              {doctor.consultsDone ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <Ionicons name="checkmark-circle-outline" size={14} color={hues.lavender.ink} />
                  <Text style={[type.caption, { color: colors.muted }]}>{doctor.consultsDone} consults</Text>
                </View>
              ) : null}
            </View>
          </View>
          {doctor.bio ? <Muted>{doctor.bio}</Muted> : null}
          {!me ? <Muted>Sign in to book. It's free for patients.</Muted> : null}
          <Button label={me ? "Book appointment" : "Sign in to book"} onPress={() => book()} />
        </Panel>
      ) : null}

      {places.length ? (
        <View style={{ gap: spacing.md }}>
          <Text accessibilityRole="header" style={[type.title, { color: colors.ink }]}>
            Where to visit{places.length > 1 ? ` · ${places.length} places` : ""}
          </Text>
          {places.map((p) => (
            <PlaceCard key={`${p.kind}-${p.id}`} place={p} onBook={() => book(p)} />
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

/** One chamber or clinic: where it is, when the doctor is there, and how to book it. */
function PlaceCard({ place: p, onBook }: { place: DoctorPlaceDto; onBook: () => void }) {
  const hue = p.kind === "chamber" ? hues.teal : hues.sky;
  return (
    <View style={{ flexDirection: "row", gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.panel }}>
      <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: hue.soft, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name={p.kind === "chamber" ? "home-outline" : "business-outline"} size={20} color={hue.ink} />
      </View>
      <View style={{ flex: 1, gap: spacing.xs }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: spacing.sm }}>
          <Text style={[type.headline, { color: colors.ink, flexShrink: 1 }]}>{p.clinic?.name ?? p.name}</Text>
          <View style={{ paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: hue.soft }}>
            <Text style={[type.caption, { color: hue.ink }]}>{p.kind === "chamber" ? "Own chamber" : "Clinic"}</Text>
          </View>
        </View>
        {p.clinic && p.name !== p.clinic.name ? <Text style={[type.footnote, { color: colors.muted }]}>{p.name}</Text> : null}
        <Text style={[type.footnote, { color: colors.muted }]}>
          {p.addressLine1}
          {p.addressLine2 ? `, ${p.addressLine2}` : ""}, {p.city}, {p.state} {p.pinCode}
        </Text>
        {p.hours ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Ionicons name="time-outline" size={14} color={hues.amber.ink} />
            <Text style={[type.footnote, { color: colors.ink }]}>{p.hours}</Text>
          </View>
        ) : null}
        {p.feePaise != null ? <Text style={[type.footnote, { color: colors.muted }]}>Fee {rupees(p.feePaise)}</Text> : null}
        <View style={{ flexDirection: "row", gap: spacing.lg, marginTop: spacing.xs }}>
          {p.bookable ? (
            <Pressable onPress={onBook} accessibilityRole="button" hitSlop={8}>
              <Text style={[type.subhead, { color: colors.primaryInk, fontWeight: "600" }]}>Book here</Text>
            </Pressable>
          ) : null}
          {p.mapsUrl ? (
            <Pressable onPress={() => void Linking.openURL(p.mapsUrl!)} accessibilityRole="link" hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Ionicons name="navigate-outline" size={15} color={colors.primaryInk} />
              <Text style={[type.subhead, { color: colors.primaryInk, fontWeight: "600" }]}>Directions</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function initials(name: string | null) {
  return (name ?? "Dr")
    .replace(/^dr\.?\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}
