import { Redirect } from "expo-router";
import { View } from "react-native";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

export default function Index() {
  const { loading, me } = useSession();

  // Root splash animation covers the boot state; keep a brand-colored shell.
  if (loading) {
    return <View style={{ flex: 1, backgroundColor: colors.splashBg }} />;
  }

  if (!me) return <Redirect href="/(auth)/login" />;
  return <Redirect href="/(app)" />;
}
