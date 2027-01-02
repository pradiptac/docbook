import { useEffect, useState } from "react";
import { Tabs } from "expo-router";
import { ActivityIndicator, AppState, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { OfflineBanner, OfflineScreen } from "@/components/offline";
import { DocbookTabBar, InboxBell, type PlusAction } from "@/components/tab-bar";
import type { IconName } from "@/components/ui";
import { api } from "@/lib/api";
import { syncOnOpen } from "@/lib/phone-health";
import { useSession } from "@/lib/session";
import { colors, wash } from "@/lib/theme";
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
  // Patients and doctors reach the Inbox from the bell at the top of each tab.
  { name: "inbox", title: "Inbox", icon: "notifications-outline", iconActive: "notifications", in: ["clinic", "admin"] },
  { name: "more", title: "More", icon: "grid-outline", iconActive: "grid", in: ["patient", "doctor", "clinic", "admin"] },
];

/** What the raised "+" in the tab bar starts, per workspace (existing screens only). */
function plusActions(workspace: Workspace, signedIn: boolean): PlusAction[] {
  if (workspace === "patient") {
    if (!signedIn) return [{ label: "Find a doctor", icon: "search", hue: "teal", href: "/(app)/search" }];
    return [
      { label: "Book a visit", hint: "Find a doctor", icon: "calendar-outline", hue: "teal", href: "/(app)/search" },
      { label: "Video consult", hint: "Talk to a doctor now", icon: "videocam-outline", hue: "lavender", href: "/consult" },
      { label: "Add a reading", hint: "BP, sugar, weight", icon: "pulse-outline", hue: "rose", href: "/health?tab=vitals" },
      { label: "Add a report", hint: "Lab report or scan", icon: "document-attach-outline", hue: "sky", href: "/health" },
    ];
  }
  if (workspace === "doctor") {
    return [
      { label: "Instant consults", icon: "flash-outline", hue: "amber", href: "/instant" },
      { label: "Prescriptions", icon: "document-text-outline", hue: "sky", href: "/prescriptions" },
      { label: "Leave and hours", icon: "cafe-outline", hue: "peach", href: "/schedule-exceptions" },
      { label: "Slots", icon: "time-outline", hue: "mint", href: "/slots" },
    ];
  }
  if (workspace === "clinic") {
    return [
      { label: "Add a walk-in", icon: "person-add-outline", hue: "teal", href: "/(app)/clinic-queue?walkin=1" },
      { label: "Patients", icon: "people-outline", hue: "sky", href: "/clinic-patients" },
      { label: "Staff roster", icon: "calendar-number-outline", hue: "lavender", href: "/roster" },
      { label: "Attendance", icon: "finger-print-outline", hue: "peach", href: "/attendance" },
    ];
  }
  return [];
}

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

  // Steps and the rest from the phone health app, when this phone is connected.
  const patientId = workspace === "patient" && !offline ? (me?.user.id ?? null) : null;
  useEffect(() => {
    if (!patientId) return;
    void syncOnOpen(patientId);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") void syncOnOpen(patientId);
    });
    return () => sub.remove();
  }, [patientId]);

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!me && offline) return <OfflineScreen />;

  return (
    <View style={[{ flex: 1 }, wash]}>
      <OfflineBanner />
      <Tabs
        backBehavior="history"
        tabBar={(props) => (
          <DocbookTabBar
            {...props}
            visible={TABS.filter((t) => t.in.includes(workspace) && (me || t.name !== "inbox")).map((t) => t.name)}
            actions={plusActions(workspace, !!me)}
          />
        )}
        screenOptions={{
          ...(offline && me ? { headerStatusBarHeight: 0 } : {}),
          headerStyle: { backgroundColor: colors.bg },
          headerTitleStyle: { color: colors.ink, fontWeight: "600" },
          headerShadowVisible: false,
          headerRight:
            me && (workspace === "patient" || workspace === "doctor") ? () => <InboxBell unread={unread} /> : undefined,
          // Opaque: inactive tabs stay mounted underneath the active one.
          sceneStyle: wash,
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
                    headerRight: undefined,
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
