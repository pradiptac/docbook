import { router } from "expo-router";
import { Text } from "react-native";
import { Button, Muted, Panel, Screen, Title } from "@/components/ui";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

export default function HomeScreen() {
  const { me, roles } = useSession();
  const isDoctor = roles.includes("DOCTOR");

  return (
    <Screen>
      <Text style={{ color: colors.primary, fontWeight: "700", fontSize: 13 }}>
        DOCBOOK
      </Text>
      <Title>Hello, {me?.user.name ?? "there"}</Title>
      <Muted>
        Roles: {roles.join(", ") || "—"}. Patient booking uses the shared API;
        clinic/admin tools stay on web.
      </Muted>
      <Panel>
        <Button label="Find a doctor" onPress={() => router.push("/(app)/search")} />
        <Button
          label="My appointments"
          variant="ghost"
          onPress={() => router.push("/(app)/appointments")}
        />
        <Button
          label="Family members"
          variant="ghost"
          onPress={() => router.push("/(app)/family")}
        />
        {isDoctor ? (
          <Button
            label="Doctor dashboard"
            variant="ghost"
            onPress={() => router.push("/(app)/doctor-home")}
          />
        ) : null}
      </Panel>
    </Screen>
  );
}
