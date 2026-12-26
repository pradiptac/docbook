import { useState } from "react";
import { Linking, Text, View } from "react-native";
import { Stack } from "expo-router";
import type {
  DoctorOlderCareView,
  OlderCallOutcome,
  OlderPatientRow,
} from "@docbook/api-client";
import { IconTile } from "@/components/habits";
import { Tag, TagRow } from "@/components/home-plans";
import {
  FlagTags,
  LastCall,
  OUTCOME_STYLE,
  Stat,
  StatGrid,
} from "@/components/older-care";
import {
  Button,
  Chip,
  ErrorText,
  Field,
  Muted,
  Notice,
  Panel,
  ScrollScreen,
  SectionTitle,
  StateView,
} from "@/components/ui";
import { api } from "@/lib/api";
import { colors, spacing, type } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

/** Plan M4: older patients who may need a call (falls, fall-risk, unwell days, missed check-ins), with call notes. */
export default function OlderPatientsScreen() {
  const data = useLoad<DoctorOlderCareView>(
    () => api.getDoctorOlderCare(),
    [],
    { fallback: "Could not load older patients." },
  );
  const v = data.data;
  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "Older patients", headerTitle: "Older patients" }}
      />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {v ? (
          <>
            <Muted>
              Patients you have seen who use the daily check-in or the falls
              tools. Note each call so your team can see it.
            </Muted>
            <StatGrid>
              <Stat
                icon="people-outline"
                hue="mint"
                value={v.counts.tracked}
                label={`Followed (${v.counts.usingCheckin} use the check-in)`}
              />
              <Stat
                icon="walk-outline"
                hue="peach"
                value={v.counts.falls30}
                label="Had a fall in 30 days"
              />
              <Stat
                icon="speedometer-outline"
                hue="amber"
                value={v.counts.highRisk}
                label="Higher fall-risk score"
              />
              <Stat
                icon="call-outline"
                hue="sky"
                value={v.counts.callsMonth}
                label="Calls noted this month"
              />
            </StatGrid>
            {v.counts.callsMonth ? (
              <TagRow>
                {v.byOutcome
                  .filter((o) => o.count)
                  .map((o) => (
                    <Tag
                      key={o.key}
                      label={`${o.label}: ${o.count}`}
                      hue={OUTCOME_STYLE[o.key].hue}
                      icon={OUTCOME_STYLE[o.key].icon}
                    />
                  ))}
              </TagRow>
            ) : null}
            <SectionTitle>To look at ({v.flagged.length})</SectionTitle>
            {v.flagged.length ? (
              v.flagged.map((r) => (
                <PatientCard
                  key={r.patientUserId}
                  row={r}
                  outcomes={v.outcomes}
                  onSaved={data.setData}
                />
              ))
            ) : (
              <Notice tone="mint">Nobody needs a call right now.</Notice>
            )}
            {v.called.length ? (
              <>
                <SectionTitle>
                  Called in the last 7 days ({v.called.length})
                </SectionTitle>
                {v.called.map((r) => (
                  <PatientCard
                    key={r.patientUserId}
                    row={r}
                    outcomes={v.outcomes}
                    onSaved={data.setData}
                  />
                ))}
              </>
            ) : null}
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}

function PatientCard({
  row,
  outcomes,
  onSaved,
}: {
  row: OlderPatientRow;
  outcomes: DoctorOlderCareView["outcomes"];
  onSaved: (v: DoctorOlderCareView) => void;
}) {
  const handle = useErrorHandler();
  const [open, setOpen] = useState(false);
  const [outcome, setOutcome] = useState<OlderCallOutcome | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!outcome) return;
    setBusy(true);
    setError(null);
    try {
      const next = await api.logOlderCareCall({
        patientUserId: row.patientUserId,
        outcome,
        note: note.trim() || undefined,
      });
      setOpen(false);
      setOutcome(null);
      setNote("");
      onSaved(next);
    } catch (e) {
      setError(handle(e, "Could not save the call."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel style={{ gap: spacing.sm }}>
      <View
        style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}
      >
        <IconTile
          icon={
            row.flags.length ? "heart-half-outline" : "checkmark-circle-outline"
          }
          hue={row.flags.length ? "peach" : "mint"}
          size={36}
        />
        <Text style={[type.headline, { color: colors.ink, flex: 1 }]}>
          {row.name}
        </Text>
      </View>
      {row.flags.length ? <FlagTags flags={row.flags} /> : null}
      <LastCall row={row} />
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        {row.phone ? (
          <Button
            flex
            compact
            variant="ghost"
            label="Call"
            onPress={() => void Linking.openURL(`tel:${row.phone}`)}
          />
        ) : null}
        <Button
          flex
          compact
          label="Note a call"
          onPress={() => setOpen((o) => !o)}
        />
      </View>
      {open ? (
        <View style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {outcomes.map((o) => (
              <Chip
                key={o.key}
                label={o.label}
                selected={outcome === o.key}
                onPress={() => setOutcome(o.key)}
              />
            ))}
          </View>
          <Field
            placeholder="Note (optional)"
            value={note}
            onChangeText={setNote}
            maxLength={300}
          />
          <ErrorText>{error}</ErrorText>
          <Button
            label="Save"
            disabled={!outcome}
            loading={busy}
            onPress={() => void save()}
          />
        </View>
      ) : null}
    </Panel>
  );
}
