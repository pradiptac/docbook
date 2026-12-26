import { Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { HomePlanKind, HomePlanWeekDay } from "@docbook/api-client";
import { IconTile } from "@/components/habits";
import { colors, hues, spacing, type, type Hue } from "@/lib/theme";

/** Plan L4: small pieces shared by the home exercise and diet screens. */

export const KIND_HUE: Record<HomePlanKind, Hue> = {
  exercise: "teal",
  diet: "peach",
};
export const KIND_ICON = {
  exercise: "barbell-outline",
  diet: "nutrition-outline",
} as const;

/** Green when most days are logged, amber when some, rose when few. */
export function shareHue(share: number): Hue {
  return share >= 0.7 ? "mint" : share >= 0.4 ? "amber" : "rose";
}

export function ProgressBar({ share, hue }: { share: number; hue?: Hue }) {
  const h = hue ?? shareHue(share);
  return (
    <View
      style={{
        height: 6,
        flex: 1,
        borderRadius: 3,
        backgroundColor: colors.greySoft,
        overflow: "hidden",
      }}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100) }}
    >
      <View
        style={{
          width: `${Math.max(0, Math.min(1, share)) * 100}%`,
          height: "100%",
          borderRadius: 3,
          backgroundColor: hues[h].ink,
        }}
      />
    </View>
  );
}

/** The last seven days as dots: done, partly, missed or outside the plan. */
export function WeekStrip({ days }: { days: HomePlanWeekDay[] }) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
      {days.map((d) => {
        const done = d.state === "full";
        const partly = d.state === "partly";
        const off = d.state === "off";
        return (
          <View
            key={d.day}
            style={{ alignItems: "center", gap: 4, flex: 1 }}
            accessibilityLabel={`${d.label} ${d.dateLabel}: ${done ? "done" : partly ? "partly done" : off ? "not in the plan" : "not logged"}`}
          >
            <Text style={[type.caption, { color: colors.muted }]}>
              {d.label}
            </Text>
            <View
              style={{
                width: 30,
                height: 30,
                borderRadius: 15,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: done
                  ? hues.mint.ink
                  : partly
                    ? hues.amber.soft
                    : "transparent",
                borderWidth: done || partly ? 0 : 1,
                borderColor: colors.border,
                borderStyle: off ? "dashed" : "solid",
              }}
            >
              {done ? (
                <Ionicons name="checkmark" size={16} color={colors.panel} />
              ) : (
                <Text
                  style={[
                    type.caption,
                    { color: partly ? hues.amber.ink : colors.muted },
                  ]}
                >
                  {d.day.slice(8)}
                </Text>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Small coloured tag. */
export function Tag({
  label,
  hue,
  icon,
}: {
  label: string;
  hue: Hue;
  icon?: React.ComponentProps<typeof Ionicons>["name"];
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        backgroundColor: hues[hue].soft,
        borderRadius: 999,
        paddingHorizontal: 8,
        paddingVertical: 3,
      }}
    >
      {icon ? <Ionicons name={icon} size={12} color={hues[hue].ink} /> : null}
      <Text style={[type.caption, { color: hues[hue].ink, fontWeight: "600" }]}>
        {label}
      </Text>
    </View>
  );
}

export function TagRow({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {children}
    </View>
  );
}

/** A row for a home plan in a list: icon beside the text, a progress bar, days logged. */
export function HomePlanLine({
  kind,
  title,
  subtitle,
  logged,
  days,
  onPress,
}: {
  kind: HomePlanKind;
  title: string;
  subtitle?: string | null;
  logged: number;
  days: number;
  onPress?: () => void;
}) {
  const share = days ? logged / days : 0;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      style={({ pressed }) => [
        {
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.md,
          paddingVertical: spacing.sm,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <IconTile icon={KIND_ICON[kind]} hue={KIND_HUE[kind]} size={36} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text
          style={[type.subhead, { color: colors.ink, fontWeight: "600" }]}
          numberOfLines={1}
        >
          {title}
          {subtitle ? (
            <Text
              style={{ color: colors.muted, fontWeight: "400" }}
            >{` · ${subtitle}`}</Text>
          ) : null}
        </Text>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.sm,
          }}
        >
          <ProgressBar share={share} />
          <Text
            style={[type.caption, { color: colors.muted }]}
          >{`${logged} of ${days} days`}</Text>
        </View>
      </View>
      {onPress ? (
        <Ionicons name="chevron-forward" size={16} color={colors.muted} />
      ) : null}
    </Pressable>
  );
}
