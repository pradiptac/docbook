import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { Stack } from "expo-router";
import type {
  DoctorProcedurePlanView,
  DoctorProceduresView,
  ProcedureBoardView,
} from "@docbook/api-client";
import { IconTile } from "@/components/habits";
import { PainStrip, ProcedureCalendar, ProcedureOutcomes, Tag } from "@/components/procedures";
import {
  Button,
  ButtonRow,
  ErrorText,
  LinkButton,
  Muted,
  Notice,
  Panel,
  ScrollScreen,
  SectionTitle,
  StateView,
} from "@/components/ui";
import { api } from "@/lib/api";
import { openSignedFile } from "@/lib/files";
import { openDocbookHref } from "@/lib/routes";
import { colors, hues, spacing, type } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const LEVEL: Record<string, string> = {
  none: "none",
  some: "a little",
  heavy: "a lot",
  same: "same or less",
  worse: "getting worse",
};

function PlanRow({ p, onChanged }: { p: DoctorProcedurePlanView; onChanged: () => void }) {
  const handle = useErrorHandler();
  const [open, setOpen] = useState((p.recovery?.warnings ?? 0) > 0);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const r = p.recovery;

  async function setStatus(status: "done" | "cancelled") {
    setBusy(status);
    setError(null);
    try {
      await api.setProcedureStatus(p.id, status);
      onChanged();
    } catch (err) {
      setError(handle(err, "Could not change the procedure."));
    } finally {
      setBusy(null);
    }
  }

  function confirmCancel() {
    Alert.alert("Cancel this procedure?", `${p.patientName} will be told that ${p.title} is cancelled.`, [
      { text: "Keep it", style: "cancel" },
      { text: "Cancel procedure", style: "destructive", onPress: () => void setStatus("cancelled") },
    ]);
  }

  return (
    <Panel style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" }}>
        <IconTile icon="calendar-outline" hue="peach" />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: colors.ink }]}>{p.title}</Text>
          <Muted>{`${p.patientName}${p.forName ? ` (for ${p.forName})` : ""}`}</Muted>
          <Text style={[type.body, { color: colors.ink }]}>{p.whenLabel}</Text>
          {p.place ? <Muted>{p.place}</Muted> : null}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
            {p.status === "planned" ? (
              <Tag
                label={!p.sentAt ? "Draft" : p.acknowledgedAt ? "Sheet read" : "Sent, not read yet"}
                hue={!p.sentAt ? "grey" : p.acknowledgedAt ? "lavender" : "sky"}
              />
            ) : (
              <Tag label={p.status === "done" ? "Done" : "Cancelled"} hue={p.status === "done" ? "mint" : "grey"} />
            )}
            {p.steps.length ? (
              <Tag
                label={`${p.checkedCount} of ${p.steps.length} steps ticked`}
                hue={p.checkedCount === p.steps.length ? "mint" : "amber"}
              />
            ) : null}
          </View>
        </View>
      </View>
      {r ? (
        <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: spacing.sm, gap: 6 }}>
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <Text style={[type.body, { color: colors.ink, fontWeight: "700" }]}>Recovery</Text>
            <Muted>
              {r.day == null
                ? `${r.days} days of check-ins after`
                : r.active
                  ? `Day ${r.day} of ${r.days}`
                  : `Check-ins ended (${r.checkins.length} of ${r.days + 1} days)`}
            </Muted>
            {r.warnings ? (
              <Tag label={`${r.warnings} day${r.warnings === 1 ? "" : "s"} with warning signs`} hue="rose" />
            ) : null}
          </View>
          {r.checkins.length ? (
            <>
              <PainStrip pains={r.checkins.map((c) => ({ day: c.day, pain: c.pain, warn: c.warn }))} />
              <LinkButton
                label={open ? "Hide check-ins" : "Show check-ins"}
                onPress={() => setOpen((o) => !o)}
              />
              {open
                ? [...r.checkins].reverse().map((c) => (
                    <View
                      key={c.id}
                      style={{
                        backgroundColor: c.warn ? hues.rose.soft : colors.bg,
                        borderRadius: 10,
                        padding: spacing.sm,
                        gap: 2,
                      }}
                    >
                      <Text style={[type.caption, { color: colors.ink, fontWeight: "700" }]}>
                        {`Day ${c.day} · ${c.date} · pain ${c.pain}/10`}
                      </Text>
                      <Muted>
                        {`Fever ${c.fever ? "yes" : "no"} · bleeding ${LEVEL[c.bleeding] ?? c.bleeding} · swelling ${LEVEL[c.swelling] ?? c.swelling}`}
                      </Muted>
                      {c.warn ? (
                        <Text style={[type.caption, { color: hues.rose.ink, fontWeight: "600" }]}>{c.reasons.join(", ")}</Text>
                      ) : null}
                      {c.note ? <Text style={[type.caption, { color: colors.ink }]}>{`“${c.note}”`}</Text> : null}
                      {c.photoUrl ? (
                        <LinkButton
                          label="See wound photo"
                          onPress={() =>
                            void openSignedFile(api.healthRecordUrl(c.photoUrl!), `wound-day-${c.day}.jpg`).catch(() =>
                              setError("Could not open the photo."),
                            )
                          }
                        />
                      ) : null}
                    </View>
                  ))
                : null}
            </>
          ) : (
            <Muted>No check-ins yet.</Muted>
          )}
        </View>
      ) : null}
      {p.status === "planned" ? (
        <ButtonRow>
          <Button
            label="Mark done"
            variant="ghost"
            flex
            compact
            loading={busy === "done"}
            onPress={() => void setStatus("done")}
          />
          <Button label="Cancel" variant="danger" flex compact loading={busy === "cancelled"} onPress={confirmCancel} />
        </ButtonRow>
      ) : null}
      <ErrorText>{error}</ErrorText>
    </Panel>
  );
}

/** Plan J: the doctor's procedures: calendar, recovery at home and outcomes. */
export default function DoctorProceduresScreen() {
  const plans = useLoad<DoctorProceduresView>(() => api.getDoctorProcedures(), [], {
    fallback: "Could not load your procedures.",
  });
  const board = useLoad<ProcedureBoardView>(() => api.getDoctorProcedureBoard(), [], {
    fallback: "Could not load your procedure calendar.",
  });
  const reload = () => {
    void plans.reload();
    void board.reload();
  };
  const all = plans.data?.plans ?? [];
  const recovering = all
    .filter((p) => p.status !== "cancelled" && p.recovery?.active)
    .sort((a, b) => (b.recovery?.warnings ?? 0) - (a.recovery?.warnings ?? 0));
  const planned = all.filter((p) => p.status === "planned" && !recovering.includes(p));
  const recent = all.filter((p) => p.status !== "planned" && !recovering.includes(p));

  return (
    <ScrollScreen>
      <Stack.Screen options={{ title: "Procedures", headerTitle: "Procedures" }} />
      <StateView
        loading={plans.loading || board.loading}
        error={plans.error ?? board.error}
        onRetry={reload}
      >
        {plans.data && board.data ? (
          <>
            <Notice tone="sky" icon="create-outline">
              Plan a procedure from the patient&apos;s consult on the web. Here you can follow getting ready and
              recovery.
            </Notice>
            <ProcedureCalendar items={board.data.upcoming} />
            {recovering.length ? (
              <>
                <SectionTitle>In recovery</SectionTitle>
                {recovering.map((p) => (
                  <PlanRow key={p.id} p={p} onChanged={reload} />
                ))}
              </>
            ) : null}
            <SectionTitle>Planned</SectionTitle>
            {planned.length ? (
              planned.map((p) => <PlanRow key={p.id} p={p} onChanged={reload} />)
            ) : (
              <Muted>Nothing planned.</Muted>
            )}
            {recent.length ? (
              <>
                <SectionTitle>Done or cancelled lately</SectionTitle>
                {recent.map((p) => (
                  <PlanRow key={p.id} p={p} onChanged={reload} />
                ))}
              </>
            ) : null}
            <ProcedureOutcomes o={board.data.outcomes} />
            <LinkButton label="Open on the web" onPress={() => openDocbookHref("/doctor/procedures", "Procedures")} />
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
