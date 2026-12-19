import { useEffect, useState } from "react";
import { Redirect, Tabs } from "expo-router";
import {
  ActivityIndicator,
  Text,
  View,
  type ColorValue,
} from "react-native";
import { OfflineBanner, OfflineScreen } from "@/components/offline";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

export default function AppLayout() {
  const { loading, me, roles, offline } = useSession();
  const isDoctor = roles.includes("DOCTOR");
  const isClinic =
    roles.includes("CLINIC_OWNER") || roles.includes("CLINIC_STAFF");
  const isAdmin = roles.includes("SUPER_ADMIN");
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
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.bg,
        }}
      >
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (!me && offline) return <OfflineScreen />;
  if (!me) return <Redirect href="/(auth)/login" />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
    <OfflineBanner />
    <Tabs
      screenOptions={{
        ...(offline && me ? { headerStatusBarHeight: 0 } : {}),
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        tabBarActiveTintColor: colors.primary,
        tabBarStyle: { backgroundColor: colors.bg },
        tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color }) => <TabGlyph label="H" color={color} />,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: "Search",
          tabBarIcon: ({ color }) => <TabGlyph label="S" color={color} />,
        }}
      />
      <Tabs.Screen
        name="appointments"
        options={{
          title: "Visits",
          tabBarIcon: ({ color }) => <TabGlyph label="V" color={color} />,
        }}
      />
      <Tabs.Screen
        name="doctor-home"
        options={{
          title: "Doctor",
          href: isDoctor ? undefined : null,
          tabBarIcon: ({ color }) => <TabGlyph label="D" color={color} />,
        }}
      />
      <Tabs.Screen
        name="clinic-queue"
        options={{
          title: "Clinic",
          href: isClinic || isAdmin ? undefined : null,
          tabBarIcon: ({ color }) => <TabGlyph label="C" color={color} />,
        }}
      />
      <Tabs.Screen
        name="admin-home"
        options={{
          title: "Admin",
          href: isAdmin ? undefined : null,
          tabBarIcon: ({ color }) => <TabGlyph label="+" color={color} />,
        }}
      />
      <Tabs.Screen
        name="inbox"
        options={{
          title: "Inbox",
          tabBarBadge: unread ? (unread > 99 ? "99+" : unread) : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.primary },
          tabBarIcon: ({ color }) => <TabGlyph label="I" color={color} />,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: "Account",
          tabBarIcon: ({ color }) => <TabGlyph label="A" color={color} />,
        }}
      />
      <Tabs.Screen
        name="doctor-appointments"
        options={{ href: null, title: "Doctor visits" }}
      />
      <Tabs.Screen name="family" options={{ href: null, title: "Family" }} />
      <Tabs.Screen name="waitlist" options={{ href: null, title: "Waitlist" }} />
      <Tabs.Screen name="health" options={{ href: null, title: "Health record" }} />
      <Tabs.Screen name="medicines" options={{ href: null, title: "Medicines" }} />
      <Tabs.Screen name="vaccines" options={{ href: null, title: "Vaccines" }} />
    </Tabs>
    </View>
  );
}

function TabGlyph({
  label,
  color,
}: {
  label: string;
  color: ColorValue;
}) {
  return (
    <Text style={{ color, fontWeight: "700", fontSize: 13 }}>{label}</Text>
  );
}
