import { useState } from "react";
import { Linking, Text, View } from "react-native";
import { Stack } from "expo-router";
import type {
  DoctorSugarAction,
  DoctorSugarCareView,
  SugarCallOutcome,
  SugarCondition,
  SugarPatientRow,
  SugarTargetKey,
  SugarTargets,
} from "@docbook/api-client";
import { IconTile } from "@/components/habits";
import { Tag, TagRow } from "@/components/home-plans";
import { Stat, StatGrid } from "@/components/older-care";
import {
  SG_CONDITION_STYLE,
  SG_LEVEL_LABEL,
  SG_LEVEL_STYLE,
  SUGAR_OUTCOME_STYLE,
  SUGAR_STATE_STYLE,
  levelInk,
} from "@/components/sugar";
import {
  Button,
  ButtonRow,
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
  ToggleRow,
} from "@/components/ui";
import { api } from "@/lib/api";
import { colors, spacing, type } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

type Run = (key: string, body: DoctorSugarAction) => Promise<boolean>;
type TargetForm = Record<SugarTargetKey, string>;

const TARGET_FIELDS: {
  key: SugarTargetKey;
  label: string;
  cond: SugarCondition;
}[] = [
  { key: "fastingLow", label: "Fasting from", cond: "diabetes" },
  { key: "fastingHigh", label: "Fasting up to", cond: "diabetes" },
  { key: "afterMealHigh", label: "After meals up to", cond: "diabetes" },
  { key: "sysHigh", label: "BP top below", cond: "bp" },
  { key: "diaHigh", label: "BP bottom below", cond: "bp" },
];

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const formOf = (t: SugarTargets | null): TargetForm =>
  Object.fromEntries(
    TARGET_FIELDS.map((f) => [f.key, t ? String(t[f.key]) : ""]),
  ) as TargetForm;

/** Only the filled-in fields, as numbers. */
function targetsOf(f: TargetForm): Partial<SugarTargets> {
  const out: Partial<SugarTargets> = {};
  for (const x of TARGET_FIELDS) if (f[x.key]) out[x.key] = Number(f[x.key]);
  return out;
}

function Wrap({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {children}
    </View>
  );
}

/** Target fields for the conditions picked, two per row, with the allowed range above each. */
function TargetFields({
  v,
  conditions,
  form,
  setForm,
  placeholders,
}: {
  v: DoctorSugarCareView;
  conditions: SugarCondition[];
  form: TargetForm;
  setForm: (f: TargetForm) => void;
  placeholders?: boolean;
}) {
  const fields = TARGET_FIELDS.filter((f) => conditions.includes(f.cond));
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
      {fields.map((f) => {
        const [lo, hi] = v.targetLimits[f.key];
        return (
          <View key={f.key} style={{ flexBasis: "47%", flexGrow: 1, gap: 4 }}>
            <Text style={[type.caption, { color: colors.muted }]}>
              {`${f.label} (${lo}–${hi})`}
            </Text>
            <Field
              value={form[f.key]}
              onChangeText={(x) =>
                setForm({ ...form, [f.key]: x.replace(/[^\d]/g, "") })
              }
              keyboardType="number-pad"
              maxLength={3}
              placeholder={placeholders ? String(v.defaults[f.key]) : undefined}
              accessibilityLabel={f.label}
            />
          </View>
        );
      })}
    </View>
  );
}

/** Plan Q: the doctor's patients on Steady sugar: lows and very high readings first, targets and call notes. */
export default function SugarCareScreen() {
  const handle = useErrorHandler();
  const data = useLoad<DoctorSugarCareView>(
    () => api.getDoctorSugarCare(),
    [],
    { fallback: "Could not load sugar and BP." },
  );
  const v = data.data;
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run: Run = async (key, body) => {
    setBusy(key);
    setError(null);
    try {
      data.setData(await api.updateDoctorSugarCare(body));
      return true;
    } catch (e) {
      setError(handle(e, "Could not save. Please try again."));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const c = v?.counts;
  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "Sugar and BP", headerTitle: "Sugar and BP" }}
      />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {v && c ? (
          <>
            <Muted>
              Your patients who use Steady sugar. Lows and very high readings
              come first, then readings mostly out of range and patients gone
              quiet.
            </Muted>
            <ErrorText>{error}</ErrorText>
            <StatGrid>
              <Stat
                icon="water-outline"
                hue="rose"
                value={c.active}
                label={`Using Steady sugar (${c.diabetes} diabetes, ${c.bp} BP)`}
              />
              <Stat
                icon="locate-outline"
                hue="mint"
                value={c.controlledRate == null ? "–" : `${c.controlledRate}%`}
                label={`Mostly in range over 14 days (of ${c.judged})`}
              />
              <Stat
                icon="call-outline"
                hue="lavender"
                value={c.needCall}
                label={`May need a call (${c.lows} with lows)`}
              />
              <Stat
                icon="flask-outline"
                hue="amber"
                value={c.a1cDue}
                label="HbA1c due"
              />
            </StatGrid>
            <TagRow>
              <Tag
                label={`${c.steady} steady`}
                hue="mint"
                icon="checkmark-circle-outline"
              />
              <Tag
                label={`${plural(c.callsMonth, "call")} this month`}
                hue="peach"
                icon="call-outline"
              />
              <Tag
                label={`${c.startedByYou} started by you`}
                hue="teal"
                icon="sparkles-outline"
              />
            </TagRow>
            <StartCard v={v} busy={busy === "start"} run={run} />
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
                <SectionTitle>{`Other patients (${v.others.length})`}</SectionTitle>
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
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}

function ShareTag({
  kind,
  share,
}: {
  kind: "Sugar" | "BP";
  share: { count: number; pct: number | null };
}) {
  if (share.pct == null)
    return (
      <Tag
        label={`${kind}: ${plural(share.count, "reading")} in 14 days`}
        hue="teal"
        icon={kind === "BP" ? "pulse-outline" : "water-outline"}
      />
    );
  return (
    <Tag
      label={`${kind} ${share.pct}% in range · ${share.count} readings`}
      hue={share.pct >= 70 ? "mint" : share.pct >= 50 ? "amber" : "rose"}
      icon={kind === "BP" ? "pulse-outline" : "water-outline"}
    />
  );
}

function PatientCard({
  row: r,
  v,
  busy,
  run,
}: {
  row: SugarPatientRow;
  v: DoctorSugarCareView;
  busy: string | null;
  run: Run;
}) {
  const S = SUGAR_STATE_STYLE[r.state];
  const [panel, setPanel] = useState<"call" | "targets" | null>(null);
  const [outcome, setOutcome] = useState<SugarCallOutcome | null>(null);
  const [note, setNote] = useState("");
  const [form, setForm] = useState<TargetForm>(formOf(r.targets));
  const hasSugar = r.conditions.includes("diabetes");
  const hasBp = r.conditions.includes("bp");
  const lc = r.lastCall;
  const toggle = (p: "call" | "targets") => {
    setPanel((o) => (o === p ? null : p));
    if (p === "targets") setForm(formOf(r.targets));
  };
  return (
    <Panel style={{ gap: spacing.sm }}>
      <View
        style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}
      >
        <IconTile icon={S.icon} hue={S.hue} size={36} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: colors.ink }]}>{r.name}</Text>
          <Muted>
            {`${r.conditionLabels.join(" and ")}${r.lowRisk ? " · on insulin or tablets that can cause lows" : ""}`}
          </Muted>
        </View>
      </View>
      <TagRow>
        <Tag label={r.stateLabel} hue={S.hue} icon={S.icon} />
        {hasSugar ? <ShareTag kind="Sugar" share={r.sugar14} /> : null}
        {hasBp ? <ShareTag kind="BP" share={r.bp14} /> : null}
        {r.lows14 ? (
          <Tag
            label={`${plural(r.lows14, "low")} in 14 days`}
            hue="sky"
            icon="trending-down-outline"
          />
        ) : null}
        {r.hba1c ? (
          <Tag
            label={`HbA1c ${r.hba1c.value}% (${r.hba1c.dayLabel})${r.a1cDue ? " · due" : ""}`}
            hue={r.a1cDue ? "amber" : "teal"}
            icon="flask-outline"
          />
        ) : hasSugar ? (
          <Tag label="No HbA1c recorded" hue="amber" icon="flask-outline" />
        ) : null}
        {r.footConcern ? (
          <Tag
            label={`Foot concern ${r.footConcern}`}
            hue="peach"
            icon="footsteps-outline"
          />
        ) : null}
        {r.startedByYou ? (
          <Tag label="Started by you" hue="lavender" icon="sparkles-outline" />
        ) : null}
      </TagRow>
      {r.lastSugar || r.lastBp ? (
        <View style={{ gap: 4 }}>
          {[
            r.lastSugar
              ? {
                  key: "s",
                  icon: SG_CONDITION_STYLE.diabetes,
                  text: `${r.lastSugar.value} mg/dL · ${r.lastSugar.dayLabel} ${r.lastSugar.time}`,
                  level: r.lastSugar.level,
                  label: r.lastSugar.levelLabel,
                }
              : null,
            r.lastBp
              ? {
                  key: "b",
                  icon: SG_CONDITION_STYLE.bp,
                  text: `${r.lastBp.value}/${r.lastBp.value2} mmHg · ${r.lastBp.dayLabel} ${r.lastBp.time}`,
                  level: r.lastBp.level,
                  label: r.lastBp.levelLabel,
                }
              : null,
          ]
            .filter((x) => x != null)
            .map((x) => (
              <View
                key={x.key}
                style={{
                  flexDirection: "row",
                  gap: spacing.sm,
                  alignItems: "center",
                }}
              >
                <IconTile icon={x.icon.icon} hue={x.icon.hue} size={28} />
                <Text style={[type.footnote, { color: colors.ink, flex: 1 }]}>
                  {x.text}
                </Text>
                <Tag
                  label={x.label}
                  hue={SG_LEVEL_STYLE[x.level].hue}
                  icon={SG_LEVEL_STYLE[x.level].icon}
                />
              </View>
            ))}
        </View>
      ) : null}
      <View
        style={{ flexDirection: "row", gap: 3, alignItems: "center" }}
        accessibilityLabel={`Last 14 days: ${r.last14
          .map(
            (d) =>
              `${d.label} ${d.level ? SG_LEVEL_LABEL[d.level] : "no reading"}`,
          )
          .join(", ")}`}
      >
        {r.last14.map((d) => (
          <View
            key={d.day}
            style={{
              flex: 1,
              height: 12,
              borderRadius: 6,
              backgroundColor: levelInk(d.level),
            }}
          />
        ))}
        <Text style={[type.caption, { color: colors.muted, marginLeft: 6 }]}>
          14 days
        </Text>
      </View>
      <Muted>
        {[
          hasSugar
            ? `Fasting ${r.targets.fastingLow}–${r.targets.fastingHigh}, after meals ≤${r.targets.afterMealHigh}`
            : null,
          hasBp ? `BP <${r.targets.sysHigh}/${r.targets.diaHigh}` : null,
        ]
          .filter(Boolean)
          .join(" · ") +
          (r.targetsByYou
            ? " · set by you"
            : r.targetsByDoctor
              ? " · set by a doctor"
              : " · common targets")}
      </Muted>
      {lc ? (
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 6,
            alignItems: "center",
          }}
        >
          <Tag
            label={lc.outcomeLabel}
            hue={SUGAR_OUTCOME_STYLE[lc.outcome].hue}
            icon={SUGAR_OUTCOME_STYLE[lc.outcome].icon}
          />
          <Muted>{`Called ${lc.dayLabel} by ${lc.byName}${lc.note ? ` · “${lc.note}”` : ""}`}</Muted>
        </View>
      ) : null}
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        {r.phone ? (
          <Button
            flex
            compact
            variant="ghost"
            label="Call"
            onPress={() =>
              void Linking.openURL(`tel:${r.phone!.replace(/[^\d+]/g, "")}`)
            }
          />
        ) : null}
        <Button
          flex
          compact
          variant="ghost"
          label="Set targets"
          onPress={() => toggle("targets")}
        />
      </View>
      <Button compact label="Note a call" onPress={() => toggle("call")} />
      {panel === "targets" ? (
        <View style={{ gap: spacing.sm }}>
          <Label>Targets for this patient</Label>
          <TargetFields
            v={v}
            conditions={r.conditions}
            form={form}
            setForm={setForm}
          />
          <Button
            label="Save targets"
            loading={busy === `targets:${r.patientUserId}`}
            onPress={async () => {
              if (
                await run(`targets:${r.patientUserId}`, {
                  action: "targets",
                  patientUserId: r.patientUserId,
                  targets: targetsOf(form),
                })
              )
                setPanel(null);
            }}
          />
        </View>
      ) : null}
      {panel === "call" ? (
        <View style={{ gap: spacing.sm }}>
          <Label>How did the call go?</Label>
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
            accessibilityLabel="Note"
          />
          <Button
            label="Save"
            disabled={!outcome}
            loading={busy === `call:${r.patientUserId}`}
            onPress={async () => {
              if (!outcome) return;
              const ok = await run(`call:${r.patientUserId}`, {
                action: "call",
                patientUserId: r.patientUserId,
                outcome,
                note: note.trim() || undefined,
              });
              if (ok) {
                setPanel(null);
                setOutcome(null);
                setNote("");
              }
            }}
          />
        </View>
      ) : null}
    </Panel>
  );
}

function StartCard({
  v,
  busy,
  run,
}: {
  v: DoctorSugarCareView;
  busy: boolean;
  run: Run;
}) {
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState<string | null>(null);
  const [conds, setConds] = useState<SugarCondition[]>(["diabetes"]);
  const [lowRisk, setLowRisk] = useState(false);
  const [form, setForm] = useState<TargetForm>(formOf(null));
  const [done, setDone] = useState<string | null>(null);
  const reset = () => {
    setOpen(false);
    setWho(null);
    setConds(["diabetes"]);
    setLowRisk(false);
    setForm(formOf(null));
  };
  return (
    <Panel style={{ gap: spacing.sm }}>
      <View
        style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}
      >
        <IconTile icon="add-circle-outline" hue="mint" />
        <View style={{ flex: 1, gap: 2 }}>
          <SectionTitle>Start Steady sugar for a patient</SectionTitle>
          <Muted>
            The patient gets a note and can log sugar and BP against the targets
            you choose.
          </Muted>
        </View>
      </View>
      {done ? (
        <Notice tone="mint">{`Steady sugar started for ${done}.`}</Notice>
      ) : null}
      {!open ? (
        <Button
          compact
          variant="ghost"
          label="Pick a patient"
          disabled={!v.startable.length}
          onPress={() => {
            setOpen(true);
            setDone(null);
          }}
        />
      ) : null}
      {!v.startable.length ? (
        <Muted>No recent patients without Steady sugar.</Muted>
      ) : null}
      {open && v.startable.length ? (
        <>
          <Label>Pick a patient seen in the last 90 days</Label>
          <Wrap>
            {v.startable.map((s) => (
              <Chip
                key={s.patientUserId}
                label={`${s.name} · visit ${s.visitLabel}`}
                selected={who === s.patientUserId}
                onPress={() => setWho(s.patientUserId)}
              />
            ))}
          </Wrap>
          <Label>Conditions</Label>
          <Wrap>
            {v.conditions.map((x) => (
              <Chip
                key={x.key}
                label={x.label}
                selected={conds.includes(x.key)}
                onPress={() =>
                  setConds((l) =>
                    l.includes(x.key)
                      ? l.filter((y) => y !== x.key)
                      : [...l, x.key],
                  )
                }
              />
            ))}
          </Wrap>
          {conds.includes("diabetes") ? (
            <ToggleRow
              label="On insulin or tablets that can cause low sugar"
              value={lowRisk}
              onChange={setLowRisk}
            />
          ) : null}
          <Label>Targets (optional, leave blank for common targets)</Label>
          <TargetFields
            v={v}
            conditions={conds}
            form={form}
            setForm={setForm}
            placeholders
          />
          <ButtonRow>
            <Button
              flex
              label="Start"
              disabled={!who || !conds.length}
              loading={busy}
              onPress={async () => {
                if (!who) return;
                const name =
                  v.startable.find((s) => s.patientUserId === who)?.name ??
                  "the patient";
                const targets = targetsOf(form);
                if (
                  await run("start", {
                    action: "start",
                    patientUserId: who,
                    conditions: conds,
                    lowRisk: conds.includes("diabetes") && lowRisk,
                    ...(Object.keys(targets).length ? { targets } : {}),
                  })
                ) {
                  setDone(name);
                  reset();
                }
              }}
            />
          </ButtonRow>
          <LinkButton tone="muted" label="Cancel" onPress={reset} />
        </>
      ) : null}
    </Panel>
  );
}
