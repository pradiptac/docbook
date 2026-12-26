import { useState } from "react";
import { Linking, Text, View } from "react-native";
import { Stack } from "expo-router";
import type {
  DoctorMindAction,
  DoctorMindCareView,
  MindCallOutcome,
  MindPatientRow,
} from "@docbook/api-client";
import { IconTile } from "@/components/habits";
import { Tag, TagRow } from "@/components/home-plans";
import {
  hoursLabel,
  MIND_LEVEL_HUE,
  MIND_OUTCOME_STYLE,
  MIND_STATE_STYLE,
  moodInk,
} from "@/components/mind";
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
import { colors, spacing, type } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

type Run = (key: string, body: DoctorMindAction) => Promise<boolean>;

const MOOD_WORD: Record<number, string> = {
  1: "very low",
  2: "low",
  3: "okay",
  4: "good",
  5: "great",
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function Wrap({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {children}
    </View>
  );
}

/** Plan P: the doctor's patients who share Calm mind: who may need a call, call notes and suggesting it at a visit. */
export default function MoodSleepScreen() {
  const handle = useErrorHandler();
  const data = useLoad<DoctorMindCareView>(() => api.getDoctorMindCare(), [], {
    fallback: "Could not load mood and sleep.",
  });
  const v = data.data;
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run: Run = async (key, body) => {
    setBusy(key);
    setError(null);
    try {
      data.setData(await api.updateDoctorMindCare(body));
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
        options={{ title: "Mood and sleep", headerTitle: "Mood and sleep" }}
      />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {v && c ? (
          <>
            <Muted>
              Your patients who use Calm mind and share it with you. A kind call
              after a run of low days or a high check score helps.
            </Muted>
            <ErrorText>{error}</ErrorText>
            <StatGrid>
              <Stat
                icon="leaf-outline"
                hue="mint"
                value={c.sharing}
                label={`Sharing with you (${c.notSharing} not sharing)`}
              />
              <Stat
                icon="checkmark-circle-outline"
                hue="teal"
                value={c.steady}
                label="Steady"
              />
              <Stat
                icon="call-outline"
                hue="lavender"
                value={c.needCall}
                label={`May need a call (${c.checkHigh} high check score)`}
              />
              <Stat
                icon="clipboard-outline"
                hue="sky"
                value={c.settledRate == null ? "–" : `${c.settledRate}%`}
                label="Settled at their last check"
              />
            </StatGrid>
            <TagRow>
              <Tag
                label={`${plural(c.callsMonth, "call")} this month`}
                hue="peach"
                icon="call-outline"
              />
              <Tag
                label={`${c.startedByYou} suggested by you`}
                hue="teal"
                icon="sparkles-outline"
              />
              {c.lowRun ? (
                <Tag
                  label={`${c.lowRun} with low days`}
                  hue="sky"
                  icon="rainy-outline"
                />
              ) : null}
              {c.poorSleep ? (
                <Tag
                  label={`${c.poorSleep} sleeping poorly`}
                  hue="amber"
                  icon="bed-outline"
                />
              ) : null}
            </TagRow>
            <Notice tone="grey" icon="lock-closed-outline">
              You see moods, sleep and check scores only for patients who share
              them, never their notes.
            </Notice>
            <SuggestCard v={v} busy={busy === "start"} run={run} />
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
                <SectionTitle>{`Other patients sharing with you (${v.others.length})`}</SectionTitle>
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
            {v.notSharing.length ? (
              <>
                <SectionTitle>{`Suggested, not sharing (${v.notSharing.length})`}</SectionTitle>
                {v.notSharing.map((p) => (
                  <Panel key={p.patientUserId} style={{ gap: spacing.sm }}>
                    <View
                      style={{
                        flexDirection: "row",
                        gap: spacing.md,
                        alignItems: "center",
                      }}
                    >
                      <IconTile
                        icon="hourglass-outline"
                        hue="amber"
                        size={36}
                      />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[type.headline, { color: colors.ink }]}>
                          {p.name}
                        </Text>
                        <Muted>{`Suggested ${p.startedLabel}. Details show once they choose to share`}</Muted>
                      </View>
                    </View>
                  </Panel>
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
  v,
  busy,
  run,
}: {
  row: MindPatientRow;
  v: DoctorMindCareView;
  busy: string | null;
  run: Run;
}) {
  const S = MIND_STATE_STYLE[row.state];
  const [open, setOpen] = useState(false);
  const [outcome, setOutcome] = useState<MindCallOutcome | null>(null);
  const [note, setNote] = useState("");
  const lc = row.lastCheck;
  const pc = row.prevCheck;
  const c = row.lastCall;
  return (
    <Panel style={{ gap: spacing.sm }}>
      <View
        style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}
      >
        <IconTile icon={S.icon} hue={S.hue} size={36} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: colors.ink }]}>{row.name}</Text>
          <Muted>{`${row.week.logged} of the last 7 days noted`}</Muted>
        </View>
      </View>
      <TagRow>
        <Tag label={row.stateLabel} hue={S.hue} icon={S.icon} />
        {lc ? (
          <Tag
            label={`Check ${lc.total}/12 · mood ${lc.phqScore}, worry ${lc.gadScore} (${lc.dayLabel})${
              pc ? ` · was ${pc.total}` : ""
            }`}
            hue={MIND_LEVEL_HUE[lc.level]}
            icon="clipboard-outline"
          />
        ) : (
          <Tag
            label="No two-week check yet"
            hue="teal"
            icon="clipboard-outline"
          />
        )}
        <Tag
          label={`${row.week.lowDays} low of ${row.week.logged} noted days`}
          hue="sky"
          icon="leaf-outline"
        />
        {row.week.sleepAvg != null ? (
          <Tag
            label={`Sleep ${hoursLabel(row.week.sleepAvg)}${
              row.week.regular === false ? " · irregular" : ""
            }`}
            hue="amber"
            icon="bed-outline"
          />
        ) : null}
        {row.startedByYou ? (
          <Tag label="Suggested by you" hue="teal" icon="sparkles-outline" />
        ) : null}
      </TagRow>
      <View
        style={{ flexDirection: "row", gap: 4, alignItems: "center" }}
        accessibilityLabel={`Last 14 days: ${row.last14
          .map((d) => `${d.label} ${d.mood ? MOOD_WORD[d.mood] : "not noted"}`)
          .join(", ")}`}
      >
        {row.last14.map((d) => (
          <View
            key={d.day}
            style={{
              flex: 1,
              height: 12,
              borderRadius: 6,
              backgroundColor: moodInk(d.mood),
            }}
          />
        ))}
        <Text style={[type.caption, { color: colors.muted, marginLeft: 6 }]}>
          14 days
        </Text>
      </View>
      {row.topTags.length ? (
        <Muted>{`On their mind: ${row.topTags.map((x) => x.label).join(", ")}`}</Muted>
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
            hue={MIND_OUTCOME_STYLE[c.outcome].hue}
            icon={MIND_OUTCOME_STYLE[c.outcome].icon}
          />
          <Muted>{`Called ${c.dayLabel} by ${c.byName}${c.note ? `: ${c.note}` : ""}`}</Muted>
        </View>
      ) : null}
      <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
        {row.phone ? (
          <Button
            flex
            compact
            variant="ghost"
            label="Call"
            onPress={() =>
              void Linking.openURL(`tel:${row.phone!.replace(/[^\d+]/g, "")}`)
            }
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
                setOpen(false);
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

function SuggestCard({
  v,
  busy,
  run,
}: {
  v: DoctorMindCareView;
  busy: boolean;
  run: Run;
}) {
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState<string | null>(null);
  const [told, setTold] = useState<string | null>(null);
  return (
    <Panel style={{ gap: spacing.sm }}>
      <View
        style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}
      >
        <IconTile icon="add-circle-outline" hue="mint" />
        <View style={{ flex: 1, gap: 2 }}>
          <SectionTitle>Suggest Calm mind to a patient</SectionTitle>
          <Muted>
            The patient gets a note with a link. They choose whether to share
            their mood and sleep with you.
          </Muted>
        </View>
      </View>
      {told ? <Notice tone="mint">{`${told} has been told.`}</Notice> : null}
      {!open ? (
        <Button
          compact
          variant="ghost"
          label="Pick a patient"
          disabled={!v.startable.length}
          onPress={() => {
            setOpen(true);
            setTold(null);
          }}
        />
      ) : null}
      {!v.startable.length ? (
        <Muted>No recent patients without Calm mind.</Muted>
      ) : null}
      {open && v.startable.length ? (
        <>
          <Label>Patient seen in the last 90 days</Label>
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
          <Button
            label="Suggest"
            disabled={!who}
            loading={busy}
            onPress={async () => {
              if (!who) return;
              const name =
                v.startable.find((s) => s.patientUserId === who)?.name ??
                "The patient";
              if (await run("start", { action: "start", patientUserId: who })) {
                setTold(name);
                setWho(null);
                setOpen(false);
              }
            }}
          />
          <LinkButton
            tone="muted"
            label="Cancel"
            onPress={() => {
              setOpen(false);
              setWho(null);
            }}
          />
        </>
      ) : null}
    </Panel>
  );
}
