import { useEffect, useRef, useState } from "react";
import { Animated, Linking, Pressable, Text, View } from "react-native";
import { router, Stack } from "expo-router";
import type {
  MindAction,
  MindCheckQ,
  MindMood,
  MindRested,
  MindTag,
  MindView,
} from "@docbook/api-client";
import type { MessageKey } from "@docbook/i18n";
import { IconTile } from "@/components/habits";
import { Tag, TagRow } from "@/components/home-plans";
import {
  hoursLabel,
  MIND_LEVEL_HUE,
  MIND_TAG_STYLE,
  MOOD_STYLE,
  MoodFaces,
  moodInk,
} from "@/components/mind";
import { Stat, StatGrid } from "@/components/older-care";
import {
  Button,
  ButtonRow,
  Chip,
  ChipRow,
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
  type IconName,
} from "@/components/ui";
import { api } from "@/lib/api";
import { useLocale } from "@/lib/i18n/locale";
import { openWebPage } from "@/lib/routes";
import { colors, hues, radius, spacing, type, type Hue } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const k = (s: string) => s as MessageKey;
type T = ReturnType<typeof useLocale>["t"];

/** Half-hour times from `from` for `count` steps, wrapping past midnight. */
function times(from: number, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const m = (from + i * 30) % 1440;
    return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  });
}
const BED_TIMES = times(20 * 60, 13); // 20:00 to 02:00
const WAKE_TIMES = times(4 * 60, 15); // 04:00 to 11:00
const REMINDER_TIMES = times(6 * 60, 35); // 06:00 to 23:00
const withValue = (list: string[], v: string) =>
  v && !list.includes(v) ? [v, ...list] : list;

const hours = (t: T, mins: number) =>
  t("engage.mindHours", { h: Math.floor(mins / 60), m: mins % 60 });

const toggle = <X,>(list: X[], x: X) =>
  list.includes(x) ? list.filter((y) => y !== x) : [...list, x];

function Row({ children }: { children: React.ReactNode }) {
  return (
    <View
      style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}
    >
      {children}
    </View>
  );
}

function Wrap({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {children}
    </View>
  );
}

function Head({
  icon,
  hue,
  title,
  hint,
}: {
  icon: IconName;
  hue: Hue;
  title: string;
  hint?: string | null;
}) {
  return (
    <Row>
      <IconTile icon={icon} hue={hue} />
      <View style={{ flex: 1, gap: 2 }}>
        <SectionTitle>{title}</SectionTitle>
        {hint ? <Muted>{hint}</Muted> : null}
      </View>
    </Row>
  );
}

/** Plan P: Calm mind, a mood and sleep companion: daily mood, sleep, the two-week check and calm tools. */
export default function MindScreen() {
  const { t } = useLocale();
  const handle = useErrorHandler();
  const data = useLoad<MindView>(() => api.getMyMind(), [], {
    fallback: "Could not load Calm mind.",
  });
  const v = data.data;
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send(key: string, body: MindAction) {
    setBusy(key);
    setError(null);
    try {
      data.setData(await api.updateMyMind(body));
      return true;
    } catch (e) {
      setError(handle(e, "Could not save. Please try again."));
      return false;
    } finally {
      setBusy(null);
    }
  }

  return (
    <ScrollScreen>
      <Stack.Screen
        options={{
          title: t("engage.mindTitle"),
          headerTitle: t("engage.mindTitle"),
        }}
      />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {v ? (
          <>
            <Muted>{t("engage.mindIntro")}</Muted>
            <ErrorText>{error}</ErrorText>
            {v.help ? <HelpCard v={v} /> : null}
            <TodayCard
              key={`${v.today}:${v.todayDay?.mood ?? ""}`}
              v={v}
              busy={busy === "day"}
              onSave={(body) => send("day", { action: "day", ...body })}
            />
            <WeekCard v={v} />
            <Last30 v={v} />
            <CheckCard
              key={v.lastCheck?.day ?? "none"}
              v={v}
              busy={busy === "check"}
              onSave={(answers) => send("check", { action: "check", answers })}
            />
            <ToolsCard v={v} />
            <SettingsCard
              v={v}
              busy={busy === "settings"}
              onSave={(body) =>
                void send("settings", { action: "settings", ...body })
              }
            />
            <Notice tone="peach" icon="gift-outline">
              {t("engage.mindPointsHint")}
            </Notice>
            <LinkButton
              label={t("engage.mindPrintDiary")}
              onPress={() =>
                openWebPage("/patient/mind/diary", t("engage.mindDiaryTitle"))
              }
            />
            <Pressable
              onPress={() => void Linking.openURL(`tel:${v.helpline.tel}`)}
              accessibilityRole="button"
              style={{
                flexDirection: "row",
                gap: spacing.sm,
                alignItems: "center",
              }}
            >
              <IconTile icon="call-outline" hue="lavender" size={32} />
              <Text style={[type.footnote, { color: colors.ink, flex: 1 }]}>
                {t("engage.mindHelpAlways", { number: v.helpline.number })}
              </Text>
            </Pressable>
            <Row>
              <IconTile icon="lock-closed-outline" hue="teal" size={32} />
              <Muted>{t("engage.mindPrivate")}</Muted>
            </Row>
            <Muted>{t("engage.mindNotAdvice")}</Muted>
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}

function HelpCard({ v }: { v: MindView }) {
  const { t } = useLocale();
  return (
    <Panel
      style={{
        gap: spacing.sm,
        borderColor: hues.lavender.ink,
        borderWidth: 1,
        backgroundColor: hues.lavender.soft,
      }}
    >
      <Head
        icon="heart-circle-outline"
        hue="lavender"
        title={t("engage.mindHelpTitle")}
        hint={t(k(`engage.mindHelp${v.help}`))}
      />
      <Text style={[type.subhead, { color: colors.ink }]}>
        {t("engage.mindHelpLine")}
      </Text>
      <ButtonRow>
        <Button
          flex
          compact
          label={t("engage.mindCallLine", { number: v.helpline.number })}
          onPress={() => void Linking.openURL(`tel:${v.helpline.tel}`)}
        />
        <Button
          flex
          compact
          variant="ghost"
          label={t("engage.mindBook")}
          onPress={() => router.push("/search")}
        />
      </ButtonRow>
    </Panel>
  );
}

type DayBody = {
  day: string;
  mood: MindMood;
  tags: MindTag[];
  note: string;
  bedtime: string | null;
  wakeTime: string | null;
  rested: MindRested | null;
};

function TodayCard({
  v,
  busy,
  onSave,
}: {
  v: MindView;
  busy: boolean;
  onSave: (b: DayBody) => Promise<boolean>;
}) {
  const { t } = useLocale();
  const d = v.todayDay;
  const [open, setOpen] = useState(!d);
  const [forDay, setForDay] = useState(v.today);
  const [mood, setMood] = useState<MindMood | null>(d?.mood ?? null);
  const [tags, setTags] = useState<MindTag[]>(d?.tags ?? []);
  const [note, setNote] = useState(d?.note ?? "");
  const [bed, setBed] = useState(d?.bedtime ?? "");
  const [wake, setWake] = useState(d?.wakeTime ?? "");
  const [rested, setRested] = useState<MindRested | null>(d?.rested ?? null);
  const yesterday = forDay !== v.today;

  function startFor(day: string) {
    const src = day === v.today ? v.todayDay : null;
    setForDay(day);
    setMood(src?.mood ?? null);
    setTags(src?.tags ?? []);
    setNote(src?.note ?? "");
    setBed(src?.bedtime ?? "");
    setWake(src?.wakeTime ?? "");
    setRested(src?.rested ?? null);
    setOpen(true);
  }

  if (!open && d) {
    const m = MOOD_STYLE[d.mood];
    return (
      <Panel
        style={{
          gap: spacing.sm,
          borderColor: hues[m.hue].ink,
          borderWidth: 1,
        }}
      >
        <Row>
          <IconTile icon={m.icon} hue={m.hue} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[type.headline, { color: hues[m.hue].ink }]}>
              {t(k(`engage.mindM${d.mood}`))}
            </Text>
            <Muted>{`${v.todayLabel} · ${t("engage.mindSaved")}`}</Muted>
          </View>
        </Row>
        {d.tags.length || d.sleepMinutes != null ? (
          <TagRow>
            {d.tags.map((tag) => (
              <Tag
                key={tag}
                label={t(k(`engage.mindT${tag}`))}
                hue={MIND_TAG_STYLE[tag].hue}
                icon={MIND_TAG_STYLE[tag].icon}
              />
            ))}
            {d.sleepMinutes != null ? (
              <Tag
                label={`${t("engage.mindSlept", { time: hours(t, d.sleepMinutes) })}${
                  d.rested ? ` · ${t(k(`engage.mindR${d.rested}`))}` : ""
                }`}
                hue="lavender"
                icon="bed-outline"
              />
            ) : null}
          </TagRow>
        ) : null}
        {d.note ? <Muted>{d.note}</Muted> : null}
        <LinkButton
          label={t("engage.mindChange")}
          onPress={() => startFor(v.today)}
        />
        {v.yesterdayOpen ? (
          <Notice tone="sky" icon="calendar-outline">
            {t("engage.mindYesterday")}
          </Notice>
        ) : null}
        {v.yesterdayOpen ? (
          <LinkButton
            label={t("engage.mindYesterdayAdd")}
            onPress={() => startFor(v.yesterday)}
          />
        ) : null}
      </Panel>
    );
  }

  return (
    <Panel style={{ gap: spacing.sm }}>
      <Head
        icon="sunny-outline"
        hue="amber"
        title={yesterday ? t("engage.mindForYesterday") : t("engage.mindToday")}
        hint={yesterday ? v.yesterdayLabel : v.todayLabel}
      />
      {!yesterday && !d && v.yesterdayOpen ? (
        <Notice tone="sky" icon="calendar-outline">
          {t("engage.mindYesterday")}
        </Notice>
      ) : null}
      <MoodFaces moods={v.moods} value={mood} onPick={setMood} />
      <Label>{t("engage.mindTagsLabel")}</Label>
      <Wrap>
        {v.tags.map((tag) => (
          <Chip
            key={tag}
            label={t(k(`engage.mindT${tag}`))}
            selected={tags.includes(tag)}
            onPress={() => setTags((l) => toggle(l, tag))}
          />
        ))}
      </Wrap>
      <Label>{t("engage.mindNote")}</Label>
      <Field
        value={note}
        onChangeText={setNote}
        maxLength={300}
        accessibilityLabel={t("engage.mindNote")}
      />
      <View
        style={{
          gap: spacing.sm,
          padding: spacing.md,
          borderRadius: radius.md,
          backgroundColor: hues.lavender.soft,
        }}
      >
        <Row>
          <IconTile icon="moon-outline" hue="lavender" size={32} />
          <Text style={[type.subhead, { color: colors.ink, flex: 1 }]}>
            {t("engage.mindSleep")}
          </Text>
        </Row>
        <Label>{t("engage.mindBed")}</Label>
        <ChipRow
          options={withValue(BED_TIMES, bed).map((x) => ({
            value: x,
            label: x,
          }))}
          value={bed}
          onChange={(x) => setBed(bed === x ? "" : x)}
        />
        <Label>{t("engage.mindWake")}</Label>
        <ChipRow
          options={withValue(WAKE_TIMES, wake).map((x) => ({
            value: x,
            label: x,
          }))}
          value={wake}
          onChange={(x) => setWake(wake === x ? "" : x)}
        />
        <Label>{t("engage.mindRestedLabel")}</Label>
        <Wrap>
          {v.rested.map((r) => (
            <Chip
              key={r}
              label={t(k(`engage.mindR${r}`))}
              selected={rested === r}
              onPress={() => setRested(rested === r ? null : r)}
            />
          ))}
        </Wrap>
      </View>
      <Button
        label={t("engage.mindSave")}
        disabled={!mood}
        loading={busy}
        onPress={async () => {
          if (!mood) return;
          const ok = await onSave({
            day: forDay,
            mood,
            tags,
            note: note.trim(),
            bedtime: bed || null,
            wakeTime: wake || null,
            rested,
          });
          if (ok) {
            setOpen(false);
            setForDay(v.today);
          }
        }}
      />
      {d || yesterday ? (
        <LinkButton
          tone="muted"
          label={t("engage.mindCancel")}
          onPress={() => {
            if (d) {
              setForDay(v.today);
              setOpen(false);
            } else startFor(v.today);
          }}
        />
      ) : null}
      {!d && !yesterday && v.yesterdayOpen ? (
        <LinkButton
          label={t("engage.mindYesterdayAdd")}
          onPress={() => startFor(v.yesterday)}
        />
      ) : null}
    </Panel>
  );
}

function WeekCard({ v }: { v: MindView }) {
  const { t } = useLocale();
  const w = v.week;
  const avg =
    w.avgMood == null
      ? null
      : (Math.min(5, Math.max(1, Math.round(w.avgMood))) as MindMood);
  return (
    <>
      <SectionTitle>{t("engage.mindWeek")}</SectionTitle>
      <StatGrid>
        <Stat
          icon={avg ? MOOD_STYLE[avg].icon : "remove-outline"}
          hue={avg ? MOOD_STYLE[avg].hue : "teal"}
          value={avg ? `${t(k(`engage.mindM${avg}`))} · ${w.avgMood}` : "–"}
          label={t("engage.mindWeekMood")}
        />
        <Stat
          icon="rainy-outline"
          hue="lavender"
          value={`${w.lowDays}/${w.logged}`}
          label={t("engage.mindWeekLow")}
        />
        <Stat
          icon="bed-outline"
          hue="teal"
          value={w.sleepAvg != null ? hours(t, w.sleepAvg) : "–"}
          label={t("engage.mindWeekSleep")}
        />
        <Stat
          icon="moon-outline"
          hue={w.regular === false ? "amber" : "mint"}
          value={
            w.regular == null
              ? "–"
              : w.regular
                ? t("engage.mindRegularYes")
                : t("engage.mindRegularNo")
          }
          label={t("engage.mindWeekBed")}
        />
      </StatGrid>
      {v.topTags.length ? (
        <View style={{ gap: 6 }}>
          <Muted>{t("engage.mindTopTags")}</Muted>
          <TagRow>
            {v.topTags.map((x) => (
              <Tag
                key={x.key}
                label={`${t(k(`engage.mindT${x.key}`))} · ${x.count}`}
                hue={MIND_TAG_STYLE[x.key].hue}
                icon={MIND_TAG_STYLE[x.key].icon}
              />
            ))}
          </TagRow>
        </View>
      ) : null}
    </>
  );
}

function Last30({ v }: { v: MindView }) {
  const { t } = useLocale();
  return (
    <Panel style={{ gap: spacing.sm }}>
      <Head icon="sparkles-outline" hue="mint" title={t("engage.mindLast30")} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {v.last30.map((d) => (
          <View
            key={d.day}
            accessibilityLabel={`${d.label}: ${
              d.mood ? t(k(`engage.mindM${d.mood}`)) : t("engage.mindNotNoted")
            }`}
            style={{
              width: 24,
              height: 24,
              borderRadius: 6,
              backgroundColor: d.mood
                ? moodInk(d.mood)
                : d.state === "blank"
                  ? colors.greySoft
                  : "transparent",
              borderWidth: d.mood || d.state === "blank" ? 0 : 2,
              borderStyle: d.state === "open" ? "dashed" : "solid",
              borderColor: d.state === "open" ? colors.border : colors.greySoft,
            }}
          />
        ))}
      </View>
      <TagRow>
        {v.moods.map((m) => (
          <Tag
            key={m}
            label={t(k(`engage.mindM${m}`))}
            hue={MOOD_STYLE[m].hue}
            icon={MOOD_STYLE[m].icon}
          />
        ))}
      </TagRow>
    </Panel>
  );
}

function CheckCard({
  v,
  busy,
  onSave,
}: {
  v: MindView;
  busy: boolean;
  onSave: (a: Record<MindCheckQ, number>) => Promise<boolean>;
}) {
  const { t } = useLocale();
  const last = v.lastCheck;
  const [open, setOpen] = useState(!last && v.checkDue);
  const [answers, setAnswers] = useState<Partial<Record<MindCheckQ, number>>>(
    {},
  );
  const ready = v.checkQs.every((q) => answers[q] != null);
  return (
    <Panel style={{ gap: spacing.sm }}>
      <Head
        icon="clipboard-outline"
        hue="teal"
        title={t("engage.mindCheck")}
        hint={
          last
            ? t("engage.mindCheckLast", { date: last.dayLabel })
            : v.checkDue
              ? t("engage.mindCheckDue")
              : null
        }
      />
      {last && !open ? (
        <>
          <View
            style={{
              flexDirection: "row",
              gap: spacing.md,
              alignItems: "center",
              padding: spacing.md,
              borderRadius: radius.md,
              backgroundColor: hues[MIND_LEVEL_HUE[last.level]].soft,
            }}
          >
            <IconTile
              icon="leaf-outline"
              hue={MIND_LEVEL_HUE[last.level]}
              size={36}
            />
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                style={[
                  type.headline,
                  { color: hues[MIND_LEVEL_HUE[last.level]].ink },
                ]}
              >
                {t(k(`engage.mindL${last.level}`))}
              </Text>
              <Text style={[type.footnote, { color: colors.ink }]}>
                {last.level === "fine"
                  ? t("engage.mindLfineHint")
                  : t("engage.mindLvisitHint")}
              </Text>
            </View>
          </View>
          <ButtonRow>
            {last.level !== "fine" ? (
              <Button
                flex
                compact
                label={t("engage.mindBook")}
                onPress={() => router.push("/search")}
              />
            ) : null}
            <Button
              flex
              compact
              variant="ghost"
              label={
                v.checkDue
                  ? t("engage.mindCheckDue")
                  : t("engage.mindCheckAgain")
              }
              onPress={() => {
                setAnswers({});
                setOpen(true);
              }}
            />
          </ButtonRow>
        </>
      ) : null}
      {open ? (
        <>
          <Muted>{t("engage.mindCheckHint")}</Muted>
          {v.checkQs.map((q, i) => (
            <View key={q} style={{ gap: 6 }}>
              <Label>{`${i + 1}. ${t(k(`engage.mindQ${q}`))}`}</Label>
              <Wrap>
                {[0, 1, 2, 3].map((a) => (
                  <Chip
                    key={a}
                    label={t(k(`engage.mindA${a}`))}
                    selected={answers[q] === a}
                    onPress={() => setAnswers((x) => ({ ...x, [q]: a }))}
                  />
                ))}
              </Wrap>
            </View>
          ))}
          <Button
            label={t("engage.mindCheckSave")}
            disabled={!ready}
            loading={busy}
            onPress={async () => {
              if (await onSave(answers as Record<MindCheckQ, number>))
                setOpen(false);
            }}
          />
          {last ? (
            <LinkButton
              tone="muted"
              label={t("engage.mindCancel")}
              onPress={() => setOpen(false)}
            />
          ) : null}
        </>
      ) : null}
      {!last && !open ? (
        <Button
          variant="ghost"
          compact
          label={t("engage.mindCheckSave")}
          onPress={() => setOpen(true)}
        />
      ) : null}
    </Panel>
  );
}

type Tool = "breath" | "ground" | "tips";
const TOOLS: { key: Tool; icon: IconName; hue: Hue; label: MessageKey }[] = [
  {
    key: "breath",
    icon: "cloud-outline",
    hue: "sky",
    label: k("engage.mindBreath"),
  },
  {
    key: "ground",
    icon: "leaf-outline",
    hue: "mint",
    label: k("engage.mindGround"),
  },
  {
    key: "tips",
    icon: "bulb-outline",
    hue: "amber",
    label: k("engage.mindTips"),
  },
];

function ToolsCard({ v }: { v: MindView }) {
  const { t } = useLocale();
  const [tool, setTool] = useState<Tool>("breath");
  return (
    <Panel style={{ gap: spacing.md }}>
      <Head icon="sparkles-outline" hue="peach" title={t("engage.mindTools")} />
      <View
        style={{ flexDirection: "row", gap: 6 }}
        accessibilityRole="tablist"
      >
        {TOOLS.map((x) => {
          const on = tool === x.key;
          return (
            <Pressable
              key={x.key}
              onPress={() => setTool(x.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                padding: 6,
                borderRadius: radius.md,
                borderWidth: on ? 2 : 1,
                borderColor: on ? hues[x.hue].ink : colors.border,
                backgroundColor: on ? hues[x.hue].soft : colors.panel,
              }}
            >
              <IconTile icon={x.icon} hue={x.hue} size={28} />
              <Text
                numberOfLines={2}
                style={{
                  flex: 1,
                  fontSize: 12,
                  color: on ? hues[x.hue].ink : colors.ink,
                  fontWeight: on ? "600" : "400",
                }}
              >
                {t(x.label)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {tool === "breath" ? <BreathTimer v={v} /> : null}
      {tool === "ground" ? <Grounding v={v} /> : null}
      {tool === "tips" ? <SleepTips v={v} /> : null}
    </Panel>
  );
}

function BreathTimer({ v }: { v: MindView }) {
  const { t } = useLocale();
  const [pattern, setPattern] = useState(v.breathing[0]?.key ?? "box");
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState(0);
  const [left, setLeft] = useState(0);
  const [rounds, setRounds] = useState(0);
  const p = v.breathing.find((b) => b.key === pattern) ?? v.breathing[0];
  const ref = useRef({ step: 0, left: 0 });
  const scale = useRef(new Animated.Value(0.7)).current;
  const phases = p?.phases ?? [];
  const phase = phases[step];

  useEffect(() => {
    if (!running || !phases.length) return;
    const id = setInterval(() => {
      const c = ref.current;
      if (c.left > 1) c.left -= 1;
      else {
        const next = (c.step + 1) % phases.length;
        if (next === 0) setRounds((r) => r + 1);
        c.step = next;
        c.left = phases[next]!.secs;
        setStep(next);
      }
      setLeft(c.left);
    }, 1000);
    return () => clearInterval(id);
  }, [running, phases]);

  // The circle grows while breathing in, stays while holding and shrinks while breathing out.
  useEffect(() => {
    if (!running || !phase) {
      Animated.timing(scale, {
        toValue: 0.7,
        duration: 300,
        useNativeDriver: true,
      }).start();
      return;
    }
    if (phase.phase === "hold") return;
    Animated.timing(scale, {
      toValue: phase.phase === "in" ? 1 : 0.7,
      duration: phase.secs * 1000,
      useNativeDriver: true,
    }).start();
  }, [running, step, phase, scale]);

  if (!p || !phase) return null;
  const label =
    phase.phase === "in"
      ? t("engage.mindIn")
      : phase.phase === "out"
        ? t("engage.mindOut")
        : t("engage.mindHold");

  return (
    <View style={{ gap: spacing.md, alignItems: "center" }}>
      <Wrap>
        {v.breathing.map((b) => (
          <Chip
            key={b.key}
            label={t(k(`engage.mindB${b.key}`))}
            selected={pattern === b.key}
            onPress={() => {
              setRunning(false);
              setRounds(0);
              setStep(0);
              setPattern(b.key);
            }}
          />
        ))}
      </Wrap>
      <View
        style={{
          width: 180,
          height: 180,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Animated.View
          style={{
            position: "absolute",
            width: 180,
            height: 180,
            borderRadius: 90,
            backgroundColor: hues.sky.soft,
            borderWidth: 6,
            borderColor: hues.sky.ink + "22",
            transform: [{ scale }],
          }}
        />
        <Text
          style={[type.headline, { color: hues.sky.ink }]}
          accessibilityLiveRegion="polite"
        >
          {running ? label : p.phases.map((x) => x.secs).join("-")}
        </Text>
        {running ? (
          <Text style={[type.largeTitle, { color: hues.sky.ink }]}>{left}</Text>
        ) : null}
      </View>
      <Row>
        <Button
          compact
          label={running ? t("engage.mindStop") : t("engage.mindStart")}
          onPress={() => {
            if (!running) {
              ref.current = { step: 0, left: p.phases[0]!.secs };
              setStep(0);
              setLeft(p.phases[0]!.secs);
              setRounds(0);
            }
            setRunning(!running);
          }}
        />
        {rounds ? (
          <Muted>{t("engage.mindRounds", { count: rounds })}</Muted>
        ) : null}
      </Row>
    </View>
  );
}

const GROUND_HUES: Hue[] = ["sky", "mint", "lavender", "peach", "amber"];

function Grounding({ v }: { v: MindView }) {
  const { t, locale } = useLocale();
  const hi = locale === "hi";
  const [i, setI] = useState(0);
  const done = i >= v.grounding.length;
  return (
    <View style={{ gap: spacing.sm }}>
      <Muted>{t("engage.mindGroundHint")}</Muted>
      {v.grounding.map((g, n) => {
        const hue = GROUND_HUES[n % GROUND_HUES.length]!;
        return (
          <View
            key={g.count}
            style={{
              flexDirection: "row",
              gap: spacing.md,
              alignItems: "center",
              padding: spacing.sm,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: n === i ? hues[hue].ink : "transparent",
              opacity: n > i ? 0.5 : 1,
            }}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: radius.md,
                backgroundColor: hues[hue].soft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={[type.headline, { color: hues[hue].ink }]}>
                {g.count}
              </Text>
            </View>
            <Text style={[type.subhead, { color: colors.ink, flex: 1 }]}>
              {hi ? g.textHi : g.text}
            </Text>
          </View>
        );
      })}
      {done ? (
        <Row>
          <Text style={[type.headline, { color: hues.mint.ink, flex: 1 }]}>
            {t("engage.mindDone")}
          </Text>
          <LinkButton label={t("engage.mindAgain")} onPress={() => setI(0)} />
        </Row>
      ) : (
        <Button
          compact
          label={t("engage.mindNext")}
          onPress={() => setI(i + 1)}
        />
      )}
    </View>
  );
}

const TIP_HUES: Hue[] = ["lavender", "sky", "amber", "teal", "peach", "mint"];

function SleepTips({ v }: { v: MindView }) {
  const { locale } = useLocale();
  const hi = locale === "hi";
  return (
    <View style={{ gap: spacing.sm }}>
      {v.sleepTips.map((tip, i) => (
        <Row key={tip.text}>
          <IconTile
            icon="moon-outline"
            hue={TIP_HUES[i % TIP_HUES.length]!}
            size={32}
          />
          <Text style={[type.subhead, { color: colors.ink, flex: 1 }]}>
            {hi ? tip.textHi : tip.text}
          </Text>
        </Row>
      ))}
    </View>
  );
}

function SettingRow({
  icon,
  hue,
  children,
}: {
  icon: IconName;
  hue: Hue;
  children: React.ReactNode;
}) {
  return (
    <Row>
      <IconTile icon={icon} hue={hue} size={36} />
      <View style={{ flex: 1 }}>{children}</View>
    </Row>
  );
}

function SettingsCard({
  v,
  busy,
  onSave,
}: {
  v: MindView;
  busy: boolean;
  onSave: (b: {
    reminderTime?: string | null;
    familyAlerts?: boolean;
    shareDoctors?: boolean;
    shareFamily?: boolean;
  }) => void;
}) {
  const { t } = useLocale();
  const s = v.settings;
  const OFF = "off";
  return (
    <Panel style={{ gap: spacing.md }}>
      <SettingRow icon="notifications-outline" hue="amber">
        <Text style={[type.headline, { color: colors.ink }]}>
          {t("engage.mindReminder")}
        </Text>
        <Muted>{t("engage.mindReminderHint")}</Muted>
      </SettingRow>
      <ChipRow
        options={[
          { value: OFF, label: t("engage.mindReminderOff"), disabled: busy },
          ...withValue(REMINDER_TIMES, s.reminderTime ?? "").map((x) => ({
            value: x,
            label: x,
            disabled: busy,
          })),
        ]}
        value={s.reminderTime ?? OFF}
        onChange={(x) => onSave({ reminderTime: x === OFF ? null : x })}
      />
      <SettingRow icon="medkit-outline" hue="sky">
        <ToggleRow
          label={t("engage.mindShare")}
          hint={t("engage.mindShareHint")}
          value={s.shareDoctors}
          disabled={busy}
          onChange={(shareDoctors) => onSave({ shareDoctors })}
        />
      </SettingRow>
      <SettingRow icon="people-outline" hue="peach">
        <ToggleRow
          label={t("engage.mindFamily")}
          hint={`${t("engage.mindFamilyHint")}${
            v.helpers.length
              ? ` · ${v.helpers.map((h) => h.name).join(", ")}`
              : ""
          }`}
          value={s.familyAlerts}
          disabled={busy}
          onChange={(familyAlerts) => onSave({ familyAlerts })}
        />
      </SettingRow>
      <SettingRow icon="heart-outline" hue="rose">
        <ToggleRow
          label={t("engage.mindShareFamily")}
          hint={t("engage.mindShareFamilyHint")}
          value={s.shareFamily}
          disabled={busy}
          onChange={(shareFamily) => onSave({ shareFamily })}
        />
      </SettingRow>
    </Panel>
  );
}
