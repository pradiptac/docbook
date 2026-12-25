import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type {
  DailyTipView,
  MomentView,
  MyWeekView,
  TipTopicKey,
  WeekNoteView,
} from "@docbook/api-client";
import { ReadAloud } from "@/components/read-aloud";
import {
  Button,
  ButtonRow,
  LinkButton,
  Muted,
  Panel,
  type IconName,
} from "@/components/ui";
import { api } from "@/lib/api";
import { formatCalendarDate } from "@/lib/format";
import { useLocale } from "@/lib/i18n/locale";
import { openDocbookHref } from "@/lib/routes";
import { colors, hues, radius, spacing, type, type Hue } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

/** Plan I: one icon and colour per health topic, the same idea as the web. */
export const TOPIC: Record<
  TipTopicKey | "birthday" | "anniversary",
  { icon: IconName; hue: Hue }
> = {
  heart: { icon: "heart-outline", hue: "rose" },
  sugar: { icon: "water-outline", hue: "sky" },
  food: { icon: "nutrition-outline", hue: "mint" },
  water: { icon: "water-outline", hue: "sky" },
  move: { icon: "walk-outline", hue: "amber" },
  sleep: { icon: "moon-outline", hue: "lavender" },
  mind: { icon: "leaf-outline", hue: "teal" },
  child: { icon: "happy-outline", hue: "peach" },
  pregnancy: { icon: "heart-circle-outline", hue: "rose" },
  elder: { icon: "accessibility-outline", hue: "lavender" },
  season: { icon: "partly-sunny-outline", hue: "amber" },
  medicine: { icon: "medkit-outline", hue: "teal" },
  hygiene: { icon: "hand-left-outline", hue: "mint" },
  general: { icon: "bulb-outline", hue: "sky" },
  birthday: { icon: "gift-outline", hue: "peach" },
  anniversary: { icon: "ribbon-outline", hue: "lavender" },
};

/** Language the server should write tips, challenges and check-ups in. */
export function useContentLang() {
  const { locale } = useLocale();
  return locale === "hi" ? "hi" : "en";
}

/** "21/12/2026 – 27/12/2026" */
export function weekRange(
  w: Pick<MyWeekView, "start" | "end" | "through" | "current">,
) {
  const f = (d: string) => formatCalendarDate(d, { weekday: false });
  return `${f(w.start)} – ${f(w.current ? w.through : w.end)}`;
}

export function IconTile({
  icon,
  hue,
  size = 40,
}: {
  icon: IconName;
  hue: Hue;
  size?: number;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 3.5,
        backgroundColor: hues[hue].soft,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons
        name={icon}
        size={Math.round(size * 0.48)}
        color={hues[hue].ink}
      />
    </View>
  );
}

function CloseButton({
  onPress,
  label,
}: {
  onPress: () => void;
  label: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => ({
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: pressed ? colors.greySoft : "transparent",
      })}
    >
      <Ionicons name="close" size={18} color={colors.muted} />
    </Pressable>
  );
}

/** Home: today's tip (helpful? listen) and this week's true-or-false quiz. */
export function DailyTipCard() {
  const lang = useContentLang();
  const data = useLoad<DailyTipView>(() => api.getDailyTip(lang), [lang]);
  const [helpful, setHelpful] = useState<boolean | null | undefined>(undefined);
  const [answer, setAnswer] = useState<{
    choice: boolean;
    correct: boolean;
    explanation: string;
    points: number;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const d = data.data;
  if (!d || (!d.tip && !d.quiz)) return null;
  const tip = d.tip;
  const quiz = d.quiz;
  const mark = helpful === undefined ? (tip?.helpful ?? null) : helpful;
  const answered =
    answer ?? (quiz?.answered ? { ...quiz.answered, points: 0 } : null);

  async function rate(v: boolean) {
    if (!tip) return;
    const next = mark === v ? null : v;
    setHelpful(next);
    await api.markTipHelpful(tip.id, next).catch(() => setHelpful(mark));
  }
  async function reply(choice: boolean) {
    if (!quiz) return;
    setBusy(true);
    try {
      const r = await api.answerQuiz(quiz.id, choice, lang);
      setAnswer({
        choice,
        correct: r.correct,
        explanation: r.explanation,
        points: r.points,
      });
    } catch {
      // Leave the buttons so the person can try again.
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ gap: spacing.md }}>
      {tip ? (
        <Panel style={{ gap: spacing.sm }}>
          <View
            style={{
              flexDirection: "row",
              gap: spacing.md,
              alignItems: "flex-start",
            }}
          >
            <IconTile {...TOPIC[tip.topic]} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[type.caption, { color: colors.muted }]}>
                {tip.from
                  ? `Tip of the day · from ${tip.from}`
                  : "Tip of the day"}
              </Text>
              <Text style={[type.headline, { color: colors.ink }]}>
                {tip.title}
              </Text>
              <Text style={[type.subhead, { color: colors.ink }]}>
                {tip.body}
              </Text>
            </View>
          </View>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing.sm,
              flexWrap: "wrap",
            }}
          >
            <ThumbChip
              label="Helpful"
              icon="thumbs-up-outline"
              on={mark === true}
              onPress={() => void rate(true)}
            />
            <ThumbChip
              label="Not for me"
              icon="thumbs-down-outline"
              on={mark === false}
              onPress={() => void rate(false)}
            />
            <View style={{ flex: 1 }} />
            <ReadAloud text={[tip.title, tip.body]} lang={tip.lang} />
          </View>
          <LinkButton
            label="Try a 7-day challenge"
            onPress={() => router.push("/challenges")}
          />
        </Panel>
      ) : null}
      {quiz ? (
        <Panel style={{ gap: spacing.sm }}>
          <View
            style={{
              flexDirection: "row",
              gap: spacing.md,
              alignItems: "flex-start",
            }}
          >
            <IconTile icon="help-circle-outline" hue="lavender" />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[type.caption, { color: colors.muted }]}>
                {quiz.points
                  ? `Weekly quiz · ${quiz.points} care points`
                  : "Weekly quiz"}
              </Text>
              <Text style={[type.headline, { color: colors.ink }]}>
                {quiz.statement}
              </Text>
            </View>
          </View>
          {answered ? (
            <View
              style={{
                flexDirection: "row",
                gap: spacing.sm,
                padding: spacing.md,
                borderRadius: radius.md,
                backgroundColor: answered.correct
                  ? hues.mint.soft
                  : hues.amber.soft,
              }}
            >
              <Ionicons
                name={
                  answered.correct
                    ? "checkmark-circle-outline"
                    : "information-circle-outline"
                }
                size={18}
                color={answered.correct ? hues.mint.ink : hues.amber.ink}
              />
              <Text style={[type.subhead, { flex: 1, color: colors.ink }]}>
                {`${answered.correct ? "Right." : "Not quite."} ${answered.explanation}${answered.points ? ` You earned ${answered.points} care points.` : ""}`}
              </Text>
            </View>
          ) : (
            <ButtonRow>
              <Button
                label="True"
                variant="ghost"
                flex
                loading={busy}
                onPress={() => void reply(true)}
              />
              <Button
                label="False"
                variant="ghost"
                flex
                loading={busy}
                onPress={() => void reply(false)}
              />
            </ButtonRow>
          )}
        </Panel>
      ) : null}
    </View>
  );
}

function ThumbChip({
  label,
  icon,
  on,
  onPress,
}: {
  label: string;
  icon: IconName;
  on: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        minHeight: 36,
        paddingHorizontal: 12,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: on ? "transparent" : colors.border,
        backgroundColor: on
          ? hues.teal.soft
          : pressed
            ? colors.greySoft
            : colors.panel,
      })}
    >
      <Ionicons
        name={icon}
        size={16}
        color={on ? hues.teal.ink : colors.muted}
      />
      <Text style={[type.footnote, { color: on ? hues.teal.ink : colors.ink }]}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Home: birthdays, first-visit anniversaries, health alerts for your city, check-ups due. */
export function MomentsCard() {
  const lang = useContentLang();
  const data = useLoad(
    () => api.getMoments(lang).then((r) => r.moments),
    [lang],
  );
  const [closed, setClosed] = useState<string[]>([]);
  const items = (data.data ?? []).filter((m) => !closed.includes(m.key));
  if (!items.length) return null;
  const close = (m: MomentView) => {
    setClosed((c) => [...c, m.key]);
    void api.dismissMoment(m.key).catch(() => null);
  };
  return (
    <View style={{ gap: spacing.sm }}>
      {items.map((m) => {
        const look =
          m.level === "watch"
            ? { icon: "alert-circle-outline" as IconName, hue: "amber" as Hue }
            : TOPIC[m.topic];
        return (
          <Panel
            key={m.key}
            style={{
              flexDirection: "row",
              gap: spacing.md,
              alignItems: "flex-start",
            }}
          >
            <IconTile {...look} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[type.headline, { color: colors.ink }]}>
                {m.title}
              </Text>
              <Text style={[type.subhead, { color: colors.ink }]}>
                {m.body}
              </Text>
              {m.points ? <Muted>{`+${m.points} care points`}</Muted> : null}
              {m.href ? (
                <LinkButton
                  label="Open"
                  onPress={() => openDocbookHref(m.href, m.title)}
                />
              ) : null}
            </View>
            <CloseButton label="Close" onPress={() => close(m)} />
          </Panel>
        );
      })}
    </View>
  );
}

/** Win and next-step notes come from the server in English. */
export function noteText(n: WeekNoteView) {
  return n.text;
}

/** Home: "Your week" on Sunday (this week) and Monday (last week). */
export function WeekCard() {
  const data = useLoad<MyWeekView>(() => api.getMyWeek(), []);
  const [hidden, setHidden] = useState(false);
  const d = data.data;
  if (!d || !d.homeCard || hidden) return null;
  const s = d.stats;
  const close = () => {
    setHidden(true);
    void api.closeWeekCard(d.start).catch(() => null);
  };
  const chips: Array<{ label: string; hue: Hue }> = [
    { label: `Diary days: ${s.diaryDays}`, hue: "lavender" },
    ...(s.dosesPlanned
      ? [
          {
            label: `Doses: ${s.dosesTaken}/${s.dosesPlanned}`,
            hue: "teal" as Hue,
          },
        ]
      : []),
    { label: `Care points: ${s.points}`, hue: "peach" },
  ];
  return (
    <Panel style={{ gap: spacing.sm }}>
      <View
        style={{
          flexDirection: "row",
          gap: spacing.md,
          alignItems: "flex-start",
        }}
      >
        <IconTile icon="calendar-outline" hue="sky" />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: colors.ink }]}>Your week</Text>
          <Text style={[type.caption, { color: colors.muted }]}>
            {weekRange(d)}
          </Text>
          <Text style={[type.subhead, { color: colors.ink }]}>
            {noteText(d.win ?? d.next)}
          </Text>
        </View>
        <CloseButton label="Close" onPress={close} />
      </View>
      <View
        style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs + 2 }}
      >
        {chips.map((c) => (
          <View
            key={c.label}
            style={{
              borderRadius: 999,
              paddingHorizontal: 10,
              paddingVertical: 4,
              backgroundColor: hues[c.hue].soft,
            }}
          >
            <Text style={[type.caption, { color: hues[c.hue].ink }]}>
              {c.label}
            </Text>
          </View>
        ))}
      </View>
      <LinkButton label="See your week" onPress={() => router.push("/week")} />
    </Panel>
  );
}
