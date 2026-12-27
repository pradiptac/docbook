import { useEffect, useState } from "react";
import { Keyboard, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { DocbookLogo } from "@/components/docbook-logo";
import type { IconName } from "@/components/ui";
import { API_BASE_URL } from "@/lib/config";
import { openDocbookHref } from "@/lib/routes";
import { colors, hueFor, hues, radius, spacing, type, type Hue } from "@/lib/theme";

/**
 * Home for visitors who are not signed in. Follows the website's mobile
 * home: search first, then ways in by need, how booking works and reading.
 * Sign-in is asked for only when booking or opening personal pages.
 */

const NEEDS: Array<{ label: string; q: string; icon: IconName; hue: Hue }> = [
  { label: "Fever, cold & cough", q: "general physician", icon: "thermometer-outline", hue: "peach" },
  { label: "Child's health", q: "paediatrics", icon: "happy-outline", hue: "sky" },
  { label: "Skin, hair & nails", q: "dermatology", icon: "sparkles-outline", hue: "amber" },
  { label: "Women's health", q: "gynaecology", icon: "female-outline", hue: "rose" },
  { label: "Tooth & gum pain", q: "dentist", icon: "medical-outline", hue: "lavender" },
  { label: "Back & joint pain", q: "orthopaedics", icon: "body-outline", hue: "mint" },
  { label: "Eyes & vision", q: "ophthalmology", icon: "eye-outline", hue: "teal" },
  { label: "Stress, sleep & mood", q: "psychiatry", icon: "cloudy-night-outline", hue: "lavender" },
];

const STEPS: Array<{ title: string; text: string; icon: IconName; hue: Hue }> = [
  { title: "Search", text: "Find approved doctors and clinics by speciality, name or city.", icon: "search-outline", hue: "teal" },
  { title: "Pick a time", text: "See open slots for the next two weeks and choose one that suits you.", icon: "calendar-outline", hue: "sky" },
  { title: "Visit", text: "Confirm in a minute, then pay online or at the clinic.", icon: "checkmark-circle-outline", hue: "mint" },
];

const CITIES = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Kolkata", "Pune", "Ahmedabad"];

type Speciality = { id: string; name: string; slug: string };
type Article = {
  slug: string;
  title: string;
  summary: string | null;
  readingMinutes: number | null;
  speciality: { name: string; slug: string } | null;
};
type Suggestion = { key: string; label: string; detail: string; value: string; doctorSlug?: string };

async function getJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_BASE_URL}${path}`);
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

export function GuestHome() {
  const insets = useSafeAreaInsets();
  const [specialities, setSpecialities] = useState<Speciality[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState("");
  const [city, setCity] = useState("");

  const load = async () => {
    const [specs, arts] = await Promise.all([
      getJson<Speciality[]>("/api/v1/specialities"),
      getJson<{ items: Article[] }>("/api/v1/articles"),
    ]);
    if (specs) setSpecialities(specs);
    if (arts) setArticles(arts.items ?? []);
  };
  useEffect(() => {
    void load();
  }, []);

  const search = (term = q, place = city) => {
    Keyboard.dismiss();
    router.push({ pathname: "/(app)/search", params: { q: term.trim(), city: place.trim() } });
  };

  return (
    <ScrollView
      style={{ flex: 1 }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: spacing.xxl + spacing.sm }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={colors.primary}
          onRefresh={() => {
            setRefreshing(true);
            void load().finally(() => setRefreshing(false));
          }}
        />
      }
    >
      {/* Top bar, as on the website: name on the left, sign-in on the right. */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.screen, paddingVertical: spacing.md }}>
        <DocbookLogo size={28} />
        <Text style={[type.headline, { color: colors.ink, flex: 1 }]}>DoctorX</Text>
        <Pressable onPress={() => router.push("/(auth)/login")} accessibilityRole="button" hitSlop={8} style={{ paddingHorizontal: spacing.sm, paddingVertical: spacing.xs }}>
          <Text style={[type.subhead, { color: colors.ink, fontWeight: "500" }]}>Sign in</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push("/(auth)/register")}
          accessibilityRole="button"
          style={({ pressed }) => ({ backgroundColor: pressed ? colors.muted : colors.ink, borderRadius: radius.sm + 2, paddingHorizontal: spacing.md, paddingVertical: spacing.sm })}
        >
          <Text style={[type.footnote, { color: colors.panel, fontWeight: "600" }]}>Start free</Text>
        </Pressable>
      </View>

      {/* Hero */}
      <View style={{ backgroundColor: colors.splashBg, paddingHorizontal: spacing.screen, paddingTop: spacing.xl, paddingBottom: spacing.xl, gap: spacing.md }}>
        <Text accessibilityRole="header" style={{ fontSize: 32, lineHeight: 38, fontWeight: "500", color: colors.ink, letterSpacing: -0.5 }}>
          Find a <Text style={{ color: colors.primaryInk, fontWeight: "700" }}>trusted doctor</Text> near you and{" "}
          <Text style={{ color: colors.primaryInk, fontWeight: "700" }}>book in minutes.</Text>
        </Text>
        <Text style={[type.body, { color: colors.muted }]}>
          Patients are always free. Find approved care, pick a slot, and sign in only when you book.
        </Text>

        <View style={{ backgroundColor: colors.panel, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.sm, gap: spacing.xs, marginTop: spacing.xs }}>
          <SuggestField
            icon="search"
            label="Speciality or doctor"
            placeholder="Dermatologist, Dr. Rao…"
            value={q}
            onChange={setQ}
            source="suggest"
            onSubmit={() => search()}
            onPick={(s) => {
              if (s.doctorSlug) router.push(`/doctor/${s.doctorSlug}`);
              else setQ(s.value);
            }}
          />
          <View style={{ height: 1, backgroundColor: colors.border, marginHorizontal: spacing.md }} />
          <SuggestField
            icon="location-outline"
            label="City or PIN"
            placeholder="Bengaluru or 560001"
            value={city}
            onChange={setCity}
            source="cities"
            onSubmit={() => search()}
            onPick={(s) => setCity(s.value)}
          />
          <Pressable
            onPress={() => search()}
            accessibilityRole="button"
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: spacing.sm,
              minHeight: 48,
              borderRadius: radius.md,
              backgroundColor: pressed ? colors.primaryPressed : colors.primary,
              marginTop: spacing.xs,
            })}
          >
            <Ionicons name="search" size={18} color={colors.onPrimary} />
            <Text style={[type.headline, { color: colors.onPrimary }]}>Search</Text>
          </Pressable>
        </View>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md, marginTop: spacing.xs }}>
          <Trust icon="checkmark-circle-outline" hue="teal" text="Verified doctors" />
          <Trust icon="calendar-outline" hue="sky" text="Live slots" />
          <Trust icon="wallet-outline" hue="amber" text="Free for patients" />
        </View>
      </View>

      <Section title="What do you need" accent="help" after="with?" sub="Pick what's bothering you and we'll show doctors who treat it.">
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
          {NEEDS.map((n) => (
            <Pressable
              key={n.label}
              onPress={() => search(n.q, city)}
              accessibilityRole="button"
              style={({ pressed }) => ({
                width: "48.5%",
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.sm,
                padding: spacing.md,
                borderRadius: radius.lg,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: pressed ? hues[n.hue].soft : colors.panel,
              })}
            >
              <IconTile icon={n.icon} hue={n.hue} />
              <Text style={[type.footnote, { color: colors.ink, flex: 1, fontWeight: "500" }]} numberOfLines={2}>
                {n.label}
              </Text>
            </Pressable>
          ))}
        </View>
        <Pressable
          onPress={() => router.push("/(app)/search")}
          accessibilityRole="button"
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? colors.mint : colors.panel })}
        >
          <IconTile icon="videocam-outline" hue="teal" />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[type.headline, { color: colors.ink }]}>Talk to a doctor by video</Text>
            <Text style={[type.footnote, { color: colors.muted }]}>Consult from home. No travel, no waiting room.</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>
      </Section>

      {specialities.length ? (
        <Section title="Popular specialities">
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            {specialities.slice(0, 12).map((s) => {
              const hue = hues[hueFor(s.slug)];
              return (
                <Pressable
                  key={s.id}
                  onPress={() => search(s.name, city)}
                  accessibilityRole="button"
                  style={({ pressed }) => ({ paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.pill, backgroundColor: pressed ? hue.ink : hue.soft })}
                >
                  {({ pressed }) => <Text style={[type.footnote, { color: pressed ? colors.onPrimary : hue.ink, fontWeight: "600" }]}>{s.name}</Text>}
                </Pressable>
              );
            })}
          </View>
        </Section>
      ) : null}

      <Section title="How it works">
        {STEPS.map((s, i) => (
          <View key={s.title} style={{ flexDirection: "row", gap: spacing.md, alignItems: "flex-start" }}>
            <IconTile icon={s.icon} hue={s.hue} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[type.headline, { color: colors.ink }]}>
                {i + 1}. {s.title}
              </Text>
              <Text style={[type.footnote, { color: colors.muted }]}>{s.text}</Text>
            </View>
          </View>
        ))}
      </Section>

      {articles.length ? (
        <Section title="Read before your" accent="visit" sub="Short, practical reading reviewed by doctors.">
          {articles.slice(0, 5).map((a) => {
            const hue = hueFor(a.speciality?.slug ?? a.slug);
            return (
              <Pressable
                key={a.slug}
                onPress={() => openDocbookHref(`/health/${a.slug}`, "Health library")}
                accessibilityRole="link"
                style={({ pressed }) => ({ flexDirection: "row", gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? hues[hue].soft : colors.panel })}
              >
                <IconTile icon="book-outline" hue={hue} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[type.subhead, { color: colors.ink, fontWeight: "600" }]} numberOfLines={2}>
                    {a.title}
                  </Text>
                  <Text style={[type.caption, { color: colors.muted, fontWeight: "400" }]}>
                    {[a.speciality?.name, a.readingMinutes ? `${a.readingMinutes} min read` : null].filter(Boolean).join(" · ")}
                  </Text>
                </View>
              </Pressable>
            );
          })}
          <LinkRow text="Open the health library" onPress={() => openDocbookHref("/health", "Health library")} />
        </Section>
      ) : null}

      <Section title="Top cities">
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
          {CITIES.map((c) => (
            <Pressable
              key={c}
              onPress={() => search(q, c)}
              accessibilityRole="button"
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? hues.rose.soft : colors.panel })}
            >
              <Ionicons name="location-outline" size={14} color={hues.rose.ink} />
              <Text style={[type.footnote, { color: colors.ink }]}>{c}</Text>
            </Pressable>
          ))}
        </View>
      </Section>

      <Section title="Are you a doctor or run a clinic?">
        <ProviderCard icon="medkit-outline" hue="teal" title="For doctors" text="Your own booking page, live slots and a queue your patients can follow." onPress={() => openDocbookHref("/for-doctors", "For doctors")} />
        <ProviderCard icon="business-outline" hue="sky" title="For clinics and hospitals" text="Run every doctor's schedule, the front desk and payments in one place." onPress={() => openDocbookHref("/for-clinics", "For clinics")} />
      </Section>

      <View style={{ marginHorizontal: spacing.screen, marginTop: spacing.xl, padding: spacing.xl, borderRadius: radius.xl, backgroundColor: colors.primary, gap: spacing.md }}>
        <Text style={[type.title, { color: colors.onPrimary }]}>Your next visit starts here</Text>
        <Text style={[type.subhead, { color: colors.onPrimary, opacity: 0.9 }]}>Search is free and needs no account. Sign in when you book.</Text>
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <Pressable onPress={() => router.push("/(app)/search")} accessibilityRole="button" style={({ pressed }) => ({ flex: 1, alignItems: "center", paddingVertical: spacing.md, borderRadius: radius.md, backgroundColor: pressed ? colors.primarySoft : colors.panel })}>
            <Text style={[type.subhead, { color: colors.primaryInk, fontWeight: "600" }]}>Find a doctor</Text>
          </Pressable>
          <Pressable onPress={() => router.push("/(auth)/login")} accessibilityRole="button" style={({ pressed }) => ({ flex: 1, alignItems: "center", paddingVertical: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: "rgba(255,255,255,0.6)", backgroundColor: pressed ? colors.primaryPressed : "transparent" })}>
            <Text style={[type.subhead, { color: colors.onPrimary, fontWeight: "600" }]}>Sign in</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

/** Text box with a short list of live matches under it, from 3 characters. */
function SuggestField({
  icon,
  label,
  placeholder,
  value,
  onChange,
  onSubmit,
  onPick,
  source,
}: {
  icon: IconName;
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  onPick: (s: Suggestion) => void;
  source: "suggest" | "cities";
}) {
  const [focused, setFocused] = useState(false);
  const [items, setItems] = useState<{ q: string; list: Suggestion[] }>({ q: "", list: [] });
  const query = value.trim();
  useEffect(() => {
    if (query.length < 3) return;
    let live = true;
    const timer = setTimeout(() => {
      void getJson<{ items: Array<Record<string, string | null>> }>(
        `/api/v1/search/${source}?q=${encodeURIComponent(query)}`,
      ).then((body) => {
        if (!live) return;
        const list = (body?.items ?? []).slice(0, 6).map((it, i): Suggestion => {
          if (source === "cities") {
            return { key: `${it.value}-${i}`, label: String(it.label), detail: it.detail ?? "", value: String(it.value) };
          }
          const kind = String(it.kind);
          const detail =
            kind === "doctor" ? `Doctor${it.detail ? ` · ${it.detail}` : ""}`
            : kind === "clinic" ? `Clinic${it.detail ? ` · ${it.detail}` : ""}`
            : kind === "concern" ? `Health concern · ${it.speciality ?? ""}`
            : "Speciality";
          return {
            key: String(it.id ?? i),
            label: String(it.label),
            detail,
            value: String(it.label),
            doctorSlug: kind === "doctor" ? String(it.slug) : undefined,
          };
        });
        setItems({ q: query, list });
      });
    }, 200);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query, source]);
  const show = focused && query.length >= 3 && items.q === query && items.list.length > 0;

  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}>
        <Ionicons name={icon} size={20} color={colors.muted} />
        <View style={{ flex: 1 }}>
          <Text style={[type.caption, { color: colors.muted }]}>{label}</Text>
          <TextInput
            value={value}
            onChangeText={onChange}
            placeholder={placeholder}
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            onSubmitEditing={onSubmit}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 150)}
            autoCorrect={false}
            style={[type.body, { color: colors.ink, paddingVertical: 2 }]}
          />
        </View>
      </View>
      {show ? (
        <View style={{ marginHorizontal: spacing.xs, marginBottom: spacing.xs, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.panel, overflow: "hidden" }}>
          {items.list.map((s, i) => (
            <Pressable
              key={s.key}
              onPress={() => {
                onPick(s);
                setFocused(false);
                Keyboard.dismiss();
              }}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: pressed ? colors.greySoft : colors.panel, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border })}
            >
              <IconTile icon={source === "cities" ? "location-outline" : s.doctorSlug ? "person-outline" : "medkit-outline"} hue={source === "cities" ? "rose" : s.doctorSlug ? "sky" : "teal"} small />
              <View style={{ flex: 1 }}>
                <Text style={[type.subhead, { color: colors.ink }]} numberOfLines={1}>
                  {s.label}
                </Text>
                {s.detail ? (
                  <Text style={[type.caption, { color: colors.muted, fontWeight: "400" }]} numberOfLines={1}>
                    {s.detail}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Section({ title, accent, after, sub, children }: { title: string; accent?: string; after?: string; sub?: string; children: React.ReactNode }) {
  return (
    <View style={{ paddingHorizontal: spacing.screen, marginTop: spacing.xxl, gap: spacing.md }}>
      <View style={{ gap: spacing.xs }}>
        <Text accessibilityRole="header" style={[type.title, { color: colors.ink }]}>
          {title}
          {accent ? <Text style={{ color: colors.primaryInk }}> {accent}</Text> : null}
          {after ? ` ${after}` : ""}
        </Text>
        {sub ? <Text style={[type.subhead, { color: colors.muted }]}>{sub}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function IconTile({ icon, hue, small }: { icon: IconName; hue: Hue; small?: boolean }) {
  const size = small ? 28 : 40;
  return (
    <View style={{ width: size, height: size, borderRadius: small ? 8 : 12, backgroundColor: hues[hue].soft, alignItems: "center", justifyContent: "center" }}>
      <Ionicons name={icon} size={small ? 15 : 20} color={hues[hue].ink} />
    </View>
  );
}

function Trust({ icon, hue, text }: { icon: IconName; hue: Hue; text: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: hues[hue].soft, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name={icon} size={13} color={hues[hue].ink} />
      </View>
      <Text style={[type.footnote, { color: colors.muted }]}>{text}</Text>
    </View>
  );
}

function ProviderCard({ icon, hue, title, text, onPress }: { icon: IconName; hue: Hue; title: string; text: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      style={({ pressed }) => ({ flexDirection: "row", gap: spacing.md, alignItems: "center", padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? hues[hue].soft : colors.panel })}
    >
      <IconTile icon={icon} hue={hue} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[type.headline, { color: colors.ink }]}>{title}</Text>
        <Text style={[type.footnote, { color: colors.muted }]}>{text}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

function LinkRow({ text, onPress }: { text: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="link" hitSlop={8} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <Text style={[type.subhead, { color: colors.primaryInk, fontWeight: "600" }]}>{text}</Text>
      <Ionicons name="arrow-forward" size={16} color={colors.primaryInk} />
    </Pressable>
  );
}
