import { useState } from "react";
import { Linking, Text, View } from "react-native";
import { Stack } from "expo-router";
import type {
  DoctorJointAction,
  DoctorJointCareView,
  JointCallOutcome,
  JointPatientRow,
  JtArea,
  JtWorse,
} from "@docbook/api-client";
import { IconTile } from "@/components/habits";
import { Tag, TagRow } from "@/components/home-plans";
import {
  JOINT_OUTCOME_STYLE,
  JOINT_STATE_STYLE,
  JT_BAND_STYLE,
  bandInk,
} from "@/components/joints";
import { DateInput } from "@/components/life-stage";
import { Stat, StatGrid } from "@/components/older-care";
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
} from "@/components/ui";
import { api } from "@/lib/api";
import { colors, hues, spacing, type } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

type Run = (key: string, body: DoctorJointAction) => Promise<boolean>;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function Wrap({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {children}
    </View>
  );
}

/** Plan R: the doctor's patients on Easy joints: warning signs and pain going up first, reviews and call notes. */
export default function JointCareScreen() {
  const handle = useErrorHandler();
  const data = useLoad<DoctorJointCareView>(
    () => api.getDoctorJointCare(),
    [],
    { fallback: "Could not load joints and back." },
  );
  const v = data.data;
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run: Run = async (key, body) => {
    setBusy(key);
    setError(null);
    try {
      data.setData(await api.updateDoctorJointCare(body));
      return true;
    } catch (e) {
      setError(handle(e, "Could not save. Please try again."));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const c = v?.counts;
  const avgB = c?.avgBand ? JT_BAND_STYLE[c.avgBand] : null;
  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "Joints and back", headerTitle: "Joints and back" }}
      />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {v && c ? (
          <>
            <Muted>
              Your patients who use Easy joints. Warning signs and pain going up
              come first, then few exercise days and patients gone quiet.
            </Muted>
            <ErrorText>{error}</ErrorText>
            <StatGrid>
              <Stat
                icon="body-outline"
                hue="teal"
                value={c.active}
                label="Using Easy joints"
              />
              <Stat
                icon="call-outline"
                hue="lavender"
                value={c.needCall}
                label="May need a call"
              />
              <Stat
                icon="calendar-outline"
                hue="amber"
                value={c.reviewDue}
                label="Review due"
              />
              <Stat
                icon={avgB ? avgB.icon : "speedometer-outline"}
                hue={avgB ? avgB.hue : "sky"}
                value={c.avgPain == null ? "None yet" : `${c.avgPain}/10`}
                label={`Average pain this week (of ${c.judged})`}
              />
            </StatGrid>
            <TagRow>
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
              <Tag
                label={`${c.warning} with a warning sign`}
                hue="rose"
                icon="warning-outline"
              />
              <Tag
                label={`${c.rising} with pain going up`}
                hue="amber"
                icon="trending-up-outline"
              />
            </TagRow>
            <Muted>
              Pain is the patient&apos;s own 0 to 10 score: 0–3 mild, 4–6
              moderate, 7–10 severe.
            </Muted>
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
              <Notice tone="mint" icon="checkmark-circle-outline">
                Nobody needs a call right now.
              </Notice>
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

function PatientCard({
  row: r,
  v,
  busy,
  run,
}: {
  row: JointPatientRow;
  v: DoctorJointCareView;
  busy: string | null;
  run: Run;
}) {
  const S = JOINT_STATE_STYLE[r.state];
  const B = r.avgBand ? JT_BAND_STYLE[r.avgBand] : null;
  const [panel, setPanel] = useState<"call" | "review" | null>(null);
  const [outcome, setOutcome] = useState<JointCallOutcome | null>(null);
  const [note, setNote] = useState("");
  const [review, setReview] = useState("");
  const lc = r.lastCall;
  const toggle = (p: "call" | "review") => {
    setPanel((o) => (o === p ? null : p));
    if (p === "review")
      setReview(r.reviewDay && !r.reviewDue ? r.reviewDay : "");
  };
  return (
    <Panel style={{ gap: spacing.sm }}>
      <View
        style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}
      >
        <IconTile icon={S.icon} hue={S.hue} size={36} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: colors.ink }]}>{r.name}</Text>
          <Muted>{r.areaLabels.join(", ")}</Muted>
        </View>
      </View>
      <TagRow>
        <Tag label={r.stateLabel} hue={S.hue} icon={S.icon} />
        <Tag
          label={
            r.avgPain == null
              ? "No pain noted this week"
              : `Pain ${r.avgPain}/10 this week · ${r.avgBandLabel}`
          }
          hue={B ? B.hue : "sky"}
          icon={B ? B.icon : "speedometer-outline"}
        />
        <Tag
          label={`Exercises ${r.exerciseDays}/7 days`}
          hue={
            r.exerciseDays >= 4
              ? "mint"
              : r.exerciseDays >= 2
                ? "teal"
                : "peach"
          }
          icon="barbell-outline"
        />
        {r.flareDays ? (
          <Tag
            label={plural(r.flareDays, "flare day")}
            hue="amber"
            icon="flame-outline"
          />
        ) : null}
        {r.warnings.map((w) => (
          <Tag key={w.key} label={w.label} hue="rose" icon="warning-outline" />
        ))}
        {r.reviewLabel ? (
          <Tag
            label={
              r.reviewDue
                ? `Review due ${r.reviewLabel}`
                : `Review ${r.reviewLabel}`
            }
            hue={r.reviewDue ? "amber" : "sky"}
            icon="calendar-outline"
          />
        ) : null}
        {r.startedByYou ? (
          <Tag label="Started by you" hue="lavender" icon="sparkles-outline" />
        ) : null}
      </TagRow>
      {r.best || r.worst ? (
        <View
          style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}
        >
          {r.best ? (
            <Text style={[type.footnote, { color: colors.muted }]}>
              <Text style={{ color: hues.mint.ink, fontWeight: "600" }}>
                {`Best ${r.best.pain}/10`}
              </Text>
              {` · ${r.best.label}`}
            </Text>
          ) : null}
          {r.worst ? (
            <Text style={[type.footnote, { color: colors.muted }]}>
              <Text style={{ color: hues.rose.ink, fontWeight: "600" }}>
                {`Hardest ${r.worst.pain}/10`}
              </Text>
              {` · ${r.worst.label}`}
            </Text>
          ) : null}
          {r.prevAvg != null ? (
            <Text style={[type.footnote, { color: colors.muted }]}>
              {`Week before ${r.prevAvg}/10`}
            </Text>
          ) : null}
        </View>
      ) : null}
      <View
        style={{ flexDirection: "row", gap: 3, alignItems: "center" }}
        accessibilityLabel={`Last 14 days: ${r.last14
          .map(
            (d) =>
              `${d.label} ${d.pain == null ? "not noted" : `pain ${d.pain}/10`}${d.exercised ? ", exercises done" : ""}`,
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
              backgroundColor: bandInk(d.band),
              borderWidth: d.exercised ? 2 : 0,
              borderColor: hues.teal.ink,
            }}
          />
        ))}
        <Text style={[type.caption, { color: colors.muted, marginLeft: 6 }]}>
          14 days
        </Text>
      </View>
      <Muted>Outlined dots mean exercises done.</Muted>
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
            hue={JOINT_OUTCOME_STYLE[lc.outcome]?.hue ?? "mint"}
            icon={JOINT_OUTCOME_STYLE[lc.outcome]?.icon}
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
          label="Set review"
          onPress={() => toggle("review")}
        />
      </View>
      <Button compact label="Note a call" onPress={() => toggle("call")} />
      {panel === "review" ? (
        <View style={{ gap: spacing.sm }}>
          <Label>{`Review ${r.name} on`}</Label>
          <DateInput
            value={review}
            onChange={setReview}
            min={v.reviewMin}
            max={v.reviewMax}
          />
          <Muted>
            The patient is told and gets a reminder the day before. Pick a day
            within 6 months.
          </Muted>
          <Button
            label="Save review date"
            disabled={!review}
            loading={busy === `review:${r.patientUserId}`}
            onPress={async () => {
              if (
                await run(`review:${r.patientUserId}`, {
                  action: "review",
                  patientUserId: r.patientUserId,
                  reviewDay: review,
                })
              )
                setPanel(null);
            }}
          />
          {r.reviewDay ? (
            <LinkButton
              tone="muted"
              label="Clear review"
              disabled={busy === `review:${r.patientUserId}`}
              onPress={async () => {
                if (
                  await run(`review:${r.patientUserId}`, {
                    action: "review",
                    patientUserId: r.patientUserId,
                    reviewDay: null,
                  })
                )
                  setPanel(null);
              }}
            />
          ) : null}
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
  v: DoctorJointCareView;
  busy: boolean;
  run: Run;
}) {
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState<string | null>(null);
  const [areas, setAreas] = useState<JtArea[]>([]);
  const [worse, setWorse] = useState<JtWorse[]>([]);
  const [review, setReview] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const reset = () => {
    setOpen(false);
    setWho(null);
    setAreas([]);
    setWorse([]);
    setReview("");
  };
  const flip = <T,>(xs: T[], x: T) =>
    xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x];
  return (
    <Panel style={{ gap: spacing.sm }}>
      <View
        style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}
      >
        <IconTile icon="add-circle-outline" hue="mint" />
        <View style={{ flex: 1, gap: 2 }}>
          <SectionTitle>Start Easy joints for a patient</SectionTitle>
          <Muted>
            The patient gets a note, a daily set of home exercises for these
            joints and a pain diary. Their notes show here.
          </Muted>
        </View>
      </View>
      {done ? (
        <Notice tone="mint" icon="checkmark-circle-outline">
          {`${done} has been told.`}
        </Notice>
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
        <Muted>No recent patients without Easy joints.</Muted>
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
          <Label>Joints to work on</Label>
          <Wrap>
            {v.areas.map((x) => (
              <Chip
                key={x.key}
                label={x.label}
                selected={areas.includes(x.key)}
                onPress={() => setAreas((l) => flip(l, x.key))}
              />
            ))}
          </Wrap>
          <Label>Makes it worse (optional)</Label>
          <Wrap>
            {v.worse.map((x) => (
              <Chip
                key={x.key}
                label={x.label}
                selected={worse.includes(x.key)}
                onPress={() => setWorse((l) => flip(l, x.key))}
              />
            ))}
          </Wrap>
          <Label>Review date (optional)</Label>
          <DateInput
            value={review}
            onChange={setReview}
            min={v.reviewMin}
            max={v.reviewMax}
          />
          <ButtonRow>
            <Button
              flex
              label="Start"
              disabled={!who || !areas.length}
              loading={busy}
              onPress={async () => {
                if (!who) return;
                const name =
                  v.startable.find((s) => s.patientUserId === who)?.name ??
                  "The patient";
                if (
                  await run("start", {
                    action: "start",
                    patientUserId: who,
                    areas,
                    worseWith: worse,
                    reviewDay: review || null,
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
