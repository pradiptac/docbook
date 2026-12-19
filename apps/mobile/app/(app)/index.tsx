import { router } from "expo-router";
import { Text } from "react-native";
import { Button, Muted, Panel, Screen, Title } from "@/components/ui";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

export default function HomeScreen() {
  const { me, roles } = useSession();
  const isDoctor = roles.includes("DOCTOR");
  const isClinic =
    roles.includes("CLINIC_OWNER") ||
    roles.includes("CLINIC_STAFF") ||
    roles.includes("SUPER_ADMIN");

  return (
    <Screen>
      <Text style={{ color: colors.primary, fontWeight: "700", fontSize: 13 }}>
        DOCBOOK
      </Text>
      <Title>Hello, {me?.user.name ?? "there"}</Title>
      <Muted>Roles: {roles.join(", ") || "—"}.</Muted>
      <Panel>
        <Button label="Find a doctor" onPress={() => router.push("/(app)/search")} />
        <Button
          label="My appointments"
          variant="ghost"
          onPress={() => router.push("/(app)/appointments")}
        />
        <Button
          label="Today's medicines"
          variant="ghost"
          onPress={() => router.push("/(app)/medicines")}
        />
        <Button
          label="Health record"
          variant="ghost"
          onPress={() => router.push("/(app)/health")}
        />
        <Button
          label="Vaccines"
          variant="ghost"
          onPress={() => router.push("/(app)/vaccines")}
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
        {isClinic ? (
          <Button
            label="Clinic OPD queue"
            variant="ghost"
            onPress={() => router.push("/(app)/clinic-queue")}
          />
        ) : null}
      </Panel>
    </Screen>
  );
}
