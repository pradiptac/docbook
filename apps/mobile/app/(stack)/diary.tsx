import { useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { Stack } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { DiaryEntry, DiaryView } from "@docbook/api-client";
import {
  Button,
  ChipRow,
  ErrorText,
  Field,
  Label,
  Muted,
  Notice,
  Panel,
  ScrollScreen,
  SectionTitle,
  StateView,
  ToggleRow,
} from "@/components/ui";
import { TileHeading } from "@/components/visit-extras";
import { api } from "@/lib/api";
import { formatCalendarDate, istIsoDate } from "@/lib/format";
import { OutboxNote, SavedCopyNote } from "@/components/offline";
import { isConnectionError, sendOrQueue } from "@/lib/outbox";
import { colors, hues, type Hue } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const MOODS: Array<{
  value: number;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  hue: Hue;
}> = [
  { value: 1, label: "Very low", icon: "sad-outline", hue: "rose" },
  { value: 2, label: "Low", icon: "sad-outline", hue: "peach" },
  { value: 3, label: "Okay", icon: "remove-circle-outline", hue: "amber" },
  { value: 4, label: "Good", icon: "happy-outline", hue: "mint" },
  { value: 5, label: "Great", icon: "happy-outline", hue: "teal" },
];
const ENERGY = [1, 2, 3, 4, 5].map((n) => ({
  value: n,
  label: ["", "Drained", "Low", "Fine", "Good", "Full"][n]!,
}));
const PAIN = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({
  value: n,
  label: n === 0 ? "None" : String(n),
}));
const SLEEP = [3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({
  value: n,
  label: `${n} h`,
}));

type Draft = {
  mood: number | null;
  energy: number | null;
  pain: number | null;
  sleepHours: number | null;
  symptoms: string[];
  note: string;
};

const fromEntry = (e: DiaryEntry | null): Draft => ({
  mood: e?.mood ?? null,
  energy: e?.energy ?? null,
  pain: e?.pain ?? null,
  sleepHours: e?.sleepHours ?? null,
  symptoms: e?.symptoms ?? [],
  note: e?.note ?? "",
});

/** Patient: a one-minute daily diary (mood, energy, sleep, pain, symptoms). */
export default function DiaryScreen() {
  const handle = useErrorHandler();
  const data = useLoad<DiaryView>(() => api.getDiary(), [], {
    fallback: "Could not load your diary.",
    offlineKey: "diary",
  });
  const [day, setDay] = useState<"today" | "yesterday">("today");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ redFlag: boolean; queued?: boolean } | null>(null);
  const d = data.data;
  const entry = d ? (day === "today" ? d.todayEntry : d.yesterdayEntry) : null;
  const s = draft ?? fromEntry(entry);

  function set<K extends keyof Draft>(k: K, v: Draft[K]) {
    setSaved(null);
    setDraft({ ...s, [k]: v });
  }

  async function save() {
    if (!d || s.mood == null) return;
    setBusy(true);
    setError(null);
    const input = {
      // A saved copy can be from an earlier day: date the entry by today's calendar.
      date: data.savedAt ? istIsoDate(day === "today" ? 0 : -1) : day === "today" ? d.today : d.yesterday,
      mood: s.mood,
      energy: s.energy,
      pain: s.pain,
      sleepHours: s.sleepHours,
      symptoms: s.symptoms,
      note: s.note.trim() || null,
    };
    try {
      if (data.savedAt) {
        // Plan H3: no signal. The entry waits on the phone and sends later.
        await sendOrQueue({ kind: "diary", input }, `Diary for ${formatCalendarDate(input.date)}`);
        setSaved({ redFlag: false, queued: true });
        return;
      }
      try {
        const r = await api.saveDiary(input);
        setSaved({ redFlag: r.redFlag });
        setDraft(null);
        await data.reload();
      } catch (err) {
        if (!isConnectionError(err)) throw err;
        const queued = await sendOrQueue({ kind: "diary", input }, `Diary for ${formatCalendarDate(input.date)}`);
        if (queued === "queued") setSaved({ redFlag: false, queued: true });
        else await data.reload();
      }
    } catch (err) {
      setError(handle(err, "Could not save."));
    } finally {
      setBusy(false);
    }
  }

  async function share(v: boolean) {
    try {
      await api.setDiaryShared(v);
      await data.reload();
    } catch (err) {
      setError(handle(err, "Could not change sharing."));
    }
  }

  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "Health diary", headerTitle: "Health diary" }}
      />
      <SavedCopyNote savedAt={data.savedAt} daily />
      <OutboxNote />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {d ? (
          <>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Stat
                icon="flame-outline"
                hue="peach"
                value={String(d.streak)}
                label={d.streak === 1 ? "day in a row" : "days in a row"}
              />
              <Stat
                icon="calendar-outline"
                hue="sky"
                value={`${d.week.days}/7`}
                label="days this week"
              />
              <Stat
                icon="moon-outline"
                hue="lavender"
                value={d.week.avgSleep == null ? "–" : `${d.week.avgSleep} h`}
                label="sleep, avg"
              />
            </View>

            <Panel style={{ gap: 12 }}>
              <TileHeading
                icon="journal-outline"
                hue="teal"
                title="How was your day?"
                hint="It takes a minute. Your doctor sees a short summary before your visit."
              />
              <ChipRow
                options={[
                  { value: "today", label: `Today${d.todayEntry ? " ✓" : ""}` },
                  {
                    value: "yesterday",
                    label: `Yesterday${d.yesterdayEntry ? " ✓" : ""}`,
                  },
                ]}
                value={day}
                onChange={(v) => {
                  setDay(v);
                  setDraft(null);
                  setSaved(null);
                }}
              />
              <Label>Mood</Label>
              <View style={{ flexDirection: "row", gap: 6 }}>
                {MOODS.map((m) => {
                  const on = s.mood === m.value;
                  return (
                    <Pressable
                      key={m.value}
                      onPress={() => set("mood", m.value)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={m.label}
                      style={{
                        flex: 1,
                        alignItems: "center",
                        gap: 4,
                        paddingVertical: 10,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: on ? hues[m.hue].ink : colors.border,
                        backgroundColor: on ? hues[m.hue].soft : colors.panel,
                      }}
                    >
                      <Ionicons
                        name={m.icon}
                        size={22}
                        color={on ? hues[m.hue].ink : colors.muted}
                      />
                      <Text
                        style={{
                          fontSize: 11,
                          color: on ? hues[m.hue].ink : colors.muted,
                          fontWeight: "600",
                        }}
                      >
                        {m.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Label>Energy</Label>
              <ChipRow
                options={ENERGY}
                value={s.energy}
                onChange={(v) => set("energy", v)}
              />
              <Label>Sleep last night</Label>
              <ChipRow
                options={SLEEP}
                value={s.sleepHours}
                onChange={(v) => set("sleepHours", v)}
              />
              <Label>Pain (0 to 10)</Label>
              <ChipRow
                options={PAIN}
                value={s.pain}
                onChange={(v) => set("pain", v)}
              />
              <Label>Anything else?</Label>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {d.symptoms.map((sym) => {
                  const on = s.symptoms.includes(sym.key);
                  return (
                    <Pressable
                      key={sym.key}
                      onPress={() =>
                        set(
                          "symptoms",
                          on
                            ? s.symptoms.filter((x) => x !== sym.key)
                            : [...s.symptoms, sym.key].slice(0, 8),
                        )
                      }
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        borderRadius: 999,
                        borderWidth: 1,
                        borderColor: on ? hues.sky.ink : colors.border,
                        backgroundColor: on ? hues.sky.soft : colors.panel,
                      }}
                    >
                      <Text
                        style={{
                          color: on ? hues.sky.ink : colors.ink,
                          fontSize: 13,
                        }}
                      >
                        {sym.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Field
                value={s.note}
                onChangeText={(v) => set("note", v.slice(0, 300))}
                placeholder="A note for yourself (optional)"
                multiline
                style={{ minHeight: 56, textAlignVertical: "top" }}
              />
              <ErrorText>{error}</ErrorText>
              {saved ? (
                saved.queued ? (
                  <Notice icon="cloud-offline-outline">
                    Saved on your phone. It sends when you're back online. If you
                    have chest pain, trouble breathing or strong pain, call 112.
                  </Notice>
                ) : saved.redFlag ? (
                  <Notice tone="red" icon="alert-circle-outline">
                    Saved. Chest pain, trouble breathing or strong pain need a
                    doctor soon. In an emergency, call 112.
                  </Notice>
                ) : (
                  <Notice>Saved. Well done for checking in.</Notice>
                )
              ) : null}
              {saved?.redFlag ? (
                <Button
                  variant="danger"
                  label="Call 112"
                  onPress={() => void Linking.openURL("tel:112")}
                />
              ) : null}
              <Button
                label={entry ? "Update" : "Save"}
                onPress={() => void save()}
                loading={busy}
                disabled={s.mood == null || (!draft && Boolean(entry))}
              />
            </Panel>

            {d.week.days > 0 ? (
              <Panel style={{ gap: 8 }}>
                <TileHeading
                  icon="stats-chart-outline"
                  hue="mint"
                  title="Your week"
                />
                <Muted>
                  {[
                    d.week.avgMood != null ? `Mood ${d.week.avgMood}/5` : null,
                    d.week.maxPain != null
                      ? `Pain up to ${d.week.maxPain}/10`
                      : null,
                    d.week.avgSleep != null
                      ? `Sleep ${d.week.avgSleep} h`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </Muted>
                {d.week.topSymptoms.length ? (
                  <Muted>{`Most often: ${d.week.topSymptoms.map((t) => `${t.label} (${t.days})`).join(", ")}`}</Muted>
                ) : null}
              </Panel>
            ) : null}

            {d.entries.length ? (
              <>
                <SectionTitle>Recent days</SectionTitle>
                <Panel style={{ gap: 10 }}>
                  {d.entries.slice(0, 14).map((e) => {
                    const m = MOODS[e.mood - 1]!;
                    return (
                      <View
                        key={e.date}
                        style={{
                          flexDirection: "row",
                          gap: 10,
                          alignItems: "center",
                        }}
                      >
                        <View
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: 8,
                            backgroundColor: hues[m.hue].soft,
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Ionicons
                            name={m.icon}
                            size={16}
                            color={hues[m.hue].ink}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text
                            style={{ color: colors.ink, fontWeight: "600" }}
                          >
                            {formatCalendarDate(e.date)}
                          </Text>
                          <Muted>
                            {[
                              m.label,
                              e.pain != null && e.pain > 0
                                ? `pain ${e.pain}`
                                : null,
                              e.sleepHours != null
                                ? `${e.sleepHours} h sleep`
                                : null,
                              e.symptoms.length
                                ? `${e.symptoms.length} symptom${e.symptoms.length === 1 ? "" : "s"}`
                                : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </Muted>
                        </View>
                      </View>
                    );
                  })}
                </Panel>
              </>
            ) : null}

            <Panel>
              <ToggleRow
                label="Share a summary with my doctors"
                hint="They see the last two weeks before your visit."
                value={d.shared}
                onChange={(v) => void share(v)}
              />
            </Panel>
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}

function Stat({
  icon,
  hue,
  value,
  label,
}: {
  icon: React.ComponentProps<typeof Ionicons>["name"];
  hue: Hue;
  value: string;
  label: string;
}) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.panel,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: colors.border,
        padding: 10,
        gap: 6,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <View
          style={{
            width: 26,
            height: 26,
            borderRadius: 8,
            backgroundColor: hues[hue].soft,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name={icon} size={14} color={hues[hue].ink} />
        </View>
        <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 17 }}>
          {value}
        </Text>
      </View>
      <Text style={{ color: colors.muted, fontSize: 11 }}>{label}</Text>
    </View>
  );
}
