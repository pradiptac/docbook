import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { IconTile, Panel, type IconName } from "@/components/ui";
import { colors, type Hue } from "@/lib/theme";

/** Icon and colour of each topic, like the website. */
export const GROUP_ICON: Record<string, { icon: IconName; hue: Hue }> = {
  blood: { icon: "water-outline", hue: "rose" },
  sugar: { icon: "cube-outline", hue: "amber" },
  cholesterol: { icon: "pulse-outline", hue: "peach" },
  liver: { icon: "leaf-outline", hue: "mint" },
  kidney: { icon: "filter-outline", hue: "lavender" },
  minerals: { icon: "diamond-outline", hue: "sky" },
  thyroid: { icon: "sparkles-outline", hue: "teal" },
  vitamins: { icon: "nutrition-outline", hue: "mint" },
  hormones: { icon: "git-branch-outline", hue: "lavender" },
  heart: { icon: "heart-outline", hue: "rose" },
  infection: { icon: "bug-outline", hue: "amber" },
  immune: { icon: "shield-checkmark-outline", hue: "sky" },
  urine: { icon: "flask-outline", hue: "teal" },
};

/** One part of a test page: icon beside the heading, text below. */
export function GuideSection({ icon, hue, title, children }: { icon: IconName; hue: Hue; title: string; children: ReactNode }) {
  return (
    <Panel style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <IconTile icon={icon} tone={hue} size={36} />
        <Text accessibilityRole="header" style={{ color: colors.ink, fontSize: 17, fontWeight: "700", flex: 1 }}>
          {title}
        </Text>
      </View>
      {children}
    </Panel>
  );
}

export function GuideText({ children }: { children: ReactNode }) {
  return <Text style={{ color: colors.ink, fontSize: 15, lineHeight: 22 }}>{children}</Text>;
}

export function GuideLines({ items }: { items: string[] }) {
  return (
    <View style={{ gap: 6 }}>
      {items.map((x) => (
        <View key={x} style={{ flexDirection: "row", gap: 8 }}>
          <GuideText>•</GuideText>
          <View style={{ flex: 1 }}>
            <GuideText>{x}</GuideText>
          </View>
        </View>
      ))}
    </View>
  );
}
