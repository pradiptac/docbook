import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import type {
  MindCallOutcome,
  MindCheckLevel,
  MindMood,
  MindState,
  MindTag,
  MindView,
} from "@docbook/api-client";
import type { MessageKey } from "@docbook/i18n";
import { IconTile } from "@/components/habits";
import { ErrorText, Panel, type IconName } from "@/components/ui";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n/locale";
import { colors, hues, radius, spacing, type, type Hue } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const k = (s: string) => s as MessageKey;

/** Plan P: colours and icons for the five moods, very low to great. */
export const MOOD_STYLE: Record<MindMood, { hue: Hue; icon: IconName }> = {
  1: { hue: "lavender", icon: "sad-outline" },
  2: { hue: "sky", icon: "rainy-outline" },
  3: { hue: "amber", icon: "partly-sunny-outline" },
  4: { hue: "teal", icon: "sunny-outline" },
  5: { hue: "mint", icon: "happy-outline" },
};

/** Mood dot colour for a 1 to 5 mood, or a soft grey when not noted. */
export function moodInk(mood: number | null | undefined) {
  const s = mood ? MOOD_STYLE[mood as MindMood] : null;
  return s ? hues[s.hue].ink : colors.greySoft;
}

export const MIND_TAG_STYLE: Record<MindTag, { hue: Hue; icon: IconName }> = {
  work: { hue: "sky", icon: "briefcase-outline" },
  family: { hue: "peach", icon: "home-outline" },
  health: { hue: "rose", icon: "heart-outline" },
  money: { hue: "amber", icon: "wallet-outline" },
  sleep: { hue: "lavender", icon: "moon-outline" },
  study: { hue: "teal", icon: "school-outline" },
  friends: { hue: "mint", icon: "people-outline" },
  lonely: { hue: "sky", icon: "person-outline" },
};

export const MIND_LEVEL_HUE: Record<MindCheckLevel, Hue> = {
  fine: "mint",
  mood: "lavender",
  worry: "sky",
  both: "lavender",
};

/** Where a Calm mind patient stands, for the doctor's list. */
export const MIND_STATE_STYLE: Record<MindState, { hue: Hue; icon: IconName }> =
  {
    check_high: { hue: "lavender", icon: "clipboard-outline" },
    rising: { hue: "peach", icon: "trending-up-outline" },
    low_run: { hue: "sky", icon: "rainy-outline" },
    poor_sleep: { hue: "amber", icon: "bed-outline" },
    quiet: { hue: "teal", icon: "time-outline" },
    steady: { hue: "mint", icon: "checkmark-circle-outline" },
  };

/** Colours and icons for how a Calm mind call went. */
export const MIND_OUTCOME_STYLE: Record<
  MindCallOutcome,
  { hue: Hue; icon: IconName }
> = {
  well: { hue: "mint", icon: "checkmark-circle-outline" },
  support: { hue: "teal", icon: "heart-circle-outline" },
  visit: { hue: "lavender", icon: "calendar-outline" },
  referred: { hue: "sky", icon: "people-outline" },
  no_answer: { hue: "rose", icon: "call-outline" },
  message: { hue: "amber", icon: "chatbubble-ellipses-outline" },
};

/** "7 h 30 min" from minutes. */
export function hoursLabel(mins: number) {
  return `${Math.floor(mins / 60)} h ${mins % 60} min`;
}

/** Five mood faces side by side; the picked one is coloured. */
export function MoodFaces({
  moods,
  value,
  onPick,
  disabled,
  small,
}: {
  moods: MindMood[];
  value: MindMood | null;
  onPick: (m: MindMood) => void;
  disabled?: boolean;
  small?: boolean;
}) {
  const t = useT();
  return (
    <View
      style={{ flexDirection: "row", gap: 6 }}
      accessibilityRole="radiogroup"
      accessibilityLabel={t("engage.mindToday")}
    >
      {moods.map((m) => {
        const s = MOOD_STYLE[m];
        const on = value === m;
        const h = hues[s.hue];
        return (
          <Pressable
            key={m}
            onPress={() => onPick(m)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ selected: on, disabled }}
            accessibilityLabel={t(k(`engage.mindM${m}`))}
            style={{
              flex: 1,
              alignItems: "center",
              gap: 4,
              paddingVertical: small ? 6 : 10,
              borderRadius: radius.md,
              borderWidth: on ? 2 : 1,
              borderColor: on ? h.ink : colors.border,
              backgroundColor: on ? h.soft : colors.panel,
              opacity: disabled ? 0.6 : 1,
            }}
          >
            <IconTile icon={s.icon} hue={s.hue} size={small ? 30 : 36} />
            <Text
              numberOfLines={1}
              style={{
                fontSize: 11,
                color: on ? h.ink : colors.muted,
                fontWeight: on ? "600" : "500",
              }}
            >
              {t(k(`engage.mindM${m}`))}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Plan P: home card once Calm mind is on: one tap for today's mood, or today's noted mood. */
export function MindCard() {
  const t = useT();
  const handle = useErrorHandler();
  const data = useLoad<MindView>(() => api.getMyMind(), [], { fallback: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const v = data.data;
  if (!v?.settings.started) return null;
  const d = v.todayDay;
  const s = d ? MOOD_STYLE[d.mood] : null;
  async function pick(mood: MindMood) {
    setBusy(true);
    setError(null);
    try {
      data.setData(await api.updateMyMind({ action: "day", mood }));
    } catch (e) {
      setError(handle(e, "Could not save. Please try again."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel style={{ gap: spacing.sm }}>
      <Pressable
        onPress={() => router.push("/mind")}
        accessibilityRole="button"
        style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}
      >
        <IconTile icon={s?.icon ?? "leaf-outline"} hue={s?.hue ?? "mint"} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: colors.ink }]}>
            {t("engage.mindTitle")}
          </Text>
          <Text style={[type.footnote, { color: colors.muted }]}>
            {d
              ? `${t(k(`engage.mindM${d.mood}`))} · ${t("engage.mindSaved")}`
              : t("engage.mindToday")}
          </Text>
        </View>
      </Pressable>
      {!d ? (
        <MoodFaces
          moods={v.moods}
          value={null}
          disabled={busy}
          small
          onPick={(m) => void pick(m)}
        />
      ) : null}
      <ErrorText>{error}</ErrorText>
    </Panel>
  );
}
