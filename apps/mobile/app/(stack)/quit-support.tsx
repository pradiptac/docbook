import { useState } from "react";
import { Linking, Text, View } from "react-native";
import { Stack } from "expo-router";
import type {
  DoctorQuitAction,
  DoctorQuitCareView,
  QuitCallOutcome,
  QuitPatientRow,
  QuitProduct,
  QuitReason,
  StayAnswer,
} from "@docbook/api-client";
import { IconTile } from "@/components/habits";
import { Tag, TagRow } from "@/components/home-plans";
import { daysBefore, dmy, Stat, StatGrid } from "@/components/older-care";
import {
  Button,
  Chip,
  ErrorText,
  Field,
  Label,
  LinkButton,
  Muted,
  Notice,
  Panel,
  ScrollScreen,
  SectionTitle,
  StateView,
} from "@/components/ui";
import { api } from "@/lib/api";
import { QUIT_OUTCOME_STYLE, QUIT_STATE_STYLE } from "@/components/quit";
import { colors, spacing, type, type Hue } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const STAY_HUE: Record<StayAnswer, Hue> = {
  free: "mint",
  slips: "amber",
  using: "rose",
};

type Run = (key: string, body: DoctorQuitAction) => Promise<boolean>;

/** Plan N4: doctor's patients who are trying to quit tobacco: who may need a call, call notes, the dependence test and starting a plan. */
export default function QuitSupportScreen() {
  const handle = useErrorHandler();
  const data = useLoad<DoctorQuitCareView>(() => api.getDoctorQuitCare(), [], {
    fallback: "Could not load patients trying to quit.",
  });
  const v = data.data;
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run: Run = async (key, body) => {
    setBusy(key);
    setError(null);
    try {
      data.setData(await api.updateDoctorQuitCare(body));
      return true;
    } catch (e) {
      setError(handle(e, "Could not save. Please try again."));
      return false;
    } finally {
      setBusy(null);
    }
  };

  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "Trying to quit", headerTitle: "Trying to quit" }}
      />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {v ? (
          <>
            <Muted>
              Your patients with a quit tobacco plan. A call in the first weeks
              helps people stay quit.
            </Muted>
            <ErrorText>{error}</ErrorText>
            <StatGrid>
              <Stat
                icon="leaf-outline"
                hue="mint"
                value={v.counts.trying}
                label={`Trying to quit (${v.counts.startedByYou} started by you)`}
              />
              <Stat
                icon="checkmark-circle-outline"
                hue="teal"
                value={v.counts.onTrack}
                label="On track"
              />
              <Stat
                icon="call-outline"
                hue="amber"
                value={v.counts.needCall}
                label="May need a call"
              />
              <Stat
                icon="trending-up-outline"
                hue="sky"
                value={
                  v.counts.eligible30
                    ? `${v.counts.quit30 ?? 0} of ${v.counts.eligible30}`
                    : "–"
                }
                label="Quit at 30 days"
              />
            </StatGrid>
            <SectionTitle>{`May need a call (${v.needCall.length})`}</SectionTitle>
            {v.needCall.length ? (
              v.needCall.map((r) => (
                <PatientCard
                  key={r.patientUserId}
                  row={r}
                  v={v}
                  busy={busy}
                  run={run}
                />
              ))
            ) : (
              <Notice tone="mint">Nobody needs a call right now.</Notice>
            )}
            {v.others.length ? (
              <>
                <SectionTitle>{`Others trying to quit (${v.others.length})`}</SectionTitle>
                {v.others.map((r) => (
                  <PatientCard
                    key={r.patientUserId}
                    row={r}
                    v={v}
                    busy={busy}
                    run={run}
                  />
                ))}
              </>
            ) : null}
            <StartPlan v={v} busy={busy === "start"} run={run} />
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}

function PatientCard({
  row,
  v,
  busy,
  run,
}: {
  row: QuitPatientRow;
  v: DoctorQuitCareView;
  busy: string | null;
  run: Run;
}) {
  const S = QUIT_STATE_STYLE[row.state];
  const [open, setOpen] = useState<"call" | "test" | null>(null);
  const [outcome, setOutcome] = useState<QuitCallOutcome | null>(null);
  const [note, setNote] = useState("");
  const c = row.lastCall;
  return (
    <Panel style={{ gap: spacing.sm }}>
      <View
        style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}
      >
        <IconTile icon={S.icon} hue={S.hue} size={36} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: colors.ink }]}>{row.name}</Text>
          <Muted>{`${row.products.join(", ")} · quit date ${row.quitDateLabel}`}</Muted>
        </View>
      </View>
      <TagRow>
        <Tag label={row.stateLabel} hue={S.hue} icon={S.icon} />
        {row.daysToGo > 0 ? (
          <Tag
            label={`${row.daysToGo} day${row.daysToGo === 1 ? "" : "s"} to go`}
            hue="lavender"
            icon="calendar-outline"
          />
        ) : (
          <Tag
            label={`${row.freeDays} tobacco-free day${row.freeDays === 1 ? "" : "s"}`}
            hue="mint"
            icon="leaf-outline"
          />
        )}
        {row.slips14 ? (
          <Tag
            label={`${row.slips14} slip${row.slips14 === 1 ? "" : "s"} in 14 days`}
            hue="amber"
            icon="refresh-outline"
          />
        ) : null}
        {row.dependence ? (
          <Tag
            label={`Dependence ${row.dependence.score}/10, ${row.dependence.label}`}
            hue="peach"
            icon="speedometer-outline"
          />
        ) : null}
        {row.startedByYou ? (
          <Tag label="Started by you" hue="lavender" icon="sparkles-outline" />
        ) : null}
        {row.stay ? (
          <Tag
            label={row.stay.label}
            hue={STAY_HUE[row.stay.answer]}
            icon="calendar-outline"
          />
        ) : null}
      </TagRow>
      {c ? (
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 6,
            alignItems: "center",
          }}
        >
          <Tag
            label={c.outcomeLabel}
            hue={QUIT_OUTCOME_STYLE[c.outcome].hue}
            icon={QUIT_OUTCOME_STYLE[c.outcome].icon}
          />
          <Muted>{`${c.dayLabel} by ${c.byName}${c.note ? `: ${c.note}` : ""}`}</Muted>
        </View>
      ) : null}
      <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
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
          onPress={() => setOpen((o) => (o === "call" ? null : "call"))}
        />
      </View>
      <LinkButton
        label={row.dependence ? "Redo the dependence test" : "Dependence test"}
        onPress={() => setOpen((o) => (o === "test" ? null : "test"))}
      />
      {open === "call" ? (
        <View style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {v.outcomes.map((o) => (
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
          <Button
            label="Save"
            disabled={!outcome}
            loading={busy === `call:${row.patientUserId}`}
            onPress={async () => {
              if (!outcome) return;
              const ok = await run(`call:${row.patientUserId}`, {
                action: "call",
                patientUserId: row.patientUserId,
                outcome,
                note: note.trim() || undefined,
              });
              if (ok) {
                setOpen(null);
                setOutcome(null);
                setNote("");
              }
            }}
          />
        </View>
      ) : null}
      {open === "test" ? (
        <DependenceTest
          v={v}
          busy={busy === `test:${row.patientUserId}`}
          onSave={async (answers) => {
            if (
              await run(`test:${row.patientUserId}`, {
                action: "dependence",
                patientUserId: row.patientUserId,
                answers,
              })
            )
              setOpen(null);
          }}
        />
      ) : null}
    </Panel>
  );
}

function DependenceTest({
  v,
  busy,
  onSave,
}: {
  v: DoctorQuitCareView;
  busy: boolean;
  onSave: (answers: Record<string, number>) => void;
}) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const done = v.questions.every((q) => answers[q.key] != null);
  return (
    <View style={{ gap: spacing.sm }}>
      {v.questions.map((q) => (
        <View key={q.key} style={{ gap: 6 }}>
          <Label>{q.text}</Label>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {q.options.map((o, i) => (
              <Chip
                key={o}
                label={o}
                selected={answers[q.key] === i}
                onPress={() => setAnswers((a) => ({ ...a, [q.key]: i }))}
              />
            ))}
          </View>
        </View>
      ))}
      <Button
        label="Save the test"
        disabled={!done}
        loading={busy}
        onPress={() => onSave(answers)}
      />
    </View>
  );
}

function StartPlan({
  v,
  busy,
  run,
}: {
  v: DoctorQuitCareView;
  busy: boolean;
  run: Run;
}) {
  const free = v.startable.filter((s) => !s.hasPlan);
  const [who, setWho] = useState<string | null>(null);
  const [products, setProducts] = useState<QuitProduct[]>([]);
  const [perDay, setPerDay] = useState("");
  const [cost, setCost] = useState("");
  const [quitDate, setQuitDate] = useState(v.today);
  const [reasons, setReasons] = useState<QuitReason[]>(["doctor"]);
  const dates = [0, 1, 2, 3, 7, 14].map((n) => daysBefore(v.today, -n));
  const toggle = <T,>(l: T[], x: T) =>
    l.includes(x) ? l.filter((y) => y !== x) : [...l, x];
  const n = Number(perDay);
  if (!free.length) return null;
  return (
    <Panel style={{ gap: spacing.sm }}>
      <View
        style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}
      >
        <IconTile icon="add-circle-outline" hue="teal" />
        <View style={{ flex: 1, gap: 2 }}>
          <SectionTitle>Start a quit plan</SectionTitle>
          <Muted>
            For a patient you saw recently. They get the daily tick and
            reminders in the app.
          </Muted>
        </View>
      </View>
      <Label>Patient</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {free.map((s) => (
          <Chip
            key={s.patientUserId}
            label={`${s.name} · ${s.visitLabel}`}
            selected={who === s.patientUserId}
            onPress={() => setWho(s.patientUserId)}
          />
        ))}
      </View>
      {who ? (
        <>
          <Label>What they use</Label>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {v.products.map((p) => (
              <Chip
                key={p.key}
                label={p.label}
                selected={products.includes(p.key)}
                onPress={() => setProducts((l) => toggle(l, p.key))}
              />
            ))}
          </View>
          <Label>How many a day?</Label>
          <Field
            keyboardType="number-pad"
            value={perDay}
            onChangeText={setPerDay}
            maxLength={3}
            accessibilityLabel="How many a day?"
          />
          <Label>Rupees spent a day</Label>
          <Field
            keyboardType="number-pad"
            value={cost}
            onChangeText={setCost}
            maxLength={5}
            accessibilityLabel="Rupees spent a day"
          />
          <Label>Quit date</Label>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {dates.map((d) => (
              <Chip
                key={d}
                label={dmy(d)}
                selected={quitDate === d}
                onPress={() => setQuitDate(d)}
              />
            ))}
          </View>
          <Label>Reasons</Label>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {v.reasons.map((r) => (
              <Chip
                key={r}
                label={r[0]!.toUpperCase() + r.slice(1)}
                selected={reasons.includes(r)}
                onPress={() => setReasons((l) => toggle(l, r))}
              />
            ))}
          </View>
          <Button
            label="Start the plan"
            disabled={!products.length || !(n > 0)}
            loading={busy}
            onPress={async () => {
              const ok = await run("start", {
                action: "start",
                patientUserId: who,
                products,
                perDay: n,
                costPerDay: Number(cost) || 0,
                quitDate,
                reasons,
              });
              if (ok) {
                setWho(null);
                setProducts([]);
                setPerDay("");
                setCost("");
              }
            }}
          />
        </>
      ) : null}
    </Panel>
  );
}
