import { useEffect, useState } from "react";
import { Tabs } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { OfflineBanner, OfflineScreen } from "@/components/offline";
import type { IconName } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";
import { useWorkspace, type Workspace } from "@/lib/workspace";

type TabDef = {
  name: string;
  title: string;
  icon: IconName;
  iconActive: IconName;
  in: Workspace[];
  /** Screens that draw their own greeting hide the tab header. */
  noHeader?: boolean;
};

/** Up to five tabs per workspace; everything else lives under More. */
const TABS: TabDef[] = [
  { name: "index", title: "Home", icon: "home-outline", iconActive: "home", in: ["patient"], noHeader: true },
  { name: "search", title: "Find", icon: "search-outline", iconActive: "search", in: ["patient"] },
  { name: "appointments", title: "Visits", icon: "calendar-outline", iconActive: "calendar", in: ["patient"] },
  { name: "doctor-home", title: "Today", icon: "sunny-outline", iconActive: "sunny", in: ["doctor"] },
  { name: "doctor-appointments", title: "Schedule", icon: "calendar-outline", iconActive: "calendar", in: ["doctor"] },
  { name: "doctor-messages", title: "Messages", icon: "chatbubbles-outline", iconActive: "chatbubbles", in: ["doctor"] },
  { name: "front-desk", title: "Front desk", icon: "people-outline", iconActive: "people", in: ["clinic"] },
  { name: "clinic-queue", title: "Queue", icon: "list-outline", iconActive: "list", in: ["clinic"] },
  { name: "admin-home", title: "Admin", icon: "shield-checkmark-outline", iconActive: "shield-checkmark", in: ["admin"] },
  { name: "inbox", title: "Inbox", icon: "notifications-outline", iconActive: "notifications", in: ["patient", "doctor", "clinic", "admin"] },
  { name: "more", title: "More", icon: "grid-outline", iconActive: "grid", in: ["patient", "doctor", "clinic", "admin"] },
];

export default function AppLayout() {
  const { loading, me, offline } = useSession();
  const { workspace } = useWorkspace();
  const [unread, setUnread] = useState(0);

  // Light poll for the Inbox badge while the app is open.
  useEffect(() => {
    if (!me || offline) return;
    let live = true;
    const tick = () =>
      api
        .unreadInboxCount()
        .then((r) => live && setUnread(r.unread))
        .catch(() => null);
    void tick();
    const id = setInterval(tick, 60_000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [me, offline]);

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!me && offline) return <OfflineScreen />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <OfflineBanner />
      <Tabs
        backBehavior="history"
        screenOptions={{
          ...(offline && me ? { headerStatusBarHeight: 0 } : {}),
          headerStyle: { backgroundColor: colors.bg },
          headerTitleStyle: { color: colors.ink, fontWeight: "700" },
          headerShadowVisible: false,
          sceneStyle: { backgroundColor: colors.bg },
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: { backgroundColor: colors.panel, borderTopColor: colors.border },
          tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
        }}
      >
        {TABS.map((t) => (
          <Tabs.Screen
            key={t.name}
            name={t.name}
            options={{
              title: t.title,
              headerShown: !t.noHeader,
              // Visitors see Home, Find, Visits and More; Inbox needs an account.
              href: t.in.includes(workspace) && (me || t.name !== "inbox") ? undefined : null,
              tabBarIcon: ({ color, focused, size }) => (
                <Ionicons name={focused ? t.iconActive : t.icon} size={size ?? 22} color={String(color)} />
              ),
              ...(t.name === "inbox"
                ? {
                    tabBarBadge: unread ? (unread > 99 ? "99+" : unread) : undefined,
                    tabBarBadgeStyle: { backgroundColor: colors.primary },
                  }
                : {}),
            }}
          />
        ))}
      </Tabs>
    </View>
  );
}
