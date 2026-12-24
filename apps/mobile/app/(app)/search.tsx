import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { DoctorSearchResult } from "@docbook/api-client";
import { ApiClientError } from "@docbook/api-client";
import { Button, ErrorText, Notice, Pill, type PillTone } from "@/components/ui";
import { api } from "@/lib/api";
import { dayChipLabel, formatIstTime, istYmdOf, rupees } from "@/lib/format";
import { colors, hueFor, hues, radius, spacing, type, type Hue } from "@/lib/theme";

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

const PILL_FOR: Partial<Record<Hue, PillTone>> = { teal: "teal", sky: "sky", lavender: "lavender", peach: "peach", rose: "rose", amber: "amber", mint: "mint" };

function DoctorCard({ doctor }: { doctor: DoctorSearchResult }) {
  const hue = hues[hueFor(doctor.slug)];
  const spec = doctor.specialities[0];
  const next = doctor.nextAvailableAt;
  return (
    <Pressable
      onPress={() => router.push(`/doctor/${doctor.slug}`)}
      accessibilityRole="button"
      accessibilityLabel={`${doctor.displayName ?? "Doctor"}, ${spec?.name ?? ""}`}
      style={({ pressed }) => ({
        backgroundColor: pressed ? colors.greySoft : colors.panel,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.lg,
        padding: spacing.lg,
        gap: spacing.md,
      })}
    >
      <View style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}>
        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: hue.soft, alignItems: "center", justifyContent: "center" }}>
          <Text style={[type.headline, { color: hue.ink }]}>{initials(doctor.displayName)}</Text>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[type.headline, { color: colors.ink }]} numberOfLines={1}>
            {doctor.displayName ?? "Doctor"}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {doctor.specialities.slice(0, 2).map((s) => (
              <Pill key={s.id} label={s.name} tone={PILL_FOR[hueFor(s.slug)] ?? "teal"} />
            ))}
          </View>
        </View>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.lg }}>
        {doctor.primaryLocation?.city ? (
          <Meta
            icon="location-outline"
            hue="peach"
            text={`${doctor.primaryLocation.city}${(doctor.placeCount ?? 0) > 1 ? ` · ${doctor.placeCount} places` : ""}`}
          />
        ) : null}
        {doctor.consultationFeePaise != null ? <Meta icon="wallet-outline" hue="mint" text={rupees(doctor.consultationFeePaise)} /> : null}
        {next ? <Meta icon="time-outline" hue="sky" text={`${dayChipLabel(istYmdOf(next))}, ${formatIstTime(next)}`} /> : null}
        {doctor.consultsDone ? <Meta icon="checkmark-circle-outline" hue="lavender" text={`${doctor.consultsDone} consults`} /> : null}
      </View>
    </Pressable>
  );
}

function Meta({ icon, hue, text }: { icon: IconName; hue: Hue; text: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <Ionicons name={icon} size={14} color={hues[hue].ink} />
      <Text style={[type.footnote, { color: colors.muted }]}>{text}</Text>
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
      style={{ flex: 1, backgroundColor: colors.bg }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: spacing.screen, paddingTop: insets.top + spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl + spacing.sm }}
    >
      <Text accessibilityRole="header" style={[type.largeTitle, { color: colors.ink }]}>
        Find care
      </Text>

      <View style={{ backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, overflow: "hidden" }}>
        <SearchInput icon="search" hue="teal" placeholder="Doctor, speciality or symptom" value={q} onChangeText={setQ} onSubmit={() => void search()} />
        <View style={{ height: 1, backgroundColor: colors.border, marginLeft: 48 }} />
        <SearchInput icon="location-outline" hue="peach" placeholder="City (optional)" value={city} onChangeText={setCity} onSubmit={() => void search()} />
      </View>
      <Button label="Search" onPress={() => void search()} loading={busy} />
      <ErrorText>{error}</ErrorText>

      {results === null ? (
        <View style={{ gap: spacing.sm }}>
          <Text style={[type.footnote, { color: colors.muted, fontWeight: "600" }]}>Start from what you need</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            {NEEDS.map((n) => (
              <Pressable
                key={n.label}
                onPress={() => pick(n)}
                accessibilityRole="button"
                style={({ pressed }) => ({
                  flexBasis: "47%",
                  flexGrow: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: spacing.sm,
                  backgroundColor: pressed ? hues[n.hue].soft : colors.panel,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  padding: spacing.md,
                  minHeight: 52,
                })}
              >
                <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: hues[n.hue].soft, alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name={n.icon} size={18} color={hues[n.hue].ink} />
                </View>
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
