import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { Stack } from "expo-router";
import type { CycleView } from "@docbook/api-client";
import {
  Button,
  ChipRow,
  ErrorText,
  Field,
  Label,
  LinkButton,
  Muted,
  Notice,
  Panel,
  ScrollScreen,
  StateView,
  ToggleRow,
} from "@/components/ui";
import { TileHeading } from "@/components/visit-extras";
import { DateInput, StatTile, dmy } from "@/components/life-stage";
import { api } from "@/lib/api";
import { istIsoDate } from "@/lib/format";
import { colors, hues } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

/** Plan F2: a private period tracker with predictions from her own cycles. */

const DAY = 86_400_000;
const between = (a: string, b: string) =>
  Math.round(
    (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY,
  );
const cap = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);

function LogForm({
  view,
  onSaved,
}: {
  view: CycleView;
  onSaved: (v: CycleView) => void;
}) {
  const handle = useErrorHandler();
  const today = istIsoDate();
  const [startOn, setStartOn] = useState(today);
  const [endOn, setEndOn] = useState("");
  const [flow, setFlow] = useState<string | null>(null);
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      onSaved(
        await api.logPeriod({
          startOn,
          endOn: endOn || null,
          flow,
          symptoms,
          note: note.trim() || null,
        }),
      );
      setStartOn(istIsoDate());
      setEndOn("");
      setFlow(null);
      setSymptoms([]);
      setNote("");
    } catch (e) {
      setError(handle(e, "Could not save."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel style={{ gap: 8 }}>
      <TileHeading
        icon="water-outline"
        hue="rose"
        title="Log a period"
        hint="Leave the end empty if it hasn't ended yet."
      />
      <Label>Started on</Label>
      <DateInput value={startOn} onChange={setStartOn} max={today} />
      <Label>Ended on (optional)</Label>
      <DateInput
        value={endOn}
        onChange={setEndOn}
        max={today}
        min={startOn || undefined}
      />
      <Label>Flow</Label>
      <ChipRow
        options={view.flows.map((f) => ({ value: f, label: cap(f) }))}
        value={flow}
        onChange={(v) => setFlow(v === flow ? null : v)}
      />
      <Label>How you felt</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {view.symptoms.map((s) => {
          const on = symptoms.includes(s);
          return (
            <Text
              key={s}
              onPress={() =>
                setSymptoms((xs) =>
                  on ? xs.filter((x) => x !== s) : [...xs, s],
                )
              }
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              style={{
                borderWidth: 1,
                borderColor: on ? hues.lavender.ink : colors.border,
                backgroundColor: on ? hues.lavender.soft : colors.panel,
                color: on ? hues.lavender.ink : colors.ink,
                borderRadius: 999,
                paddingHorizontal: 12,
                paddingVertical: 6,
                fontSize: 13,
                overflow: "hidden",
              }}
            >
              {cap(s)}
            </Text>
          );
        })}
      </View>
      <Label>Note (only you see it)</Label>
      <Field value={note} onChangeText={(t) => setNote(t.slice(0, 300))} />
      <ErrorText>{error}</ErrorText>
      <Button
        label="Save"
        onPress={() => void save()}
        loading={busy}
        disabled={!startOn}
      />
    </Panel>
  );
}

export default function PeriodsScreen() {
  const handle = useErrorHandler();
  const data = useLoad<CycleView>(() => api.cycle(), []);
  const [busy, setBusy] = useState(false);
  const v = data.data;
  const today = istIsoDate();
  const s = v?.summary;
  const ongoing = v?.logs.find(
    (l) => !l.endOn && between(l.startOn, today) <= 14,
  );

  async function run(fn: () => Promise<CycleView>) {
    setBusy(true);
    try {
      data.setData(await fn());
    } catch (e) {
      Alert.alert(handle(e, "Something went wrong."));
    } finally {
      setBusy(false);
    }
  }

  const nextText = !s?.nextStart
    ? "Log a period"
    : s.lateDays
      ? `${s.lateDays} ${s.lateDays === 1 ? "day" : "days"} late`
      : between(today, s.nextStart) === 0
        ? "Today"
        : `In ${between(today, s.nextStart)} days`;

  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "Period tracker", headerTitle: "Period tracker" }}
      />
      <Muted>
        Log your periods and see when the next one is likely. Private unless you
        choose to share.
      </Muted>
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {v && s ? (
          <>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <StatTile
                icon="water-outline"
                hue="rose"
                label="Next period"
                value={nextText}
                hint={s.nextStart ? `Expected ${dmy(s.nextStart)}` : null}
              />
              <StatTile
                icon="calendar-outline"
                hue="sky"
                label="Cycle day"
                value={s.cycleDay ? `Day ${s.cycleDay}` : "—"}
                hint={s.lastStart ? `Started ${dmy(s.lastStart)}` : null}
              />
              <StatTile
                icon="sync-outline"
                hue="lavender"
                label="Average cycle"
                value={`${s.cycleDays} days`}
                hint={
                  s.cyclesCounted
                    ? `From ${s.cyclesCounted} ${s.cyclesCounted === 1 ? "cycle" : "cycles"}`
                    : "Usual starting value"
                }
              />
              <StatTile
                icon="sparkles-outline"
                hue="peach"
                label="Average period"
                value={`${s.periodDays} days`}
                hint={
                  s.cyclesCounted ? "From your logs" : "Usual starting value"
                }
              />
            </View>
            {s.notes.length ? (
              <Notice tone="amber" icon="alert-circle-outline">
                {`${s.notes.join(" ")} Cycles change for many reasons, like stress or travel. Worth mentioning to a gynaecologist if it keeps happening.`}
              </Notice>
            ) : null}
            {ongoing ? (
              <Panel style={{ gap: 8 }}>
                <TileHeading
                  icon="water-outline"
                  hue="rose"
                  title={`Period started ${dmy(ongoing.startOn)}`}
                  hint={`Day ${between(ongoing.startOn, today) + 1}`}
                />
                <Button
                  compact
                  variant="ghost"
                  label="It ended today"
                  loading={busy}
                  onPress={() =>
                    void run(() => api.editPeriod(ongoing.id, { endOn: today }))
                  }
                />
              </Panel>
            ) : null}
            {s.upcoming.length ? (
              <Panel style={{ gap: 6 }}>
                <TileHeading
                  icon="calendar-outline"
                  hue="sky"
                  title="Coming up"
                />
                {s.upcoming.map((d) => (
                  <Text
                    key={d}
                    style={{ color: colors.ink }}
                  >{`Period expected around ${dmy(d)}`}</Text>
                ))}
                {s.fertileWindow ? (
                  <Text
                    style={{ color: hues.teal.ink }}
                  >{`Fertile days (estimate): ${dmy(s.fertileWindow.from)} to ${dmy(s.fertileWindow.to)}`}</Text>
                ) : null}
                <Muted>
                  {s.reliable
                    ? "Predictions come from your own cycles. The fertile days are a rough estimate and not a way to avoid pregnancy."
                    : "Log two or three periods and the predictions will follow your own cycle."}
                </Muted>
              </Panel>
            ) : null}
            <LogForm view={v} onSaved={(n) => data.setData(n)} />
            {v.logs.length ? (
              <Panel style={{ gap: 6 }}>
                <TileHeading
                  icon="list-outline"
                  hue="rose"
                  title="Past periods"
                />
                {v.logs.map((l) => (
                  <View
                    key={l.id}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 8,
                      paddingVertical: 3,
                    }}
                  >
                    <View
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 4,
                        backgroundColor: hues.rose.ink,
                      }}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.ink }}>
                        {`${dmy(l.startOn)}${l.endOn ? ` to ${dmy(l.endOn)}` : " · ongoing"}${l.days ? ` · ${l.days} days` : ""}`}
                      </Text>
                      {l.flow || l.symptoms.length || l.note ? (
                        <Text
                          style={{ color: colors.muted, fontSize: 12 }}
                          numberOfLines={1}
                        >
                          {cap(
                            [l.flow, ...l.symptoms].filter(Boolean).join(", "),
                          )}
                          {l.note ? ` · ${l.note}` : ""}
                        </Text>
                      ) : null}
                    </View>
                    <LinkButton
                      label="Remove"
                      tone="muted"
                      onPress={() =>
                        Alert.alert("Remove this period?", undefined, [
                          { text: "Keep", style: "cancel" },
                          {
                            text: "Remove",
                            style: "destructive",
                            onPress: () =>
                              void run(() => api.removePeriod(l.id)),
                          },
                        ])
                      }
                    />
                  </View>
                ))}
              </Panel>
            ) : null}
            <Panel style={{ gap: 4 }}>
              <ToggleRow
                label={
                  v.shareWithDoctors
                    ? "Shared with doctors you've visited"
                    : "Private to you"
                }
                hint="Turn on to let doctors you have a visit with see your cycle dates, averages and symptoms before the visit. Your notes stay private."
                value={v.shareWithDoctors}
                disabled={busy}
                onChange={(on) => void run(() => api.setCycleSharing(on))}
              />
            </Panel>
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
