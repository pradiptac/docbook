import { useState } from "react";
import { Linking, Text, View } from "react-native";
import { Stack } from "expo-router";
import type {
  BreatheCallOutcome,
  BreatheCondition,
  BreatheInhaler,
  BreathePatientRow,
  BreatheTrigger,
  DoctorBreatheAction,
  DoctorBreatheCareView,
} from "@docbook/api-client";
import {
  BREATHE_OUTCOME_STYLE,
  BREATHE_STATE_STYLE,
} from "@/components/breathe";
import { IconTile } from "@/components/habits";
import { Tag, TagRow } from "@/components/home-plans";
import { Stat, StatGrid } from "@/components/older-care";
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
import { colors, hues, spacing, type, onThemeChange } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

type Run = (key: string, body: DoctorBreatheAction) => Promise<boolean>;

const makeZONE_DOT = (): Record<string, string> => ({
  green: hues.mint.ink,
  amber: hues.amber.ink,
  red: hues.rose.ink,
});
let ZONE_DOT = makeZONE_DOT();
onThemeChange(() => {
  ZONE_DOT = makeZONE_DOT();
});

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function Wrap({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {children}
    </View>
  );
}

/** Plan O4: the doctor's patients with a breathing plan: who may need a call, plan reviews, call notes and starting a plan. */
export default function BreathingPatientsScreen() {
  const handle = useErrorHandler();
  const data = useLoad<DoctorBreatheCareView>(
    () => api.getDoctorBreatheCare(),
    [],
    { fallback: "Could not load breathing patients." },
  );
  const v = data.data;
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run: Run = async (key, body) => {
    setBusy(key);
    setError(null);
    try {
      data.setData(await api.updateDoctorBreatheCare(body));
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
        options={{
          title: "Breathing patients",
          headerTitle: "Breathing patients",
        }}
      />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {v ? (
          <>
            <Muted>
              Your patients with asthma or COPD who keep a breathing plan in the
              app. A call after a red day or poor control helps.
            </Muted>
            <ErrorText>{error}</ErrorText>
            <StatGrid>
              <Stat
                icon="cloud-outline"
                hue="sky"
                value={v.counts.active}
                label={`With a plan (${v.counts.startedByYou} started by you)`}
              />
              <Stat
                icon="call-outline"
                hue="amber"
                value={v.counts.needCall}
                label="May need a call"
              />
              <Stat
                icon="alert-circle-outline"
                hue="rose"
                value={v.counts.redWeek}
                label="Red day this week"
              />
              <Stat
                icon="checkmark-circle-outline"
                hue="mint"
                value={
                  v.counts.wellControlled == null
                    ? "–"
                    : `${v.counts.wellControlled}%`
                }
                label={`Well controlled (${v.counts.checked} checked)`}
              />
            </StatGrid>
            {v.counts.reviewDue ? (
              <Notice tone="lavender" icon="calendar-outline">
                {`${plural(v.counts.reviewDue, "plan")} not reviewed for 6 months.`}
              </Notice>
            ) : null}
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
                <SectionTitle>{`Other patients with a plan (${v.others.length})`}</SectionTitle>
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
  row: BreathePatientRow;
  v: DoctorBreatheCareView;
  busy: string | null;
  run: Run;
}) {
  const S = BREATHE_STATE_STYLE[row.state];
  const [open, setOpen] = useState<"call" | "review" | null>(null);
  const [outcome, setOutcome] = useState<BreatheCallOutcome | null>(null);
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
          <Muted>{`${row.conditionLabel} · ${row.reliever}`}</Muted>
        </View>
      </View>
      <TagRow>
        <Tag label={row.stateLabel} hue={S.hue} icon={S.icon} />
        {row.week.logged ? (
          <Tag
            label={`${row.week.green}/${row.week.logged} green this week`}
            hue="mint"
            icon="checkmark-circle-outline"
          />
        ) : null}
        {row.week.relieverDays ? (
          <Tag
            label={`Reliever on ${plural(row.week.relieverDays, "day")}`}
            hue="amber"
            icon="medkit-outline"
          />
        ) : null}
        {row.control ? (
          <Tag
            label={row.control.label}
            hue={
              row.control.level === "well"
                ? "mint"
                : row.control.level === "partly"
                  ? "amber"
                  : "rose"
            }
            icon="clipboard-outline"
          />
        ) : null}
        {row.techniqueMissed ? (
          <Tag
            label={`${plural(row.techniqueMissed, "technique step")} missed`}
            hue="peach"
            icon="list-outline"
          />
        ) : null}
        {row.reviewDue ? (
          <Tag label="Review due" hue="lavender" icon="calendar-outline" />
        ) : null}
        {row.startedByYou ? (
          <Tag label="Started by you" hue="teal" icon="sparkles-outline" />
        ) : null}
      </TagRow>
      <View
        style={{ flexDirection: "row", gap: 4, alignItems: "center" }}
        accessibilityLabel={`Last 14 days: ${row.last14
          .map((d) => `${d.label} ${d.zone ?? "not noted"}`)
          .join(", ")}`}
      >
        {row.last14.map((d) => (
          <View
            key={d.day}
            style={{
              flex: 1,
              height: 10,
              borderRadius: 3,
              backgroundColor: d.zone
                ? (ZONE_DOT[d.zone] ?? colors.greySoft)
                : colors.greySoft,
            }}
          />
        ))}
        <Text style={[type.caption, { color: colors.muted, marginLeft: 6 }]}>
          14 days
        </Text>
      </View>
      {row.lastRedLabel ? (
        <Muted>{`Last red day ${row.lastRedLabel}`}</Muted>
      ) : null}
      {row.topTriggers.length ? (
        <Muted>{`Set off by: ${row.topTriggers.map((x) => x.label).join(", ")}`}</Muted>
      ) : null}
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
            hue={BREATHE_OUTCOME_STYLE[c.outcome].hue}
            icon={BREATHE_OUTCOME_STYLE[c.outcome].icon}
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
        label={
          row.reviewedLabel
            ? `Review the plan (last ${row.reviewedLabel})`
            : "Review the plan"
        }
        onPress={() => setOpen((o) => (o === "review" ? null : "review"))}
      />
      {open === "call" ? (
        <View style={{ gap: spacing.sm }}>
          <Wrap>
            {v.outcomes.map((o) => (
              <Chip
                key={o.key}
                label={o.label}
                selected={outcome === o.key}
                onPress={() => setOutcome(o.key)}
              />
            ))}
          </Wrap>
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
      {open === "review" ? (
        <ReviewForm
          row={row}
          v={v}
          busy={busy === `review:${row.patientUserId}`}
          onSave={async (body) => {
            if (
              await run(`review:${row.patientUserId}`, {
                action: "review",
                patientUserId: row.patientUserId,
                ...body,
              })
            )
              setOpen(null);
          }}
        />
      ) : null}
    </Panel>
  );
}

type ReviewBody = {
  preventer: string;
  preventerDose: string;
  bestPeakFlow: number | null;
  amberNote: string;
  redNote: string;
  doctorPhone: string;
};

function ReviewForm({
  row,
  v,
  busy,
  onSave,
}: {
  row: BreathePatientRow;
  v: DoctorBreatheCareView;
  busy: boolean;
  onSave: (body: ReviewBody) => void;
}) {
  const [preventer, setPreventer] = useState(row.preventer ?? "");
  const [dose, setDose] = useState(row.preventerDose ?? "");
  const [best, setBest] = useState(
    row.bestPeakFlow ? String(row.bestPeakFlow) : "",
  );
  const [amber, setAmber] = useState(row.amberNote ?? "");
  const [red, setRed] = useState(row.redNote ?? "");
  const [phone, setPhone] = useState(row.doctorPhone ?? "");
  return (
    <View style={{ gap: spacing.sm }}>
      <PlanNotesFields
        v={v}
        preventer={preventer}
        setPreventer={setPreventer}
        dose={dose}
        setDose={setDose}
        best={best}
        setBest={setBest}
        amber={amber}
        setAmber={setAmber}
        red={red}
        setRed={setRed}
        phone={phone}
        setPhone={setPhone}
      />
      <Button
        label="Save the review"
        loading={busy}
        onPress={() =>
          onSave({
            preventer: preventer.trim(),
            preventerDose: dose.trim(),
            bestPeakFlow: best ? Number(best) : null,
            amberNote: amber.trim(),
            redNote: red.trim(),
            doctorPhone: phone.trim(),
          })
        }
      />
    </View>
  );
}

function PlanNotesFields(p: {
  v: DoctorBreatheCareView;
  preventer: string;
  setPreventer: (s: string) => void;
  dose: string;
  setDose: (s: string) => void;
  best: string;
  setBest: (s: string) => void;
  amber: string;
  setAmber: (s: string) => void;
  red: string;
  setRed: (s: string) => void;
  phone: string;
  setPhone: (s: string) => void;
}) {
  return (
    <>
      <Label>Preventer</Label>
      <Wrap>
        {p.v.preventers.map((x) => (
          <Chip
            key={x}
            label={x}
            selected={p.preventer === x}
            onPress={() => p.setPreventer(p.preventer === x ? "" : x)}
          />
        ))}
      </Wrap>
      <Field
        value={p.preventer}
        onChangeText={p.setPreventer}
        maxLength={80}
        accessibilityLabel="Preventer"
      />
      <Label>How to take the preventer</Label>
      <Field
        value={p.dose}
        onChangeText={p.setDose}
        maxLength={80}
        placeholder="2 puffs twice a day"
        accessibilityLabel="How to take the preventer"
      />
      <Label>Best peak flow (L/min)</Label>
      <Field
        keyboardType="number-pad"
        value={p.best}
        onChangeText={p.setBest}
        maxLength={3}
        accessibilityLabel="Best peak flow"
      />
      <Label>Notes for amber days</Label>
      <Field
        value={p.amber}
        onChangeText={p.setAmber}
        maxLength={300}
        multiline
        accessibilityLabel="Notes for amber days"
      />
      <Label>Notes for red days</Label>
      <Field
        value={p.red}
        onChangeText={p.setRed}
        maxLength={300}
        multiline
        accessibilityLabel="Notes for red days"
      />
      <Label>Phone for the patient to call</Label>
      <Field
        keyboardType="phone-pad"
        value={p.phone}
        onChangeText={p.setPhone}
        maxLength={20}
        accessibilityLabel="Phone for the patient to call"
      />
    </>
  );
}

function StartPlan({
  v,
  busy,
  run,
}: {
  v: DoctorBreatheCareView;
  busy: boolean;
  run: Run;
}) {
  const [who, setWho] = useState<string | null>(null);
  const [condition, setCondition] = useState<BreatheCondition>("asthma");
  const [reliever, setReliever] = useState("");
  const [inhalers, setInhalers] = useState<BreatheInhaler[]>([]);
  const [triggers, setTriggers] = useState<BreatheTrigger[]>([]);
  const [preventer, setPreventer] = useState("");
  const [dose, setDose] = useState("");
  const [best, setBest] = useState("");
  const [amber, setAmber] = useState("");
  const [red, setRed] = useState("");
  const [phone, setPhone] = useState("");
  const toggle = <T,>(l: T[], x: T) =>
    l.includes(x) ? l.filter((y) => y !== x) : [...l, x];
  if (!v.startable.length) return null;
  return (
    <Panel style={{ gap: spacing.sm }}>
      <View
        style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}
      >
        <IconTile icon="add-circle-outline" hue="teal" />
        <View style={{ flex: 1, gap: 2 }}>
          <SectionTitle>Make a breathing plan</SectionTitle>
          <Muted>
            For a patient you saw recently. They see the green, amber and red
            steps in the app and note their breathing each day.
          </Muted>
        </View>
      </View>
      <Label>Patient</Label>
      <Wrap>
        {v.startable.map((s) => (
          <Chip
            key={s.patientUserId}
            label={`${s.name} · ${s.visitLabel}`}
            selected={who === s.patientUserId}
            onPress={() => setWho(s.patientUserId)}
          />
        ))}
      </Wrap>
      {who ? (
        <>
          <Label>Condition</Label>
          <Wrap>
            {v.conditions.map((c) => (
              <Chip
                key={c.key}
                label={c.label}
                selected={condition === c.key}
                onPress={() => setCondition(c.key)}
              />
            ))}
          </Wrap>
          <Label>Reliever</Label>
          <Wrap>
            {v.relievers.map((x) => (
              <Chip
                key={x}
                label={x}
                selected={reliever === x}
                onPress={() => setReliever(x)}
              />
            ))}
          </Wrap>
          <Field
            value={reliever}
            onChangeText={setReliever}
            maxLength={80}
            accessibilityLabel="Reliever"
          />
          <Label>Inhaler</Label>
          <Wrap>
            {v.inhalers.map((i) => (
              <Chip
                key={i.key}
                label={i.label}
                selected={inhalers.includes(i.key)}
                onPress={() => setInhalers((l) => toggle(l, i.key))}
              />
            ))}
          </Wrap>
          <Label>What sets it off</Label>
          <Wrap>
            {v.triggers.map((x) => (
              <Chip
                key={x.key}
                label={x.label}
                selected={triggers.includes(x.key)}
                onPress={() => setTriggers((l) => toggle(l, x.key))}
              />
            ))}
          </Wrap>
          <PlanNotesFields
            v={v}
            preventer={preventer}
            setPreventer={setPreventer}
            dose={dose}
            setDose={setDose}
            best={best}
            setBest={setBest}
            amber={amber}
            setAmber={setAmber}
            red={red}
            setRed={setRed}
            phone={phone}
            setPhone={setPhone}
          />
          <Button
            label="Start the plan"
            disabled={!reliever.trim() || !inhalers.length}
            loading={busy}
            onPress={async () => {
              const ok = await run("start", {
                action: "start",
                patientUserId: who,
                condition,
                reliever: reliever.trim(),
                inhalers,
                triggers,
                preventer: preventer.trim(),
                preventerDose: dose.trim(),
                bestPeakFlow: best ? Number(best) : null,
                amberNote: amber.trim(),
                redNote: red.trim(),
                doctorPhone: phone.trim(),
              });
              if (ok) {
                setWho(null);
                setReliever("");
                setInhalers([]);
                setTriggers([]);
                setPreventer("");
                setDose("");
                setBest("");
                setAmber("");
                setRed("");
                setPhone("");
              }
            }}
          />
        </>
      ) : null}
    </Panel>
  );
}
