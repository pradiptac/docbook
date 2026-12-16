import { useCallback, useState } from "react";
import { ScrollView, Text } from "react-native";
import { useFocusEffect } from "expo-router";
import type { FamilyMemberDto } from "@docbook/api-client";
import { ApiClientError } from "@docbook/api-client";
import {
  Button,
  ErrorText,
  Field,
  Muted,
  Panel,
  Screen,
  Title,
} from "@/components/ui";
import { api } from "@/lib/api";
import { colors } from "@/lib/theme";

export default function FamilyScreen() {
  const [rows, setRows] = useState<FamilyMemberDto[]>([]);
  const [fullName, setFullName] = useState("");
  const [relationship, setRelationship] = useState("CHILD");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setRows(await api.listFamilyMembers());
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not load family members.",
      );
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function add() {
    setBusy(true);
    setError(null);
    try {
      await api.createFamilyMember({
        fullName: fullName.trim(),
        relationship,
      });
      setFullName("");
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Create failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Title>Family</Title>
      <Muted>Book for dependents using the shared family API.</Muted>
      <Panel>
        <Field
          placeholder="Full name"
          value={fullName}
          onChangeText={setFullName}
        />
        <Field
          placeholder="Relationship (e.g. CHILD)"
          value={relationship}
          onChangeText={setRelationship}
          autoCapitalize="characters"
        />
        <Button
          label="Add member"
          onPress={() => void add()}
          loading={busy}
          disabled={fullName.trim().length < 2}
        />
      </Panel>
      <ErrorText>{error}</ErrorText>
      <ScrollView contentContainerStyle={{ gap: 8 }}>
        {rows.map((row) => (
          <Panel key={row.id}>
            <Text style={{ fontWeight: "600", color: colors.ink }}>
              {row.fullName}
            </Text>
            <Text style={{ color: colors.muted }}>{row.relationship}</Text>
          </Panel>
        ))}
      </ScrollView>
    </Screen>
  );
}
