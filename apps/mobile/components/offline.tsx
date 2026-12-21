import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Muted, Screen, Title } from "@/components/ui";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

/** Shown when a stored session exists but the server can't be reached yet. */
export function OfflineScreen() {
  const { refresh } = useSession();
  return (
    <Screen style={{ justifyContent: "center" }}>
      <Title>You're offline</Title>
      <Muted>
        You're still signed in. We'll reconnect to DoctorX automatically when
        your connection is back.
      </Muted>
      <Button label="Try again" variant="ghost" onPress={() => void refresh()} />
    </Screen>
  );
}

/** Slim, calm notice while working from the last saved account details. */
export function OfflineBanner() {
  const { offline, me } = useSession();
  const insets = useSafeAreaInsets();
  if (!offline || !me) return null;
  // Sits above the tab headers, which drop their own status-bar inset meanwhile.
  return (
    <View
      style={{
        backgroundColor: colors.primarySoft,
        paddingHorizontal: 16,
        paddingTop: insets.top + 6,
        paddingBottom: 6,
      }}
      accessibilityRole="alert"
    >
      <Text style={{ color: colors.ink, fontSize: 13 }}>
        Offline — some details may be out of date. Reconnecting…
      </Text>
    </View>
  );
}
