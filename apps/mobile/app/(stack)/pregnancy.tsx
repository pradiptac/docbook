import { useEffect, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { router, Stack } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type {
  Pregnancy,
  PregnancyItemKind,
  PregnancyList,
} from "@docbook/api-client";
import {
  Button,
  ButtonRow,
  ChipRow,
  ErrorText,
  Label,
  LinkButton,
  Muted,
  Notice,
  Panel,
  ScrollScreen,
  StateView,
} from "@/components/ui";
import { TileHeading } from "@/components/visit-extras";
import { DateInput, IconTile, ProgressBar, dmy } from "@/components/life-stage";
import { api } from "@/lib/api";
import { istIsoDate } from "@/lib/format";
import { colors, hues, type Hue } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

/** Plan F2: a pregnancy, week by week, with a kick counter and warning signs. */

type Item = Pregnancy["items"][number];
type IconName = React.ComponentProps<typeof Ionicons>["name"];

const KIND: Record<PregnancyItemKind, { icon: IconName; hue: Hue }> = {
  visit: { icon: "medkit-outline", hue: "teal" },
  test: { icon: "flask-outline", hue: "sky" },
  scan: { icon: "scan-outline", hue: "lavender" },
  vaccine: { icon: "shield-checkmark-outline", hue: "mint" },
  plan: { icon: "bag-handle-outline", hue: "peach" },
  habit: { icon: "nutrition-outline", hue: "amber" },
};

const TRIMESTER = [
  "",
  "First trimester",
  "Second trimester",
  "Third trimester",
];

function StartForm({
  people,
  onStarted,
}: {
  people: PregnancyList["people"];
  onStarted: (d: PregnancyList) => void;
}) {
  const handle = useErrorHandler();
  const [member, setMember] = useState(people[0]?.key ?? "self");
  const [mode, setMode] = useState<"lmp" | "due">("lmp");
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function start() {
    setBusy(true);
    setError(null);
    try {
      onStarted(
        await api.startPregnancy({
          member,
          ...(mode === "lmp" ? { lmpDate: date } : { dueDate: date }),
        }),
      );
    } catch (e) {
      setError(handle(e, "Could not start."));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel style={{ gap: 8 }}>
      <TileHeading
        icon="heart-outline"
        hue="rose"
        title="Start following a pregnancy"
        hint="See the week, what to plan next, and a kick counter from 28 weeks."
      />
      {people.length > 1 ? (
        <>
          <Label>For</Label>
          <ChipRow
            options={people.map((p) => ({ value: p.key, label: p.name }))}
            value={member}
            onChange={setMember}
          />
        </>
      ) : null}
      <Label>I know</Label>
      <ChipRow
        options={[
          { value: "lmp" as const, label: "Last period date" },
          { value: "due" as const, label: "Due date" },
        ]}
        value={mode}
        onChange={(v) => {
          setMode(v);
          setDate("");
        }}
      />
      <Label>
        {mode === "lmp" ? "First day of the last period" : "Due date"}
      </Label>
      <DateInput
        value={date}
        onChange={setDate}
        max={mode === "lmp" ? istIsoDate() : undefined}
        min={mode === "due" ? istIsoDate() : undefined}
      />
      <Muted>
        This also marks the health profile as pregnant, so doctors writing a
        prescription see it.
      </Muted>
      <ErrorText>{error}</ErrorText>
      <Button
        label="Start"
        onPress={() => void start()}
        loading={busy}
        disabled={!date}
      />
    </Panel>
  );
}

function WarningSigns({ signs }: { signs: string[] }) {
  return (
    <Panel
      style={{
        gap: 8,
        backgroundColor: hues.rose.soft,
        borderColor: hues.rose.soft,
      }}
    >
      <TileHeading
        icon="call-outline"
        hue="rose"
        title="Call your doctor or go to hospital now if you have"
      />
      {signs.map((s) => (
        <View
          key={s}
          style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}
        >
          <Ionicons
            name="warning-outline"
            size={15}
            color={hues.rose.ink}
            style={{ marginTop: 2 }}
          />
          <Text style={{ color: colors.ink, flex: 1 }}>{s}</Text>
        </View>
      ))}
    </Panel>
  );
}

function KickCounter({
  p,
  onSaved,
}: {
  p: Pregnancy;
  onSaved: (d: PregnancyList) => void;
}) {
  const handle = useErrorHandler();
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [kicks, setKicks] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (startedAt === null) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [startedAt]);
  const elapsed = startedAt ? Math.floor((now - startedAt) / 1000) : 0;
  const clock = `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;

  async function save() {
    if (startedAt === null) return;
    setBusy(true);
    try {
      onSaved(
        await api.addKickCount(p.id, {
          kicks,
          minutes: Math.max(1, Math.ceil((Date.now() - startedAt) / 60000)),
        }),
      );
      setStartedAt(null);
      setKicks(0);
    } catch (e) {
      Alert.alert(handle(e, "Could not save."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel style={{ gap: 10 }}>
      <TileHeading
        icon="footsteps-outline"
        hue="peach"
        title="Kick counter"
        hint="Once a day when the baby is active: count kicks, rolls or flutters to 10. Most babies get there within 2 hours."
      />
      {!p.kickCounterOpen ? (
        <Muted>The kick counter opens at 28 weeks.</Muted>
      ) : startedAt === null ? (
        <Button
          label="Start counting"
          onPress={() => {
            setStartedAt(Date.now());
            setNow(Date.now());
            setKicks(0);
          }}
        />
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          <Pressable
            onPress={() => setKicks((k) => Math.min(100, k + 1))}
            accessibilityLabel={`Kick felt. ${kicks} so far`}
            style={({ pressed }) => ({
              width: 112,
              height: 112,
              borderRadius: 56,
              backgroundColor: hues.peach.ink,
              alignItems: "center",
              justifyContent: "center",
              transform: [{ scale: pressed ? 0.95 : 1 }],
            })}
          >
            <Text style={{ color: colors.onPrimary, fontSize: 36, fontWeight: "700" }}>
              {kicks}
            </Text>
            <Text style={{ color: colors.onPrimary, fontSize: 12 }}>Tap each kick</Text>
          </Pressable>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={{ color: colors.muted }}>
              Time{" "}
              <Text style={{ color: colors.ink, fontWeight: "700" }}>
                {clock}
              </Text>
            </Text>
            {kicks >= 10 ? (
              <Text style={{ color: hues.mint.ink, fontWeight: "600" }}>
                10 kicks reached
              </Text>
            ) : elapsed > 7200 ? (
              <Text style={{ color: hues.rose.ink, fontWeight: "600" }}>
                Over 2 hours. Call your doctor today.
              </Text>
            ) : null}
            <Button
              compact
              label="Stop and save"
              onPress={() => void save()}
              loading={busy}
            />
            <LinkButton
              label="Cancel"
              tone="muted"
              onPress={() => setStartedAt(null)}
            />
          </View>
        </View>
      )}
      {p.kicks.slice(0, 5).map((k) => (
        <View
          key={k.id}
          style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
        >
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: k.needsDoctor ? hues.rose.ink : hues.mint.ink,
            }}
          />
          <Text
            style={{ color: colors.ink, flex: 1 }}
          >{`${dmy(k.startedAt.slice(0, 10))} · ${k.kicks} kicks in ${k.minutes} min`}</Text>
          {k.needsDoctor ? (
            <Text style={{ color: hues.rose.ink, fontSize: 12 }}>
              Call your doctor
            </Text>
          ) : null}
        </View>
      ))}
    </Panel>
  );
}

function Schedule({
  p,
  onToggle,
  busy,
}: {
  p: Pregnancy;
  onToggle: (i: Item) => void;
  busy: string | null;
}) {
  const groups: { state: Item["state"]; title: string; hue: Hue }[] = [
    { state: "now", title: "Now", hue: "sky" },
    {
      state: "missed",
      title: "Missed? Ask your doctor if it can still be done",
      hue: "amber",
    },
    { state: "later", title: "Coming up", hue: "lavender" },
    { state: "habit", title: "Every day", hue: "peach" },
    { state: "done", title: "Done", hue: "mint" },
  ];
  return (
    <>
      {groups.map((g) => {
        const items = p.items.filter(
          (i) =>
            i.state === g.state &&
            (g.state !== "habit" ||
              (p.week >= i.fromWeek && p.week <= i.toWeek)),
        );
        if (!items.length) return null;
        return (
          <Panel key={g.state} style={{ gap: 8 }}>
            <Text style={{ color: hues[g.hue].ink, fontWeight: "700" }}>
              {g.title}
            </Text>
            {items.map((i) => {
              const k = KIND[i.kind];
              const done = i.state === "done";
              return (
                <Pressable
                  key={i.key}
                  disabled={i.kind === "habit" || busy === i.key}
                  onPress={() => onToggle(i)}
                  accessibilityRole={
                    i.kind === "habit" ? undefined : "checkbox"
                  }
                  accessibilityState={
                    i.kind === "habit" ? undefined : { checked: done }
                  }
                  style={{
                    flexDirection: "row",
                    gap: 10,
                    alignItems: "center",
                    opacity: busy === i.key ? 0.5 : 1,
                  }}
                >
                  <IconTile icon={k.icon} hue={k.hue} size={32} />
                  <View style={{ flex: 1, gap: 1 }}>
                    <Text style={{ color: colors.ink, fontWeight: "600" }}>
                      {i.label}
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>
                      {i.kind === "habit"
                        ? `Weeks ${i.fromWeek}–${i.toWeek}`
                        : `Weeks ${i.fromWeek}–${i.toWeek} · ${dmy(i.fromDate)} to ${dmy(i.toDate)}`}
                      {done && i.doneOn ? ` · done ${dmy(i.doneOn)}` : ""}
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>
                      {i.hint}
                    </Text>
                  </View>
                  {i.kind === "habit" ? null : (
                    <Ionicons
                      name={done ? "checkbox" : "square-outline"}
                      size={24}
                      color={done ? hues.mint.ink : colors.muted}
                    />
                  )}
                </Pressable>
              );
            })}
          </Panel>
        );
      })}
    </>
  );
}

export default function PregnancyScreen() {
  const handle = useErrorHandler();
  const data = useLoad<PregnancyList>(() => api.pregnancies(), []);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [editDue, setEditDue] = useState<string | null>(null);
  const [ended, setEnded] = useState<"born" | "ended" | null>(null);
  const list = data.data?.pregnancies ?? [];
  const p = list.find((x) => x.id === activeId) ?? list[0] ?? null;

  async function run(key: string, fn: () => Promise<PregnancyList>) {
    setBusy(key);
    try {
      data.setData(await fn());
      return true;
    } catch (e) {
      Alert.alert(handle(e, "Something went wrong."));
      return false;
    } finally {
      setBusy(null);
    }
  }

  function close(outcome: "born" | "ended") {
    if (!p) return;
    Alert.alert(
      outcome === "born" ? "Mark the baby as born?" : "Close this pregnancy?",
      "This closes the pregnancy.",
      [
        { text: "Not now", style: "cancel" },
        {
          text: outcome === "born" ? "Baby is born" : "Close it",
          onPress: () =>
            void run("end", () => api.updatePregnancy(p.id, { outcome })).then(
              (ok) => ok && setEnded(outcome),
            ),
        },
      ],
    );
  }

  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "Pregnancy", headerTitle: "Pregnancy" }}
      />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {data.data && !p ? (
          <>
            {ended ? (
              <Notice
                tone="mint"
                icon={ended === "born" ? "happy-outline" : "heart-outline"}
              >
                {ended === "born"
                  ? "Congratulations. The profile now says breastfeeding, so prescriptions stay safe for the baby. Add the baby under Family to start vaccines and the growth chart."
                  : "We're sorry. The pregnancy is closed and the profile no longer says pregnant. Your doctor is there if you want to talk."}
              </Notice>
            ) : null}
            {ended === "born" ? (
              <Button
                variant="ghost"
                label="Add the baby under Family"
                onPress={() => router.push("/family")}
              />
            ) : null}
            <StartForm
              people={data.data.people}
              onStarted={(d) => {
                data.setData(d);
                setEnded(null);
                setActiveId(
                  d.pregnancies[d.pregnancies.length - 1]?.id ?? null,
                );
              }}
            />
          </>
        ) : null}
        {p ? (
          <>
            {list.length > 1 ? (
              <ChipRow
                options={list.map((x) => ({
                  value: x.id,
                  label: x.name ?? "Me",
                }))}
                value={p.id}
                onChange={setActiveId}
              />
            ) : null}
            <Panel style={{ gap: 10 }}>
              <View
                style={{ flexDirection: "row", gap: 12, alignItems: "center" }}
              >
                <IconTile icon="heart-outline" hue="rose" size={48} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.muted, fontSize: 13 }}>
                    {p.name ? `${p.name}'s pregnancy` : "Your pregnancy"}
                  </Text>
                  <Text
                    style={{
                      color: colors.ink,
                      fontSize: 24,
                      fontWeight: "700",
                    }}
                  >
                    {`Week ${p.week}`}
                    {p.day ? (
                      <Text
                        style={{
                          fontSize: 15,
                          fontWeight: "400",
                          color: colors.muted,
                        }}
                      >{` + ${p.day} ${p.day === 1 ? "day" : "days"}`}</Text>
                    ) : null}
                  </Text>
                  <Text
                    style={{ color: colors.muted, fontSize: 13 }}
                  >{`${TRIMESTER[p.trimester]}${p.babySize ? ` · baby is ${p.babySize}` : ""}`}</Text>
                </View>
              </View>
              <ProgressBar value={p.progress} />
              <Text style={{ color: colors.ink }}>
                {`Due ${dmy(p.dueDate)} · `}
                <Text style={{ color: colors.muted }}>
                  {p.daysLeft > 0
                    ? `${p.daysLeft} days to go`
                    : p.daysLeft === 0
                      ? "today"
                      : `${-p.daysLeft} days past`}
                </Text>
              </Text>
              <Muted>{`${p.counts.done} of ${p.counts.total} check-ups, scans and tests done`}</Muted>
              {editDue === null ? (
                <LinkButton
                  label="Doctor changed the due date?"
                  onPress={() => setEditDue(p.dueDate)}
                />
              ) : (
                <View style={{ gap: 6 }}>
                  <DateInput value={editDue} onChange={setEditDue} />
                  <ButtonRow>
                    <Button
                      flex
                      compact
                      label="Save"
                      disabled={!editDue}
                      loading={busy === "due"}
                      onPress={() =>
                        void run("due", () =>
                          api.updatePregnancy(p.id, { dueDate: editDue }),
                        ).then((ok) => ok && setEditDue(null))
                      }
                    />
                    <Button
                      flex
                      compact
                      variant="ghost"
                      label="Cancel"
                      onPress={() => setEditDue(null)}
                    />
                  </ButtonRow>
                </View>
              )}
            </Panel>
            <WarningSigns signs={p.warningSigns} />
            <KickCounter p={p} onSaved={(d) => data.setData(d)} />
            <Schedule
              p={p}
              busy={busy}
              onToggle={(i) =>
                void run(i.key, () =>
                  api.setPregnancyItem(p.id, i.key, i.state !== "done"),
                )
              }
            />
            <Muted>
              A guide based on usual practice in India. Your doctor may plan
              things differently, and their advice comes first.
            </Muted>
            <Panel style={{ gap: 8 }}>
              <Muted>When the pregnancy ends, close it here.</Muted>
              <ButtonRow>
                <Button
                  flex
                  compact
                  variant="ghost"
                  label="Baby is born"
                  onPress={() => close("born")}
                />
                <Button
                  flex
                  compact
                  variant="ghost"
                  label="It ended"
                  onPress={() => close("ended")}
                />
              </ButtonRow>
            </Panel>
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
