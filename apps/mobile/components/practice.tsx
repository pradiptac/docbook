import { Text, View } from "react-native";
import type { PracticeScope } from "@docbook/api-client";
import { useWorkspace } from "@/lib/workspace";
import { colors, hues, type Hue } from "@/lib/theme";

/** Doctor or clinic tools follow the workspace the user is in. */
export function usePracticeScope(): PracticeScope {
  const { workspace } = useWorkspace();
  return workspace === "clinic" ? "clinic" : "doctor";
}

/** Small bar chart for monthly counts or recent readings. */
export function MiniBars({
  values,
  hue = "teal",
  labels,
}: {
  values: number[];
  hue?: Hue;
  labels?: string[];
}) {
  const max = Math.max(1, ...values);
  return (
    <View style={{ gap: 4 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          gap: 3,
          height: 48,
        }}
      >
        {values.map((v, i) => (
          <View
            key={i}
            style={{
              flex: 1,
              height: Math.max(3, Math.round((v / max) * 48)),
              borderRadius: 3,
              backgroundColor: v ? hues[hue].ink : colors.border,
              opacity: v ? 0.85 : 1,
            }}
          />
        ))}
      </View>
      {labels ? (
        <View style={{ flexDirection: "row", gap: 3 }}>
          {labels.map((l, i) => (
            <Text
              key={i}
              style={{
                flex: 1,
                textAlign: "center",
                fontSize: 10,
                color: colors.muted,
              }}
            >
              {l}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** A big number with a label, coloured by hue. */
export function StatTile({
  label,
  value,
  hint,
  hue,
}: {
  label: string;
  value: string | number;
  hint?: string;
  hue: Hue;
}) {
  return (
    <View
      style={{
        flexBasis: "47%",
        flexGrow: 1,
        borderRadius: 14,
        padding: 12,
        backgroundColor: hues[hue].soft,
        gap: 2,
      }}
    >
      <Text style={{ fontSize: 22, fontWeight: "700", color: hues[hue].ink }}>
        {value}
      </Text>
      <Text style={{ fontSize: 12, color: colors.ink }}>{label}</Text>
      {hint ? (
        <Text style={{ fontSize: 11, color: colors.muted }}>{hint}</Text>
      ) : null}
    </View>
  );
}
