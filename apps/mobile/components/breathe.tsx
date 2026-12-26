import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import type {
  BreatheCallOutcome,
  BreatheState,
  BreatheView,
  BreatheZone,
} from "@docbook/api-client";
import type { MessageKey } from "@docbook/i18n";
import { IconTile } from "@/components/habits";
import { Button, ErrorText, Panel, type IconName } from "@/components/ui";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n/locale";
import { colors, spacing, type, type Hue } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

/** Plan O4: colours, icons and titles for the three zones of the action plan. */
export const ZONE_STYLE: Record<
  BreatheZone,
  { hue: Hue; icon: IconName; key: MessageKey; done: MessageKey }
> = {
  green: {
    hue: "mint",
    icon: "checkmark-circle-outline",
    key: "engage.breatheZgreen" as MessageKey,
    done: "engage.breatheDoneGreen" as MessageKey,
  },
  amber: {
    hue: "amber",
    icon: "warning-outline",
    key: "engage.breatheZamber" as MessageKey,
    done: "engage.breatheDoneAmber" as MessageKey,
  },
  red: {
    hue: "rose",
    icon: "call-outline",
    key: "engage.breatheZred" as MessageKey,
    done: "engage.breatheDoneRed" as MessageKey,
  },
};

/** Where a patient stands on their breathing plan, for the doctor's list. */
export const BREATHE_STATE_STYLE: Record<
  BreatheState,
  { hue: Hue; icon: IconName }
> = {
  red: { hue: "rose", icon: "alert-circle-outline" },
  poor: { hue: "peach", icon: "trending-down-outline" },
  reliever: { hue: "amber", icon: "medkit-outline" },
  amber: { hue: "amber", icon: "warning-outline" },
  quiet: { hue: "sky", icon: "time-outline" },
  steady: { hue: "mint", icon: "checkmark-circle-outline" },
  ended: { hue: "lavender", icon: "ban-outline" },
};

/** Colours and icons for breathing call outcomes. */
export const BREATHE_OUTCOME_STYLE: Record<
  BreatheCallOutcome,
  { hue: Hue; icon: IconName }
> = {
  well: { hue: "mint", icon: "happy-outline" },
  advice: { hue: "teal", icon: "chatbubbles-outline" },
  visit: { hue: "amber", icon: "calendar-outline" },
  no_answer: { hue: "sky", icon: "call-outline" },
  message: { hue: "lavender", icon: "chatbubble-ellipses-outline" },
};

/** Peak-flow range for one zone, from the best reading, or null. */
export function peakRange(
  zone: BreatheZone,
  best: number | null,
  z: { amber: number; red: number } | null,
) {
  if (!best || !z) return null;
  if (zone === "green") return `${z.amber} – ${best}`;
  if (zone === "amber") return `${z.red} – ${z.amber - 1}`;
  return `< ${z.red}`;
}

/** Plan O4: home card while a breathing plan is on: today's zone, or a one-tap "breathing fine". */
export function BreatheCard() {
  const t = useT();
  const handle = useErrorHandler();
  const data = useLoad<BreatheView>(() => api.getMyBreathe(), [], {
    fallback: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const v = data.data;
  if (!v?.plan || v.plan.status !== "active") return null;
  const z = v.todayDay ? ZONE_STYLE[v.todayDay.zone] : null;
  async function fine() {
    setBusy(true);
    setError(null);
    try {
      data.setData(
        await api.updateMyBreathe({
          action: "day",
          feel: "fine",
          relieverPuffs: 0,
        }),
      );
    } catch (e) {
      setError(handle(e, "Could not save. Please try again."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel style={{ gap: spacing.sm }}>
      <Pressable
        onPress={() => router.push("/breathe")}
        accessibilityRole="button"
        style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}
      >
        <IconTile icon={z?.icon ?? "cloud-outline"} hue={z?.hue ?? "sky"} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: colors.ink }]}>
            {t("engage.breatheTitle")}
          </Text>
          <Text style={[type.footnote, { color: colors.muted }]}>
            {z ? t(z.done) : t("engage.breatheToday")}
          </Text>
        </View>
      </Pressable>
      {!v.todayDay ? (
        <Button
          compact
          label={t("engage.breatheFfine")}
          loading={busy}
          onPress={() => void fine()}
        />
      ) : null}
      <ErrorText>{error}</ErrorText>
    </Panel>
  );
}
