import { Redirect } from "expo-router";
import { View } from "react-native";
import { OfflineScreen } from "@/components/offline";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

export default function Index() {
  const { loading, me, offline } = useSession();

  // Root splash animation covers the boot state; keep a brand-colored shell.
  if (loading) {
    return <View style={{ flex: 1, backgroundColor: colors.splashBg }} />;
  }

  // Stored session but no network yet: keep it, don't bounce to sign-in.
  if (!me && offline) return <OfflineScreen />;
  // Visitors start on the public home, like the website; sign-in comes when booking.
  return <Redirect href="/(app)" />;
}
