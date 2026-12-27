import { useState } from "react";
import type React from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { router, type Href, type Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { IconTile, type IconName } from "@/components/ui";
import { colors, hues, shadow, spacing, type Hue } from "@/lib/theme";

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>>[0];

/** One shortcut in the sheet the centre "+" opens. */
export type PlusAction = { label: string; hint?: string; icon: IconName; hue: Hue; href: Href };

/**
 * White, round-topped tab bar with a raised teal "+" in the middle. The "+"
 * opens a short sheet of the most common things to start for this role, or
 * goes straight there when there is only one.
 */
export function DocbookTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  visible,
  actions,
}: TabBarProps & { visible: string[]; actions: PlusAction[] }) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const routes = state.routes.filter((r) => visible.includes(r.name));
  const focusedKey = state.routes[state.index]?.key;
  const mid = actions.length ? Math.ceil(routes.length / 2) : -1;

  const items = routes.map((route) => {
    const { options } = descriptors[route.key]!;
    const focused = route.key === focusedKey;
    const color = focused ? colors.primary : colors.muted;
    const label = typeof options.title === "string" ? options.title : route.name;
    const badge = options.tabBarBadge;
    const onPress = () => {
      const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
      if (!focused && !event.defaultPrevented) navigateToTab(route.key);
    };
    return (
      <Pressable
        key={route.key}
        onPress={onPress}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={label}
        style={({ pressed }) => ({ flex: 1, alignItems: "center", gap: 3, paddingTop: 10, opacity: pressed ? 0.7 : 1 })}
      >
        <View>
          {options.tabBarIcon?.({ focused, color, size: 23 })}
          {badge != null ? (
            <View
              style={{
                position: "absolute",
                top: -4,
                right: -10,
                minWidth: 18,
                height: 18,
                borderRadius: 9,
                paddingHorizontal: 4,
                backgroundColor: colors.primary,
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 2,
                borderColor: colors.panel,
              }}
            >
              <Text style={{ color: colors.onPrimary, fontSize: 10, fontWeight: "700" }}>{String(badge)}</Text>
            </View>
          ) : null}
        </View>
        <Text style={{ color, fontSize: 11, fontWeight: focused ? "600" : "500" }} numberOfLines={1}>
          {label}
        </Text>
      </Pressable>
    );
  });

  const go = (href: Href) => {
    setOpen(false);
    router.push(href);
  };

  const plus = (
    <View key="plus" style={{ flex: 1, alignItems: "center" }}>
      <Pressable
        onPress={() => (actions.length === 1 ? go(actions[0]!.href) : setOpen(true))}
        accessibilityRole="button"
        accessibilityLabel={actions.length === 1 ? actions[0]!.label : "Start something new"}
        style={({ pressed }) => [
          {
            width: 58,
            height: 58,
            borderRadius: 29,
            marginTop: -22,
            backgroundColor: pressed ? colors.primaryPressed : colors.primary,
            backgroundImage: pressed ? undefined : `linear-gradient(150deg, ${colors.primaryBright} 0%, ${colors.primary} 100%)`,
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 4,
            borderColor: colors.panel,
          },
          shadow.raised,
        ]}
      >
        <Ionicons name="add" size={30} color={colors.onPrimary} />
      </Pressable>
    </View>
  );

  if (mid >= 0) items.splice(mid, 0, plus);

  return (
    <>
      <View
        style={[
          {
            flexDirection: "row",
            backgroundColor: colors.panel,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            paddingBottom: Math.max(insets.bottom, 8),
            paddingHorizontal: spacing.xs,
            minHeight: 64,
          },
          shadow.bar,
        ]}
      >
        {items}
      </View>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          onPress={() => setOpen(false)}
          accessibilityLabel="Close"
          style={{ flex: 1, backgroundColor: "rgba(15, 42, 40, 0.28)", justifyContent: "flex-end" }}
        >
          <Pressable
            onPress={() => undefined}
            style={{
              backgroundColor: colors.panel,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              padding: spacing.screen,
              paddingBottom: Math.max(insets.bottom, 16) + spacing.sm,
              gap: spacing.md,
            }}
          >
            <View style={{ alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border }} />
            <Text style={{ color: colors.ink, fontSize: 18, fontWeight: "600" }}>Start something new</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              {actions.map((a) => (
                <Pressable
                  key={a.label}
                  onPress={() => go(a.href)}
                  accessibilityRole="button"
                  style={({ pressed }) => ({
                    flexBasis: "47%",
                    flexGrow: 1,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: spacing.sm + 2,
                    padding: spacing.md,
                    borderRadius: 18,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: pressed ? colors.greySoft : colors.panel,
                  })}
                >
                  <IconTile icon={a.icon} tone={a.hue} size={40} />
                  <View style={{ flex: 1, gap: 1 }}>
                    <Text style={{ color: colors.ink, fontSize: 14, fontWeight: "600" }} numberOfLines={2}>
                      {a.label}
                    </Text>
                    {a.hint ? (
                      <Text style={{ color: colors.muted, fontSize: 12 }} numberOfLines={2}>
                        {a.hint}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
              ))}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

/** Bell with the unread count, top right of each tab for patients and doctors. */
export function InboxBell({ unread }: { unread: number }) {
  return (
    <Pressable
      onPress={() => router.push("/(app)/inbox")}
      accessibilityRole="button"
      accessibilityLabel={unread ? `Inbox, ${unread} unread` : "Inbox"}
      hitSlop={6}
      style={({ pressed }) => ({
        width: 42,
        height: 42,
        borderRadius: 21,
        marginRight: 14,
        backgroundColor: pressed ? colors.greySoft : colors.panel,
        alignItems: "center",
        justifyContent: "center",
        boxShadow: "0px 4px 12px rgba(20, 70, 66, 0.08)",
      })}
    >
      <Ionicons name="notifications-outline" size={20} color={colors.ink} />
      {unread ? (
        <View
          style={{
            position: "absolute",
            top: 6,
            right: 6,
            minWidth: 16,
            height: 16,
            borderRadius: 8,
            paddingHorizontal: 3,
            backgroundColor: hues.peach.ink,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ color: colors.onPrimary, fontSize: 9, fontWeight: "700" }}>{unread > 99 ? "99+" : unread}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}
