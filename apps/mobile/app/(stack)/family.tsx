import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import {
  ApiClientError,
  FAMILY_RELATIONSHIPS,
  type FamilyMemberDto,
  type FamilyRelationship,
  type ChildSex,
} from "@docbook/api-client";
import {
  Button,
  ChipRow,
  ErrorText,
  Field,
  Muted,
  Panel,
  ScrollScreen,
  Title,
} from "@/components/ui";
import { api } from "@/lib/api";
import { formatCalendarDate, istIsoDate, isValidYmd } from "@/lib/format";
import { colors } from "@/lib/theme";

const RELATIONSHIP_LABELS: Record<string, string> = {
  SELF: "Self",
  PARENT: "Parent",
  SPOUSE: "Spouse",
  CHILD: "Child",
  OTHER: "Other",
};

/** Auto-insert slashes so "04032015" reads as "04/03/2015" (dd/mm/yyyy). */
function maskDob(input: string) {
  const digits = input.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

/** "04/03/2015" → "2015-03-04" for the API; "" when empty. */
function dobYmd(value: string) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : value;
}

function dobError(display: string): string | null {
  if (!display) return null;
  const value = dobYmd(display);
  if (!isValidYmd(value)) return "Enter date of birth as dd/mm/yyyy.";
  if (value > istIsoDate()) return "Date of birth can't be in the future.";
  if (value < "1900-01-01") return "Check the year of birth.";
  return null;
}

export default function FamilyScreen() {
  const [rows, setRows] = useState<FamilyMemberDto[]>([]);
  const [fullName, setFullName] = useState("");
  const [relationship, setRelationship] = useState<FamilyRelationship>("CHILD");
  const [sex, setSex] = useState<ChildSex | null>(null);
  const [dob, setDob] = useState("");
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

  const dobProblem = dob.length === 10 ? dobError(dob) : null;
  const dobIncomplete = dob.length > 0 && dob.length < 10;

  async function add() {
    const problem = dobError(dob);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.createFamilyMember({
        fullName: fullName.trim(),
        relationship,
        ...(dob ? { dateOfBirth: dobYmd(dob) } : {}),
        ...(relationship === "CHILD" && sex ? { sex } : {}),
      });
      setFullName("");
      setDob("");
      setSex(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not add member.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollScreen>
      <Muted>Add the people you book visits for.</Muted>
      <Panel>
        <Field
          placeholder="Full name"
          value={fullName}
          onChangeText={setFullName}
          autoComplete="name"
        />
        <Text style={{ color: colors.muted, fontSize: 13, fontWeight: "600" }}>
          Relationship
        </Text>
        <View
          style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
          accessibilityRole="radiogroup"
        >
          {FAMILY_RELATIONSHIPS.map((value) => {
            const active = value === relationship;
            return (
              <Pressable
                key={value}
                onPress={() => setRelationship(value)}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                style={{
                  minHeight: 40,
                  paddingHorizontal: 14,
                  borderRadius: 999,
                  borderWidth: 1,
                  justifyContent: "center",
                  borderColor: active ? colors.primary : colors.border,
                  backgroundColor: active ? colors.primarySoft : colors.panel,
                }}
              >
                <Text
                  style={{
                    color: active ? colors.primary : colors.ink,
                    fontWeight: active ? "700" : "500",
                  }}
                >
                  {RELATIONSHIP_LABELS[value]}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={{ color: colors.muted, fontSize: 13, fontWeight: "600" }}>
          Date of birth (optional)
        </Text>
        <Field
          placeholder="dd/mm/yyyy"
          value={dob}
          onChangeText={(v) => setDob(maskDob(v))}
          keyboardType="number-pad"
          maxLength={10}
        />
        {dobProblem ? <ErrorText>{dobProblem}</ErrorText> : null}
        {relationship === "CHILD" ? (
          <>
            <Text style={{ color: colors.muted, fontSize: 13, fontWeight: "600" }}>
              Girl or boy (for growth charts)
            </Text>
            <ChipRow
              options={[
                { value: "female" as const, label: "Girl" },
                { value: "male" as const, label: "Boy" },
              ]}
              value={sex}
              onChange={setSex}
            />
          </>
        ) : null}
        <Muted>Used for age-based reminders such as vaccines, and a child&apos;s growth and milestones.</Muted>
        <Button
          label="Add member"
          onPress={() => void add()}
          loading={busy}
          disabled={fullName.trim().length < 2 || dobIncomplete || Boolean(dobProblem)}
        />
      </Panel>
      <ErrorText>{error}</ErrorText>
      {rows.map((row) => (
        <Panel key={row.id} style={{ gap: 4 }}>
          <Text style={{ fontWeight: "600", color: colors.ink }}>{row.fullName}</Text>
          <Text style={{ color: colors.muted }}>
            {RELATIONSHIP_LABELS[row.relationship] ?? row.relationship}
            {row.dateOfBirth
              ? ` · Born ${formatCalendarDate(row.dateOfBirth, { weekday: false, year: true })}`
              : ""}
          </Text>
        </Panel>
      ))}
    </ScrollScreen>
  );
}
