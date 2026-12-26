import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import type {
  SgLevel,
  SugarCallOutcome,
  SugarCondition,
  SugarReadingRow,
  SugarState,
  SugarView,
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

/** Plan Q: calm colours for each reading level (in mint, a bit high amber, low sky, please check rose). */
export const SG_LEVEL_STYLE: Record<SgLevel, { hue: Hue; icon: IconName }> = {
  in: { hue: "mint", icon: "checkmark-circle-outline" },
  high: { hue: "amber", icon: "trending-up-outline" },
  low: { hue: "sky", icon: "trending-down-outline" },
  check: { hue: "rose", icon: "alert-circle-outline" },
};
export const SG_LEVELS: SgLevel[] = ["in", "high", "low", "check"];

export const SG_LEVEL_LABEL: Record<SgLevel, string> = {
  in: "In range",
  high: "A bit high",
  low: "Low",
  check: "Please check",
};

export const SG_CONDITION_STYLE: Record<
  SugarCondition,
  { hue: Hue; icon: IconName }
> = {
  diabetes: { hue: "rose", icon: "water-outline" },
  bp: { hue: "sky", icon: "pulse-outline" },
};

/** Where a Steady sugar patient stands, for the doctor's list. */
export const SUGAR_STATE_STYLE: Record<
  SugarState,
  { hue: Hue; icon: IconName }
> = {
  low: { hue: "sky", icon: "trending-down-outline" },
  very_high: { hue: "rose", icon: "pulse-outline" },
  out_of_range: { hue: "amber", icon: "trending-up-outline" },
  quiet: { hue: "lavender", icon: "hourglass-outline" },
  steady: { hue: "mint", icon: "checkmark-circle-outline" },
  new: { hue: "teal", icon: "sparkles-outline" },
  ended: { hue: "peach", icon: "pause-circle-outline" },
};

/** Colours and icons for how a Steady sugar call went. */
export const SUGAR_OUTCOME_STYLE: Record<
  SugarCallOutcome,
  { hue: Hue; icon: IconName }
> = {
  well: { hue: "mint", icon: "checkmark-circle-outline" },
  advice: { hue: "teal", icon: "bulb-outline" },
  medicine: { hue: "amber", icon: "medkit-outline" },
  visit: { hue: "lavender", icon: "calendar-outline" },
  no_answer: { hue: "rose", icon: "call-outline" },
  message: { hue: "sky", icon: "chatbubble-ellipses-outline" },
};

/** Dot colour for a level, or a soft grey when nothing was logged. */
export function levelInk(level: SgLevel | null | undefined) {
  return level ? hues[SG_LEVEL_STYLE[level].hue].ink : colors.greySoft;
}

/** "112 mg/dL" or "128/84 mmHg". */
export function readingText(r: {
  type?: "sugar" | "bp";
  value: number;
  value2: number | null;
}) {
  return r.type === "bp" || (r.type == null && r.value2 != null)
    ? `${r.value}/${r.value2 ?? "–"} mmHg`
    : `${r.value} mg/dL`;
}

/** The most important of two levels (please check, low, a bit high, in range). */
export function worstOf(a: SgLevel | null, b: SgLevel | null) {
  if (a && b)
    return (["check", "low", "high", "in"] as SgLevel[]).find(
      (x) => x === a || x === b,
    )!;
  return a ?? b;
}

/** Coloured level legend under a dot strip. */
export function LevelLegend() {
  return (
    <TagRow>
      {SG_LEVELS.map((l) => (
        <Tag
          key={l}
          label={SG_LEVEL_LABEL[l]}
          hue={SG_LEVEL_STYLE[l].hue}
          icon={SG_LEVEL_STYLE[l].icon}
        />
      ))}
    </TagRow>
  );
}

/** One reading as a compact row: icon tile, value and time, level pill. */
export function ReadingLine({ r }: { r: SugarReadingRow }) {
  const t = useT();
  const S = SG_LEVEL_STYLE[r.level];
  return (
    <View
      style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center" }}
    >
      <IconTile
        icon={r.type === "bp" ? "pulse-outline" : "water-outline"}
        hue={r.type === "bp" ? "sky" : "rose"}
        size={32}
      />
      <View style={{ flex: 1 }}>
        <Text style={[type.subhead, { color: colors.ink, fontWeight: "600" }]}>
          {readingText(r)}
        </Text>
        <Text style={[type.caption, { color: colors.muted }]}>
          {`${r.time}${r.context ? ` · ${t(k(`engage.sgX${r.context}`))}` : ""}`}
        </Text>
      </View>
      <Tag label={t(k(`engage.sgL${r.level}`))} hue={S.hue} icon={S.icon} />
    </View>
  );
}

/** Plan Q: home card once Steady sugar is on: today's readings, an alert, or a nudge to log. */
export function SugarCard() {
  const t = useT();
  const data = useLoad<SugarView>(() => api.getMySugar(), [], {
    fallback: "",
  });
  const v = data.data;
  if (!v) return null;
  // Like the Calm mind card: only for people using Steady sugar (set up from the menu).
  if (!v.plan?.active) return null;
  const a = v.alert;
  const strong = a === "highSugar" || a === "highBp";
  const hue: Hue = a ? (strong ? "rose" : "sky") : "rose";
  const last = v.todayReadings[v.todayReadings.length - 1];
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
        onPress={() => router.push("/sugar")}
        accessibilityRole="button"
        style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}
      >
        <IconTile
          icon={
            a
              ? strong
                ? "call-outline"
                : "information-circle-outline"
              : "water-outline"
          }
          hue={hue}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: colors.ink }]}>
            {a ? t(k(`engage.sgA${a}Title`)) : t("engage.sgTitle")}
          </Text>
          <Text style={[type.footnote, { color: colors.muted }]}>
            {a
              ? t(k(`engage.sgA${a}Hint`))
              : last
                ? `${t("engage.sgToday")} · ${readingText(last)} · ${last.time}`
                : t("engage.sgNoneToday")}
          </Text>
        </View>
      </Pressable>
      {v.todayReadings.length ? (
        <TagRow>
          {v.todayReadings.slice(-4).map((r) => (
            <Tag
              key={r.id}
              label={`${readingText(r)} · ${t(k(`engage.sgL${r.level}`))}`}
              hue={SG_LEVEL_STYLE[r.level].hue}
              icon={r.type === "bp" ? "pulse-outline" : "water-outline"}
            />
          ))}
        </TagRow>
      ) : null}
    </Panel>
  );
}
