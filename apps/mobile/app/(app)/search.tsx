import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { DoctorSearchResult } from "@docbook/api-client";
import { ApiClientError } from "@docbook/api-client";
import { Button, ChipRow, ErrorText, IconTile, Notice } from "@/components/ui";
import { api } from "@/lib/api";
import { dayChipLabel, formatIstTime, istYmdOf, rupees } from "@/lib/format";
import { colors, hueFor, hues, radius, shadow, spacing, type, type Hue } from "@/lib/theme";

type IconName = keyof typeof Ionicons.glyphMap;

/** Plain-language needs that map to a search, each with its own colour. */
const NEEDS: Array<{ label: string; q: string; icon: IconName; hue: Hue }> = [
  { label: "Fever, cold, cough", q: "general physician", icon: "thermometer-outline", hue: "teal" },
  { label: "Child health", q: "paediatrics", icon: "happy-outline", hue: "sky" },
  { label: "Tooth pain", q: "dentist", icon: "medical-outline", hue: "lavender" },
  { label: "Skin and hair", q: "dermatology", icon: "sparkles-outline", hue: "peach" },
  { label: "Women's health", q: "gynaecology", icon: "female-outline", hue: "rose" },
  { label: "Bones and joints", q: "orthopaedics", icon: "body-outline", hue: "amber" },
  { label: "Heart and BP", q: "cardiology", icon: "heart-outline", hue: "rose" },
  { label: "Eyes", q: "ophthalmology", icon: "eye-outline", hue: "mint" },
];

function initials(name: string | null) {
  return (name ?? "Dr")
    .replace(/^dr\.?\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

/** Doctor row as in the reference: avatar, name, speciality, facts, round actions on the right. */
function DoctorCard({ doctor }: { doctor: DoctorSearchResult }) {
  const hue = hues[hueFor(doctor.slug)];
  const specs = doctor.specialities.slice(0, 2).map((s) => s.name).join(", ");
  const next = doctor.nextAvailableAt;
  return (
    <View
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.md,
          backgroundColor: colors.panel,
          borderRadius: radius.lg,
          padding: spacing.md + 2,
        },
        shadow.card,
      ]}
    >
      {/* The card body opens the profile; the round buttons sit beside it (no button inside a button). */}
      <Pressable
        onPress={() => router.push(`/doctor/${doctor.slug}`)}
        accessibilityRole="button"
        accessibilityLabel={`${doctor.displayName ?? "Doctor"}, ${specs}`}
        style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.md, opacity: pressed ? 0.7 : 1 })}
      >
      <View style={{ width: 56, height: 56, borderRadius: 18, backgroundColor: hue.soft, alignItems: "center", justifyContent: "center" }}>
        <Text style={[type.headline, { color: hue.ink }]}>{initials(doctor.displayName)}</Text>
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={[type.headline, { color: colors.ink }]} numberOfLines={1}>
          {doctor.displayName ?? "Doctor"}
        </Text>
        {specs ? (
          <Text style={[type.footnote, { color: colors.muted }]} numberOfLines={1}>
            {specs}
          </Text>
        ) : null}
        {doctor.primaryLocation?.city ? (
          <Meta
            icon="location-outline"
            hue="peach"
            text={`${doctor.primaryLocation.city}${(doctor.placeCount ?? 0) > 1 ? ` · ${doctor.placeCount} places` : ""}${
              doctor.consultationFeePaise != null ? ` · ${rupees(doctor.consultationFeePaise)}` : ""
            }`}
          />
        ) : doctor.consultationFeePaise != null ? (
          <Meta icon="wallet-outline" hue="mint" text={rupees(doctor.consultationFeePaise)} />
        ) : null}
        {next ? <Meta icon="time-outline" hue="sky" text={`Next: ${dayChipLabel(istYmdOf(next))}, ${formatIstTime(next)}`} /> : null}
        {doctor.consultsDone ? <Meta icon="checkmark-circle-outline" hue="lavender" text={`${doctor.consultsDone} consults`} /> : null}
      </View>
      </Pressable>
      <View style={{ gap: spacing.sm }}>
        <RoundAction icon="calendar" label="Book a visit" solid onPress={() => router.push(`/book/${doctor.slug}`)} />
        <RoundAction icon="person-outline" label="View profile" onPress={() => router.push(`/doctor/${doctor.slug}`)} />
      </View>
    </View>
  );
}

function RoundAction({ icon, label, solid, onPress }: { icon: IconName; label: string; solid?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => ({
        width: 38,
        height: 38,
        borderRadius: 19,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: solid ? (pressed ? colors.primaryPressed : colors.primary) : pressed ? colors.primarySoft : colors.mint,
      })}
    >
      <Ionicons name={icon} size={18} color={solid ? colors.onPrimary : colors.primaryInk} />
    </Pressable>
  );
}

function Meta({ icon, hue, text }: { icon: IconName; hue: Hue; text: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <Ionicons name={icon} size={14} color={hues[hue].ink} />
      <Text style={[type.footnote, { color: colors.muted, flexShrink: 1 }]} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

/** Find care: one search box, a city, and plain-language needs to start from. */
export default function SearchScreen() {
  const params = useLocalSearchParams<{ q?: string; city?: string }>();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState(typeof params.q === "string" ? params.q : "");
  const [city, setCity] = useState(typeof params.city === "string" ? params.city : "");
  const [results, setResults] = useState<DoctorSearchResult[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const search = useCallback(
    async (term = q, place = city) => {
      setBusy(true);
      setError(null);
      try {
        const res = await api.searchDoctors({ q: term.trim() || undefined, city: place.trim() || undefined, limit: 20 });
        setResults(res.results);
      } catch (err) {
        setError(err instanceof ApiClientError ? err.message : "Search failed. Pull to try again.");
      } finally {
        setBusy(false);
      }
    },
    [q, city],
  );

  // Opened from a home tile with a need already chosen.
  useEffect(() => {
    const term = typeof params.q === "string" ? params.q : "";
    const place = typeof params.city === "string" ? params.city : "";
    if (term || place) {
      setQ(term);
      setCity(place);
      void search(term, place);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.q, params.city]);

  const pick = (need: (typeof NEEDS)[number]) => {
    setQ(need.q);
    void search(need.q);
  };

  return (
    <ScrollView
      style={{ flex: 1 }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: spacing.screen, paddingTop: insets.top + spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl + spacing.sm }}
    >
      <Text accessibilityRole="header" style={[type.largeTitle, { color: colors.ink }]}>
        Find care
      </Text>

      <View style={[{ backgroundColor: colors.panel, borderRadius: radius.lg, overflow: "hidden" }, shadow.card]}>
        <SearchInput icon="search" hue="teal" placeholder="Doctor, speciality or symptom" value={q} onChangeText={setQ} onSubmit={() => void search()} />
        <View style={{ height: 1, backgroundColor: colors.border, marginLeft: 48 }} />
        <SearchInput icon="location-outline" hue="peach" placeholder="City (optional)" value={city} onChangeText={setCity} onSubmit={() => void search()} />
      </View>
      <Button label="Search" onPress={() => void search()} loading={busy} />
      <ErrorText>{error}</ErrorText>

      {results === null ? (
        <View style={{ gap: spacing.sm }}>
          <Text style={[type.headline, { color: colors.ink }]}>Start from what you need</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            {NEEDS.map((n) => (
              <Pressable
                key={n.label}
                onPress={() => pick(n)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  {
                    flexBasis: "47%",
                    flexGrow: 1,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: spacing.sm + 2,
                    backgroundColor: pressed ? hues[n.hue].soft : colors.panel,
                    borderRadius: radius.lg,
                    padding: spacing.md,
                    minHeight: 60,
                  },
                  shadow.card,
                ]}
              >
                <IconTile icon={n.icon} tone={n.hue} size={38} />
                <Text style={[type.subhead, { color: colors.ink, flex: 1 }]} numberOfLines={2}>
                  {n.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : results.length === 0 ? (
        <Notice tone="amber" icon="search-outline">
          No doctors match yet. Try a speciality such as &quot;dentist&quot;, or leave the city empty.
        </Notice>
      ) : (
        <View style={{ gap: spacing.md }}>
          <ChipRow
            options={[{ value: "", label: "All" }, ...NEEDS.map((n) => ({ value: n.q, label: n.label }))]}
            value={NEEDS.some((n) => n.q === q.trim()) ? q.trim() : ""}
            onChange={(v) => {
              setQ(v);
              void search(v);
            }}
          />
          <Text style={[type.footnote, { color: colors.muted }]}>
            {results.length} {results.length === 1 ? "doctor" : "doctors"}
          </Text>
          {results.map((d) => (
            <DoctorCard key={d.id} doctor={d} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function SearchInput({
  icon,
  hue,
  placeholder,
  value,
  onChangeText,
  onSubmit,
}: {
  icon: IconName;
  hue: Hue;
  placeholder: string;
  value: string;
  onChangeText: (v: string) => void;
  onSubmit: () => void;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.md, minHeight: 52 }}>
      <Ionicons name={icon} size={18} color={hues[hue].ink} />
      <TextInput
        style={[type.body, { flex: 1, color: colors.ink, paddingVertical: spacing.md }]}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        value={value}
        onChangeText={onChangeText}
        returnKeyType="search"
        onSubmitEditing={onSubmit}
        accessibilityLabel={placeholder}
      />
    </View>
  );
}
