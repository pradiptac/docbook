import { Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useColorTheme } from "@/lib/color-theme";
import { colors, radius, shadow, spacing } from "@/lib/theme";

/** Seven colour themes as swatches; the chosen one is ringed. Saved on the phone and to the account. */
export function ThemePicker() {
  const { theme, themes, setTheme } = useColorTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      style={[
        {
          flexDirection: "row",
          flexWrap: "wrap",
          rowGap: spacing.md,
          paddingVertical: spacing.md,
          paddingHorizontal: spacing.xs,
          borderRadius: radius.lg,
          backgroundColor: colors.panel,
        },
        shadow.card,
      ]}
    >
      {themes.map((t) => {
        const selected = t.key === theme;
        return (
          <Pressable
            key={t.key}
            onPress={() => setTheme(t.key)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={`${t.name} colour theme`}
            style={({ pressed }) => ({ width: "25%", alignItems: "center", gap: 6, opacity: pressed ? 0.75 : 1 })}
          >
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: 28,
                padding: 3,
                borderWidth: selected ? 2.5 : 1,
                borderColor: selected ? colors.primary : colors.border,
              }}
            >
              <View
                style={{
                  flex: 1,
                  borderRadius: 999,
                  backgroundColor: t.colors.bg,
                  backgroundImage: `linear-gradient(150deg, ${t.wash[0]} 0%, ${t.wash[3]} 100%)`,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 1,
                  borderColor: t.colors.border,
                }}
              >
                <View
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    backgroundColor: t.colors.primary,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {selected ? <Ionicons name="checkmark" size={14} color={t.colors.onPrimary} /> : null}
                </View>
              </View>
            </View>
            <Text
              style={{
                color: selected ? colors.ink : colors.muted,
                alignSelf: "stretch",
                paddingHorizontal: 2,
                fontSize: 12,
                lineHeight: 15,
                fontWeight: selected ? "600" : "500",
                textAlign: "center",
              }}
              numberOfLines={2}
            >
              {t.name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
