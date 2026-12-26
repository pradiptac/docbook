import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import type { QuitCallOutcome, QuitState, QuitView } from "@docbook/api-client";
import { IconTile } from "@/components/habits";
import { Button, ErrorText, Panel, type IconName } from "@/components/ui";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n/locale";
import { colors, spacing, type, type Hue } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

/** Plan N4: colours and icons for where someone stands on their quit plan. */
export const QUIT_STATE_STYLE: Record<QuitState, { hue: Hue; icon: IconName }> =
  {
    using: { hue: "rose", icon: "close-circle-outline" },
    slipping: { hue: "amber", icon: "refresh-outline" },
    quiet: { hue: "sky", icon: "time-outline" },
    onTrack: { hue: "mint", icon: "checkmark-circle-outline" },
    notStarted: { hue: "lavender", icon: "calendar-outline" },
    ended: { hue: "peach", icon: "ban-outline" },
  };

/** Colours and icons for quit call outcomes. */
export const QUIT_OUTCOME_STYLE: Record<
  QuitCallOutcome,
  { hue: Hue; icon: IconName }
> = {
  well: { hue: "mint", icon: "happy-outline" },
  hard: { hue: "amber", icon: "alert-circle-outline" },
  using: { hue: "rose", icon: "close-circle-outline" },
  no_answer: { hue: "sky", icon: "call-outline" },
  message: { hue: "lavender", icon: "chatbubble-ellipses-outline" },
};

/** Plan N4: home card while a quit plan is running: days and money saved, and a one-tap tick for today. */
export function QuitCard() {
  const t = useT();
  const handle = useErrorHandler();
  const data = useLoad<QuitView>(() => api.getMyQuit(), [], { fallback: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const v = data.data;
  const p = v?.progress;
  if (!v?.plan || v.plan.status !== "active" || !p?.started) return null;
  async function free() {
    setBusy(true);
    setError(null);
    try {
      data.setData(
        await api.updateMyQuit({
          action: "day",
          status: "free",
          cravings: 0,
          triggers: [],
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
        onPress={() => router.push("/quit")}
        accessibilityRole="button"
        style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}
      >
        <IconTile icon="leaf-outline" hue="mint" size={40} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            style={[type.headline, { color: colors.ink }]}
          >{`${p.freeDays} · ${t("engage.quitFreeDays")}`}</Text>
          <Text style={[type.footnote, { color: colors.muted }]}>
            {v.stayCheck
              ? t("engage.quitStayAsk")
              : `${t("engage.quitSaved")}: ${p.moneyLabel}`}
          </Text>
        </View>
      </Pressable>
      {!v.todayDay && !v.stayCheck ? (
        <Button
          compact
          label={t("engage.quitSfree")}
          loading={busy}
          onPress={() => void free()}
        />
      ) : null}
      <ErrorText>{error}</ErrorText>
    </Panel>
  );
}
