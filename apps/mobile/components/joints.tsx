import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import type {
  JointCallOutcome,
  JointState,
  JointsView,
  JtArea,
  JtBand,
} from "@docbook/api-client";
import type { MessageKey } from "@docbook/i18n";
import { IconTile } from "@/components/habits";
import { Tag, TagRow } from "@/components/home-plans";
import { Panel, type IconName } from "@/components/ui";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n/locale";
import { colors, hues, spacing, type, type Hue } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

const k = (s: string) => s as MessageKey;

/** Plan R: calm colours for each pain band (mild mint, moderate amber, severe soft rose). */
export const JT_BAND_STYLE: Record<JtBand, { hue: Hue; icon: IconName }> = {
  mild: { hue: "mint", icon: "happy-outline" },
  moderate: { hue: "amber", icon: "remove-circle-outline" },
  severe: { hue: "rose", icon: "sad-outline" },
};
export const JT_BANDS: JtBand[] = ["mild", "moderate", "severe"];

/** Pain 0-3 mild, 4-6 moderate, 7-10 severe. */
export function jtBandOf(pain: number): JtBand {
  return pain <= 3 ? "mild" : pain <= 6 ? "moderate" : "severe";
}

/** A colour and icon for each joint. */
export const JT_AREA_STYLE: Record<JtArea, { hue: Hue; icon: IconName }> = {
  knee: { hue: "teal", icon: "walk-outline" },
  back: { hue: "lavender", icon: "body-outline" },
  neck: { hue: "sky", icon: "accessibility-outline" },
  shoulder: { hue: "peach", icon: "barbell-outline" },
  hip: { hue: "amber", icon: "man-outline" },
  ankle: { hue: "mint", icon: "footsteps-outline" },
};

/** Where an Easy joints patient stands, for the doctor's list. */
export const JOINT_STATE_STYLE: Record<
  JointState,
  { hue: Hue; icon: IconName }
> = {
  warning: { hue: "rose", icon: "warning-outline" },
  rising: { hue: "amber", icon: "trending-up-outline" },
  no_exercise: { hue: "peach", icon: "barbell-outline" },
  quiet: { hue: "lavender", icon: "hourglass-outline" },
  steady: { hue: "mint", icon: "checkmark-circle-outline" },
  new: { hue: "teal", icon: "sparkles-outline" },
  ended: { hue: "sky", icon: "pause-circle-outline" },
};

/** Colours and icons for how an Easy joints call went. */
export const JOINT_OUTCOME_STYLE: Record<
  JointCallOutcome,
  { hue: Hue; icon: IconName }
> = {
  well: { hue: "mint", icon: "checkmark-circle-outline" },
  advice: { hue: "teal", icon: "bulb-outline" },
  exercises: { hue: "peach", icon: "barbell-outline" },
  visit: { hue: "lavender", icon: "calendar-outline" },
  no_answer: { hue: "rose", icon: "call-outline" },
  message: { hue: "sky", icon: "chatbubble-ellipses-outline" },
};

/** Dot colour for a band, or a soft grey when nothing was noted. */
export function bandInk(band: JtBand | null | undefined) {
  return band ? hues[JT_BAND_STYLE[band].hue].ink : colors.greySoft;
}

/** Plan R: home card once Easy joints is on: a warning sign, today's pain, or a nudge to note it. */
export function JointsCard() {
  const t = useT();
  const data = useLoad<JointsView>(() => api.getMyJoints(), [], {
    fallback: "",
  });
  const v = data.data;
  if (!v) return null;
  // Like the Steady sugar card: only for people using Easy joints.
  if (!v.plan?.active) return null;
  const a = v.alert;
  const e = v.todayEntry;
  const band = e?.band ?? null;
  const hue: Hue = a ? (a === "today" ? "rose" : "amber") : "teal";
  return (
    <Panel
      style={[
        { gap: spacing.sm },
        a
          ? {
              borderWidth: 1,
              borderColor: hues[hue].ink,
              backgroundColor: hues[hue].soft,
            }
          : null,
      ]}
    >
      <Pressable
        onPress={() => router.push("/joints")}
        accessibilityRole="button"
        style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}
      >
        <IconTile
          icon={
            a
              ? a === "today"
                ? "call-outline"
                : "medkit-outline"
              : "body-outline"
          }
          hue={hue}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: colors.ink }]}>
            {a ? t(k(`engage.jtA${a}Title`)) : t("engage.jtTitle")}
          </Text>
          <Text style={[type.footnote, { color: colors.muted }]}>
            {a
              ? t(k(`engage.jtA${a}Hint`))
              : e?.pain != null
                ? `${t("engage.jtToday")} · ${t("engage.jtPainN", { n: e.pain })}`
                : t("engage.jtTodayHint")}
          </Text>
        </View>
      </Pressable>
      {e && (e.pain != null || e.exercised) ? (
        <TagRow>
          {band ? (
            <Tag
              label={`${e.pain} · ${t(k(`engage.jtBand${band}`))}`}
              hue={JT_BAND_STYLE[band].hue}
              icon={JT_BAND_STYLE[band].icon}
            />
          ) : null}
          {e.exercised ? (
            <Tag
              label={t("engage.jtExDoneYes")}
              hue="mint"
              icon="checkmark-circle-outline"
            />
          ) : null}
          {e.flare ? (
            <Tag label={t("engage.jtFlare")} hue="peach" icon="flame-outline" />
          ) : null}
        </TagRow>
      ) : null}
    </Panel>
  );
}
