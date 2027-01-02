import { useState } from "react";
import { Alert, Pressable, RefreshControl, Text, View } from "react-native";
import { Stack, router } from "expo-router";
import type { ActivityView } from "@docbook/api-client";
import type { MessageKey } from "@docbook/i18n";
import { istDayOf } from "@docbook/validation";
import { DateInput } from "@/components/life-stage";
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
import { PhoneHealthPanel } from "@/components/phone-health";
import { TileHeading } from "@/components/visit-extras";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n/locale";
import { syncThisPhone } from "@/lib/phone-health";
import { useSession } from "@/lib/session";
import { colors, hues, type Hue } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const BUILT_IN: Record<string, MessageKey> = {
  walk: "activity.w_walk",
  run: "activity.w_run",
  cycle: "activity.w_cycle",
  yoga: "activity.w_yoga",
  gym: "activity.w_gym",
  swim: "activity.w_swim",
  dance: "activity.w_dance",
  sport: "activity.w_sport",
  workout: "activity.workout",
};
const EFFORT: MessageKey[] = ["activity.easy", "activity.medium", "activity.hard"];
const READING: Record<string, { key: MessageKey; unit: string }> = {
  bp: { key: "engage.v_bp", unit: "mmHg" },
  sugar: { key: "engage.v_sugar", unit: "mg/dL" },
  weight: { key: "engage.v_weight", unit: "kg" },
  pulse: { key: "engage.v_pulse", unit: "bpm" },
  resting: { key: "activity.resting", unit: "bpm" },
  heart: { key: "activity.heart", unit: "bpm" },
  sleep: { key: "activity.sleep", unit: "h" },
};
const dmy = (iso: string) => iso.split("-").reverse().join("/");
const num = (n: number) => n.toLocaleString("en-IN");

/** Patient: steps and workouts for the person or a family member, with charts. */
export default function ActivityScreen() {
  const t = useT();
  const handle = useErrorHandler();
  const [days, setDays] = useState<7 | 30 | 90>(7);
  const [member, setMember] = useState("");
  const data = useLoad<ActivityView>(() => api.getActivity({ days, member: member || null }), [days, member], {
    fallback: t("activity.failed"),
  });
  const [error, setError] = useState<string | null>(null);
  const v = data.data;
  const userId = useSession().me?.user.id ?? null;
  // Pull to refresh reads the phone first, when this phone is connected.
  const pull = async () => {
    if (userId) await syncThisPhone(userId).catch(() => undefined);
    await data.reload();
  };

  const workout = (k: string) => {
    const key = BUILT_IN[k.toLowerCase()];
    return key ? t(key) : k;
  };
  const startGoal = (kind: "steps" | "active", target: number) =>
    api
      .createGoal({ kind, target })
      .then(() => router.push("/goals"))
      .catch((err) => setError(handle(err, t("activity.failed"))));
  /** A doctor's target takes the place of our own suggestion. */
  const hasTarget = (kind: "steps" | "active") => (v?.doctors ?? []).some((d) => d.target?.[kind] != null);
  const save = (work: Promise<unknown>) =>
    work.then(() => data.reload({ silent: true })).catch((err) => setError(handle(err, t("activity.failed"))));
  const share = (doctorId: string, on: boolean) => save(api.shareActivity(doctorId, on));
  const dropTarget = (doctorId: string) =>
    Alert.alert(t("activity.targetRemoveAsk"), undefined, [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("activity.targetRemove"), style: "destructive", onPress: () => void save(api.dropActivityTarget(doctorId)) },
    ]);
  const remove = (id: string) =>
    Alert.alert(t("activity.removeAsk"), undefined, [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("activity.remove"),
        style: "destructive",
        onPress: () =>
          void api
            .deleteWorkout(id)
            .then(() => data.reload())
            .catch((err) => setError(handle(err, t("activity.failed")))),
      },
    ]);

  return (
    <ScrollScreen refreshControl={<RefreshControl refreshing={data.refreshing} onRefresh={() => void pull()} />}>
      <Stack.Screen options={{ title: t("activity.title"), headerTitle: t("activity.title") }} />
      <ChipRow
        options={([7, 30, 90] as const).map((n) => ({ value: n, label: t("activity.lastDays", { n }) }))}
        value={days}
        onChange={setDays}
      />
      {v?.people.length ? (
        <ChipRow
          wrap
          options={[{ value: "", label: t("activity.me") }, ...v.people.map((p) => ({ value: p.id, label: p.name }))]}
          value={member}
          onChange={setMember}
        />
      ) : null}
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {v ? (
          <>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              <Stat icon="footsteps-outline" hue="teal" label={t("activity.stepsToday")} value={v.todayPoint.steps} />
              <Stat icon="trending-up-outline" hue="sky" label={t("activity.avgSteps")} value={v.summary.avgSteps} />
              <Stat icon="timer-outline" hue="peach" label={t("activity.activeMinutes")} value={v.summary.totalMinutes} />
              <Stat icon="calendar-outline" hue="lavender" label={t("activity.activeDays")} value={v.summary.activeDays} />
            </View>

            {v.restingUp ? (
              <Notice tone="amber" icon="heart-outline">
                {t("activity.restingUp")}
              </Notice>
            ) : null}
            {v.phone && userId ? (
              <PhoneHealthPanel
                key={v.phone.link?.connectedAt ?? "none"}
                phone={v.phone}
                userId={userId}
                onChanged={() => data.reload({ silent: true })}
              />
            ) : null}

            <DayForm key={`day-${member}-${v.today}`} view={v} member={member} onSaved={data.reload} />
            <WorkoutForm key={`work-${member}-${v.today}`} view={v} member={member} name={workout} onSaved={data.reload} />

            <Panel style={{ gap: 10 }}>
              <TileHeading icon="footsteps-outline" hue="teal" title={t("activity.steps")} />
              {v.summary.stepDays ? (
                <Columns points={v.points.map((p) => ({ date: p.date, value: p.steps ?? 0 }))} hue="teal" label={t("activity.steps")} />
              ) : (
                <Muted>{t("activity.noDays")}</Muted>
              )}
            </Panel>
            <Panel style={{ gap: 10 }}>
              <TileHeading icon="timer-outline" hue="peach" title={t("activity.activeMinutes")} />
              {v.summary.totalMinutes ? (
                <Columns
                  points={v.points.map((p) => ({ date: p.date, value: p.minutes }))}
                  hue="peach"
                  label={t("activity.activeMinutes")}
                />
              ) : (
                <Muted>{t("activity.noWorkouts")}</Muted>
              )}
            </Panel>

            <Panel style={{ gap: 8 }}>
              <TileHeading icon="heart-outline" hue="rose" title={t("activity.readings")} />
              {v.readings.length ? (
                Object.entries(READING).map(([type, r]) => {
                  const last = v.readings.filter((x) => x.type === type).at(-1);
                  return last ? (
                    <View key={type} style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                      <Text style={{ color: colors.ink, flex: 1 }}>{t(r.key)}</Text>
                      <Text style={{ color: colors.ink, fontWeight: "600" }}>
                        {last.value2 == null ? last.value : `${last.value}/${last.value2}`} {r.unit}
                      </Text>
                      <Muted>{dmy(last.date)}</Muted>
                    </View>
                  ) : null;
                })
              ) : (
                <Muted>{t("activity.noReadings")}</Muted>
              )}
            </Panel>

            {v.suggested && !(hasTarget("steps") && hasTarget("active")) ? (
              <Panel style={{ gap: 8 }}>
                <TileHeading icon="flag-outline" hue="mint" title={t("activity.goals")} />
                <Muted>{t("activity.goalWhy")}</Muted>
                {hasTarget("steps") ? null : (
                  <Button
                    label={t("activity.goalSteps", { n: num(v.suggested.steps) })}
                    variant="ghost"
                    onPress={() => void startGoal("steps", v.suggested!.steps)}
                  />
                )}
                {hasTarget("active") ? null : (
                  <Button
                    label={t("activity.goalActive", { n: num(v.suggested.active) })}
                    variant="ghost"
                    onPress={() => void startGoal("active", v.suggested!.active)}
                  />
                )}
                <LinkButton label={t("activity.allGoals")} onPress={() => router.push("/goals")} />
              </Panel>
            ) : null}
            {v.doctors?.map((d) =>
              d.target ? (
                <Panel key={d.id} style={{ gap: 8 }}>
                  <TileHeading
                    icon="medkit-outline"
                    hue="sky"
                    title={t("activity.targetFrom", { name: d.name })}
                    hint={dmy(istDayOf(d.target.setAt))}
                  />
                  {d.target.note ? <Text style={{ color: colors.ink }}>{d.target.note}</Text> : null}
                  {d.target.steps ? (
                    <Button
                      label={t("activity.goalSteps", { n: num(d.target.steps) })}
                      variant="ghost"
                      onPress={() => void startGoal("steps", d.target!.steps!)}
                    />
                  ) : null}
                  {d.target.active ? (
                    <Button
                      label={t("activity.goalActive", { n: num(d.target.active) })}
                      variant="ghost"
                      onPress={() => void startGoal("active", d.target!.active!)}
                    />
                  ) : null}
                  <LinkButton label={t("activity.targetRemove")} tone="muted" onPress={() => dropTarget(d.id)} />
                </Panel>
              ) : null,
            )}
            {v.doctors ? (
              <Panel style={{ gap: 8 }}>
                <TileHeading icon="medkit-outline" hue="sky" title={t("activity.share")} />
                <Muted>{t("activity.shareIntro")}</Muted>
                {v.doctors.length ? (
                  v.doctors.map((d) => <ToggleRow key={d.id} label={d.name} value={d.sharing} onChange={(on) => void share(d.id, on)} />)
                ) : (
                  <Muted>{t("activity.shareNone")}</Muted>
                )}
              </Panel>
            ) : null}
            <ErrorText>{error}</ErrorText>

            <WorkoutList key={`list-${member}-${days}`} view={v} name={workout} onRemove={remove} />
            <Notice tone="sky" icon="information-circle-outline">
              {t("activity.note")}
            </Notice>
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}

function Stat({
  icon,
  hue,
  label,
  value,
}: {
  icon: React.ComponentProps<typeof TileHeading>["icon"];
  hue: Hue;
  label: string;
  value: number | null;
}) {
  return (
    <Panel style={{ flexGrow: 1, flexBasis: "45%" }}>
      <TileHeading icon={icon} hue={hue} title={value == null ? "–" : num(value)} hint={label} />
    </Panel>
  );
}

/** One measure over days. Tap a column to read that day; it starts on the newest. */
function Columns({ points, hue, label }: { points: Array<{ date: string; value: number }>; hue: Hue; label: string }) {
  const [at, setAt] = useState(points.length - 1);
  const top = Math.max(...points.map((p) => p.value), 1);
  const on = points[Math.min(at, points.length - 1)]!;
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: colors.ink, fontWeight: "600" }} accessibilityLiveRegion="polite">
        {dmy(on.date)}: {num(on.value)}
      </Text>
      <View
        style={{ flexDirection: "row", alignItems: "flex-end", height: 120, borderBottomWidth: 1, borderColor: colors.border }}
        accessibilityLabel={label}
      >
        {points.map((p, i) => (
          <Pressable
            key={p.date}
            onPress={() => setAt(i)}
            accessibilityLabel={`${dmy(p.date)}: ${num(p.value)}`}
            style={{ flex: 1, height: "100%", justifyContent: "flex-end", alignItems: "center", paddingHorizontal: 1 }}
          >
            {p.value ? (
              <View
                style={{
                  width: "100%",
                  maxWidth: 24,
                  height: `${Math.max(2, (p.value / top) * 100)}%`,
                  backgroundColor: hues[hue].ink,
                  opacity: p.date === on.date ? 1 : 0.6,
                  borderTopLeftRadius: 4,
                  borderTopRightRadius: 4,
                }}
              />
            ) : null}
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Muted>{dmy(points[0]!.date)}</Muted>
        <Muted>{dmy(points.at(-1)!.date)}</Muted>
      </View>
    </View>
  );
}

const text = (n: number | null | undefined) => (n == null ? "" : String(n));
const decimal = (s: string) => s.replace(",", ".").replace(/[^\d.]/g, "");

function DayForm({ view, member, onSaved }: { view: ActivityView; member: string; onSaved: () => Promise<unknown> }) {
  const t = useT();
  const handle = useErrorHandler();
  // What is saved for a day fills the form, so saving again corrects it.
  const saved = (date: string) => {
    const d = view.saved.find((x) => x.date === date);
    return { date, steps: text(d?.steps), distanceKm: text(d?.distanceKm), calories: text(d?.calories) };
  };
  const [f, setF] = useState(() => saved(view.today));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      await api.saveActivityDay({ ...f, member: member || null });
      setMsg({ ok: true, text: t("activity.saved") });
      await onSaved();
    } catch (err) {
      setMsg({ ok: false, text: handle(err, t("activity.failed")) ?? t("activity.failed") });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel style={{ gap: 8 }}>
      <TileHeading icon="add-circle-outline" hue="teal" title={t("activity.addDay")} />
      <Label>{t("activity.date")}</Label>
      <DateInput label={t("activity.date")} value={f.date} onChange={(d) => setF(saved(d))} />
      <Label>{t("activity.steps")}</Label>
      <Field
        value={f.steps}
        onChangeText={(s) => setF({ ...f, steps: s.replace(/\D/g, "") })}
        keyboardType="number-pad"
        accessibilityLabel={t("activity.steps")}
      />
      <Label>{t("activity.distance")}</Label>
      <Field
        value={f.distanceKm}
        onChangeText={(s) => setF({ ...f, distanceKm: decimal(s) })}
        keyboardType="decimal-pad"
        accessibilityLabel={t("activity.distance")}
      />
      <Label>{t("activity.calories")}</Label>
      <Field
        value={f.calories}
        onChangeText={(s) => setF({ ...f, calories: s.replace(/\D/g, "") })}
        keyboardType="number-pad"
        accessibilityLabel={t("activity.calories")}
      />
      {msg?.ok ? <Muted>{msg.text}</Muted> : <ErrorText>{msg?.text ?? null}</ErrorText>}
      <Button
        label={t("activity.save")}
        loading={busy}
        disabled={!f.date || !(f.steps || f.distanceKm || f.calories)}
        onPress={() => void save()}
      />
    </Panel>
  );
}

function WorkoutForm({
  view,
  member,
  name,
  onSaved,
}: {
  view: ActivityView;
  member: string;
  name: (k: string) => string;
  onSaved: () => Promise<unknown>;
}) {
  const t = useT();
  const handle = useErrorHandler();
  const [f, setF] = useState({ date: view.today, kind: view.workoutTypes[0] ?? "", minutes: "30", effort: 2 });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      await api.addWorkout({ ...f, minutes: Number(f.minutes), member: member || null });
      setMsg({ ok: true, text: t("activity.saved") });
      await onSaved();
    } catch (err) {
      setMsg({ ok: false, text: handle(err, t("activity.failed")) ?? t("activity.failed") });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel style={{ gap: 8 }}>
      <TileHeading icon="barbell-outline" hue="peach" title={t("activity.addWorkout")} />
      <ChipRow
        wrap
        options={view.workoutTypes.map((k) => ({ value: k, label: name(k) }))}
        value={f.kind}
        onChange={(kind) => setF({ ...f, kind })}
      />
      <Label>{t("activity.minutes")}</Label>
      <Field
        value={f.minutes}
        onChangeText={(s) => setF({ ...f, minutes: s.replace(/\D/g, "") })}
        keyboardType="number-pad"
        accessibilityLabel={t("activity.minutes")}
      />
      <Label>{t("activity.effort")}</Label>
      <ChipRow
        options={EFFORT.map((k, i) => ({ value: i + 1, label: t(k) }))}
        value={f.effort}
        onChange={(effort) => setF({ ...f, effort })}
      />
      <Label>{t("activity.date")}</Label>
      <DateInput label={t("activity.date")} value={f.date} onChange={(date) => setF({ ...f, date })} />
      {msg?.ok ? <Muted>{msg.text}</Muted> : <ErrorText>{msg?.text ?? null}</ErrorText>}
      <Button label={t("activity.save")} loading={busy} disabled={!f.date || !f.kind || !f.minutes} onPress={() => void save()} />
    </Panel>
  );
}

const PAGE = 10;
function WorkoutList({ view, name, onRemove }: { view: ActivityView; name: (k: string) => string; onRemove: (id: string) => void }) {
  const t = useT();
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);
  const q = query.trim().toLowerCase();
  const rows = view.sessions.filter((s) => !q || `${name(s.kind)} ${dmy(s.date)}`.toLowerCase().includes(q));
  return (
    <Panel style={{ gap: 8 }}>
      <TileHeading icon="list-outline" hue="amber" title={t("activity.workoutsList")} />
      {view.sessions.length > PAGE ? (
        <Field value={query} onChangeText={setQuery} placeholder={t("table.search")} accessibilityLabel={t("table.search")} />
      ) : null}
      {rows.length ? null : <Muted>{t("activity.noWorkouts")}</Muted>}
      {rows.slice(0, shown).map((s) => (
        <View key={s.id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.ink, fontWeight: "600" }}>{name(s.kind)}</Text>
            <Muted>
              {[
                dmy(s.date),
                `${s.minutes} ${t("activity.minutes").toLowerCase()}`,
                s.effort ? t(EFFORT[s.effort - 1] ?? EFFORT[1]!) : null,
                s.fromPhone ? t("activity.fromPhone") : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </Muted>
          </View>
          <LinkButton label={t("activity.remove")} tone="muted" onPress={() => onRemove(s.id)} />
        </View>
      ))}
      {rows.length > shown ? <LinkButton label={t("engage.loadMore")} onPress={() => setShown(shown + PAGE)} /> : null}
    </Panel>
  );
}
