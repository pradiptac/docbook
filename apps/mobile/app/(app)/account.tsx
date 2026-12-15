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
        {roles.includes("PATIENT") ? (
          <Muted>Patient access is always free — no Docbook subscription.</Muted>
        ) : null}
        <Muted>API: {API_BASE_URL}</Muted>
      </Panel>
      {(roles.includes("CLINIC_OWNER") ||
        roles.includes("CLINIC_STAFF") ||
        roles.includes("SUPER_ADMIN")) && (
        <Panel>
          <Muted>
            Clinic OPD is available in the Clinic tab. Super Admin tools (jobs,
            DLT, plans) remain on the Docbook web app.
          </Muted>
          <Button
            label="Open clinic queue"
            variant="ghost"
            onPress={() => router.push("/(app)/clinic-queue")}
          />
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
