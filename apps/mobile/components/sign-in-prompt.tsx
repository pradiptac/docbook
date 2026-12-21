import { Pressable, Text, View } from "react-native";
import { router, usePathname } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { IconName } from "@/components/ui";
import { loginHref } from "@/lib/return-path";
import { colors, hues, radius, spacing, type, type Hue } from "@/lib/theme";

/** Shown on personal tabs (visits, inbox, more) to visitors who are not signed in. */
export function SignInPrompt({
  icon,
  hue = "teal",
  title,
  text,
}: {
  icon: IconName;
  hue?: Hue;
  title: string;
  text: string;
}) {
  const path = usePathname();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, padding: spacing.screen, justifyContent: "center", gap: spacing.lg }}>
      <View style={{ alignItems: "center", gap: spacing.md }}>
        <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: hues[hue].soft, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name={icon} size={30} color={hues[hue].ink} />
        </View>
        <Text accessibilityRole="header" style={[type.title, { color: colors.ink, textAlign: "center" }]}>
          {title}
        </Text>
        <Text style={[type.subhead, { color: colors.muted, textAlign: "center" }]}>{text}</Text>
      </View>
      <View style={{ gap: spacing.sm }}>
        <Pressable
          onPress={() => router.push(loginHref(path || "/"))}
          accessibilityRole="button"
          style={({ pressed }) => ({ alignItems: "center", minHeight: 48, justifyContent: "center", borderRadius: radius.md, backgroundColor: pressed ? colors.primaryPressed : colors.primary })}
        >
          <Text style={[type.headline, { color: colors.onPrimary }]}>Sign in</Text>
        </Pressable>
        <Pressable
          onPress={() => router.push("/(auth)/register")}
          accessibilityRole="button"
          style={({ pressed }) => ({ alignItems: "center", minHeight: 48, justifyContent: "center", borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? colors.greySoft : colors.panel })}
        >
          <Text style={[type.headline, { color: colors.ink }]}>Create a free account</Text>
        </Pressable>
        <Pressable onPress={() => router.navigate("/(app)/search")} accessibilityRole="link" style={{ alignItems: "center", paddingVertical: spacing.sm }}>
          <Text style={[type.subhead, { color: colors.primaryInk, fontWeight: "600" }]}>Find a doctor without an account</Text>
        </Pressable>
      </View>
    </View>
  );
}
