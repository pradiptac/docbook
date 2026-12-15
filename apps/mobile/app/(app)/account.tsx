import { router } from "expo-router";
import { Text } from "react-native";
import { Button, Muted, Panel, Screen, Title } from "@/components/ui";
import { API_BASE_URL } from "@/lib/config";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

export default function AccountScreen() {
  const { me, roles, signOut } = useSession();

  return (
    <Screen>
      <Title>Account</Title>
      <Panel>
        <Text style={{ fontWeight: "600", color: colors.ink }}>
          {me?.user.name}
        </Text>
        <Text style={{ color: colors.muted }}>{me?.user.email}</Text>
        <Muted>Roles: {roles.join(", ")}</Muted>
        <Muted>API: {API_BASE_URL}</Muted>
      </Panel>
      {(roles.includes("CLINIC_OWNER") ||
        roles.includes("CLINIC_STAFF") ||
        roles.includes("SUPER_ADMIN")) && (
        <Panel>
          <Muted>
            Clinic and admin consoles are web-first in this MVP. Open the Docbook
            web app for those workflows.
          </Muted>
        </Panel>
      )}
      <Button
        label="Sign out"
        variant="danger"
        onPress={() => {
          void (async () => {
            await signOut();
            router.replace("/(auth)/login");
          })();
        }}
      />
    </Screen>
  );
}
