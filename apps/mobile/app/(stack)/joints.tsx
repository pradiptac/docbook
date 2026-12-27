import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router, Stack } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type {
  JointsAction,
  JointsView,
  JtArea,
  JtRedFlag,
  JtStiffness,
  JtWalk,
  JtWorse,
} from "@docbook/api-client";
import type { MessageKey } from "@docbook/i18n";
import { IconTile } from "@/components/habits";
import { Tag, TagRow } from "@/components/home-plans";
import {
  JT_AREA_STYLE,
  JT_BANDS,
  JT_BAND_STYLE,
  bandInk,
  jtBandOf,
} from "@/components/joints";
import { Stat, StatGrid } from "@/components/older-care";
import {
  Button,
  Chip,
  ChipRow,
  ErrorText,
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
type Send = (key: string, body: JointsAction) => Promise<boolean>;
type Props = { v: JointsView; busy: string | null; send: Send };

/** Half-hour reminder times, 06:00 to 22:00, plus the saved time if it is not on the list. */
const REMINDER_TIMES = Array.from({ length: 33 }, (_, i) => {
  const m = 6 * 60 + i * 30;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
});
const withValue = (list: string[], v: string) =>
  v && !list.includes(v) ? [v, ...list] : list;

const TREND_STYLE: Record<
  "better" | "same" | "worse",
  { hue: Hue; icon: IconName }
> = {
  better: { hue: "mint", icon: "trending-down-outline" },
  same: { hue: "sky", icon: "remove-outline" },
  worse: { hue: "amber", icon: "trending-up-outline" },
};

const toggle = <T,>(xs: T[], x: T) =>
  xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x];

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
  aside,
}: {
  icon: IconName;
  hue: Hue;
  title: string;
  hint?: string | null;
  aside?: React.ReactNode;
}) {
  return (
    <Row>
      <IconTile icon={icon} hue={hue} />
      <View style={{ flex: 1, gap: 2 }}>
        <SectionTitle>{title}</SectionTitle>
        {hint ? <Muted>{hint}</Muted> : null}
      </View>
      {aside}
    </Row>
  );
}

function SmallTitle({ children }: { children: React.ReactNode }) {
  return (
    <Text style={[type.subhead, { color: colors.ink, fontWeight: "600" }]}>
      {children}
    </Text>
  );
}

/** A numbered step on a soft tile. */
function Step({ n, hue, text }: { n: number; hue: Hue; text: string }) {
  return (
    <View
      style={{
        flexDirection: "row",
        gap: spacing.sm,
        alignItems: "flex-start",
        padding: spacing.sm,
        borderRadius: radius.md,
        backgroundColor: colors.greySoft,
      }}
    >
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: 12,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: hues[hue].soft,
        }}
      >
        <Text
          style={[type.caption, { color: hues[hue].ink, fontWeight: "700" }]}
        >
          {n}
        </Text>
      </View>
      <Text style={[type.footnote, { color: colors.ink, flex: 1 }]}>
        {text}
      </Text>
    </View>
  );
}

/** Plan R: Easy joints, a joint and back pain companion: daily pain notes, home exercises, the week and comfort tips. */
export default function JointsScreen() {
  const { t } = useLocale();
  const handle = useErrorHandler();
  const data = useLoad<JointsView>(() => api.getMyJoints(), [], {
    fallback: "Could not load Easy joints.",
  });
  const v = data.data;
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const send: Send = async (key, body) => {
    setBusy(key);
    setError(null);
    try {
      data.setData(await api.updateMyJoints(body));
      return true;
    } catch (e) {
      setError(handle(e, "Could not save. Please try again."));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const active = !!v?.plan?.active;
  return (
    <ScrollScreen>
      <Stack.Screen
        options={{
          title: t("engage.jtTitle"),
          headerTitle: t("engage.jtTitle"),
        }}
      />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {v ? (
          <>
            <Muted>{t("engage.jtIntro")}</Muted>
            <ErrorText>{error}</ErrorText>
            {!active || editing ? (
              <SetupCard
                v={v}
                busy={busy}
                send={async (key, body) => {
                  const ok = await send(key, body);
                  if (ok) setEditing(false);
                  return ok;
                }}
                onCancel={active ? () => setEditing(false) : undefined}
              />
            ) : (
              <>
                {v.alert ? <AlertCard v={v} /> : null}
                <TodayCard v={v} busy={busy} send={send} />
                {v.showFlare ? <FlareCard v={v} /> : null}
                <ExerciseCard v={v} busy={busy} send={send} />
                <WeekCard v={v} />
                <TipsCard v={v} />
                <SettingsCard v={v} busy={busy} send={send} />
                <Footer
                  v={v}
                  busy={busy}
                  send={send}
                  onEdit={() => setEditing(true)}
                />
              </>
            )}
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}

function SetupCard({
  v,
  busy,
  send,
  onCancel,
}: Props & { onCancel?: () => void }) {
  const { t, locale } = useLocale();
  const [areas, setAreas] = useState<JtArea[]>(v.plan?.areas ?? []);
  const [worse, setWorse] = useState<JtWorse[]>(v.plan?.worseWith ?? []);
  const stopped = !!v.plan && !v.plan.active;
  return (
    <Panel style={{ gap: spacing.sm }}>
      <Head
        icon="body-outline"
        hue="mint"
        title={stopped ? t("engage.jtStopped") : t("engage.jtSetupTitle")}
        hint={t("engage.jtSetupHint")}
      />
      <SmallTitle>{t("engage.jtWhere")}</SmallTitle>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {v.areaList.map((a) => {
          const on = areas.includes(a.key);
          const S = JT_AREA_STYLE[a.key];
          return (
            <Pressable
              key={a.key}
              onPress={() => setAreas((xs) => toggle(xs, a.key))}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={a.label}
              style={{
                flexBasis: "47%",
                flexGrow: 1,
                flexDirection: "row",
                gap: spacing.sm,
                alignItems: "center",
                padding: spacing.sm,
                borderRadius: radius.md,
                borderWidth: on ? 2 : 1,
                borderColor: on ? colors.primary : colors.border,
                backgroundColor: on ? colors.primarySoft : colors.panel,
              }}
            >
              <IconTile icon={S.icon} hue={S.hue} size={32} />
              <Text
                style={[
                  type.subhead,
                  { color: colors.ink, flex: 1, fontWeight: "600" },
                ]}
              >
                {locale === "hi" ? a.labelHi : a.label}
              </Text>
              {on ? (
                <Ionicons
                  name="checkmark-circle"
                  size={20}
                  color={colors.primary}
                />
              ) : null}
            </Pressable>
          );
        })}
      </View>
      <SmallTitle>{t("engage.jtWorse")}</SmallTitle>
      <Wrap>
        {v.worseList.map((w) => (
          <Chip
            key={w.key}
            label={locale === "hi" ? w.textHi : w.text}
            selected={worse.includes(w.key)}
            onPress={() => setWorse((xs) => toggle(xs, w.key))}
          />
        ))}
      </Wrap>
      <Button
        label={stopped ? t("engage.jtRestart") : t("engage.jtStart")}
        disabled={!areas.length}
        loading={busy === "setup"}
        onPress={() =>
          void send("setup", { action: "setup", areas, worseWith: worse })
        }
      />
      {onCancel ? (
        <LinkButton tone="muted" label={t("common.cancel")} onPress={onCancel} />
      ) : null}
    </Panel>
  );
}

function AlertCard({ v }: { v: JointsView }) {
  const { t, locale } = useLocale();
  const a = v.alert!;
  const hue: Hue = a === "today" ? "rose" : "amber";
  const ticked = v.redFlags.filter((f) =>
    v.todayEntry?.warnings.includes(f.key),
  );
  return (
    <Panel
      style={{
        gap: spacing.sm,
        borderWidth: 1,
        borderColor: hues[hue].ink,
        backgroundColor: hues[hue].soft,
      }}
    >
      <Head
        icon={a === "today" ? "call-outline" : "medkit-outline"}
        hue={hue}
        title={t(k(`engage.jtA${a}Title`))}
        hint={t(k(`engage.jtA${a}Hint`))}
      />
      {ticked.length ? (
        <TagRow>
          {ticked.map((f) => (
            <Tag
              key={f.key}
              label={locale === "hi" ? f.textHi : f.text}
              hue={hue}
              icon="information-circle-outline"
            />
          ))}
        </TagRow>
      ) : null}
      <Button
        compact
        variant={a === "today" ? "danger" : "primary"}
        label={t("engage.jtFindDoctor")}
        onPress={() => router.push("/search")}
      />
    </Panel>
  );
}

function TodayCard(props: Props) {
  const [which, setWhich] = useState<"today" | "yesterday">("today");
  // A fresh form for each day, filled from what was noted for it.
  return <TodayForm key={which} {...props} which={which} setWhich={setWhich} />;
}

function TodayForm({
  v,
  busy,
  send,
  which,
  setWhich,
}: Props & {
  which: "today" | "yesterday";
  setWhich: (w: "today" | "yesterday") => void;
}) {
  const { t, locale } = useLocale();
  const entry = which === "today" ? v.todayEntry : v.yesterdayEntry;
  const day = which === "today" ? v.today : v.yesterday;
  const dayLabel = which === "today" ? v.todayLabel : v.yesterdayLabel;
  const [pain, setPain] = useState<number | null>(entry?.pain ?? null);
  const [stiffness, setStiffness] = useState<JtStiffness | null>(
    entry?.stiffness ?? null,
  );
  const [walk, setWalk] = useState<JtWalk | null>(entry?.walk ?? null);
  const [flags, setFlags] = useState<JtRedFlag[]>(entry?.warnings ?? []);
  const [flare, setFlare] = useState(entry?.flare ?? false);
  const [openFlags, setOpenFlags] = useState(false);
  const [saved, setSaved] = useState(false);
  const band = pain != null ? jtBandOf(pain) : null;

  return (
    <Panel style={{ gap: spacing.sm }}>
      <Head
        icon="happy-outline"
        hue="teal"
        title={t("engage.jtTodayTitle")}
        hint={t("engage.jtTodayHint")}
      />
      <View
        style={{ flexDirection: "row", gap: 8, alignItems: "center" }}
        accessibilityLabel={t("engage.jtWhichDay")}
      >
        {(["today", "yesterday"] as const).map((w) => (
          <Chip
            key={w}
            label={t(w === "today" ? "engage.jtToday" : "engage.jtYesterday")}
            selected={which === w}
            onPress={() => setWhich(w)}
          />
        ))}
        <View style={{ flex: 1, alignItems: "flex-end" }}>
          <Tag label={dayLabel} hue="sky" icon="calendar-outline" />
        </View>
      </View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <SmallTitle>{t("engage.jtPainScale")}</SmallTitle>
        {band ? (
          <Tag
            label={`${pain} · ${t(k(`engage.jtBand${band}`))}`}
            hue={JT_BAND_STYLE[band].hue}
            icon={JT_BAND_STYLE[band].icon}
          />
        ) : null}
      </View>
      <View
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}
        accessibilityRole="radiogroup"
        accessibilityLabel={t("engage.jtPainScale")}
      >
        {Array.from({ length: 11 }, (_, n) => {
          const b = jtBandOf(n);
          const H = hues[JT_BAND_STYLE[b].hue];
          const on = pain === n;
          return (
            <Pressable
              key={n}
              onPress={() => {
                setPain(n);
                setSaved(false);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={t("engage.jtPainAria", {
                n,
                band: t(k(`engage.jtBand${b}`)),
              })}
              style={{
                width: "14.6%",
                flexGrow: 1,
                height: 44,
                borderRadius: radius.md,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: on ? H.ink : H.soft,
                borderWidth: on ? 2 : 0,
                borderColor: colors.ink,
              }}
            >
              <Text
                style={[
                  type.headline,
                  { color: on ? colors.onPrimary : H.ink, fontWeight: "700" },
                ]}
              >
                {n}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <TagRow>
        {JT_BANDS.map((b) => (
          <Tag
            key={b}
            label={`${b === "mild" ? "0–3" : b === "moderate" ? "4–6" : "7–10"} ${t(k(`engage.jtBand${b}`))}`}
            hue={JT_BAND_STYLE[b].hue}
            icon={JT_BAND_STYLE[b].icon}
          />
        ))}
      </TagRow>
      <SmallTitle>{t("engage.jtStiff")}</SmallTitle>
      <Wrap>
        {v.stiffnessList.map((s) => (
          <Chip
            key={s}
            label={t(k(`engage.jtStiff${s}`))}
            selected={stiffness === s}
            onPress={() => setStiffness(stiffness === s ? null : s)}
          />
        ))}
      </Wrap>
      <SmallTitle>{t("engage.jtWalkLabel")}</SmallTitle>
      <Wrap>
        {v.walkList.map((w) => (
          <Chip
            key={w}
            label={t(k(`engage.jtWalk${w}`))}
            selected={walk === w}
            onPress={() => setWalk(walk === w ? null : w)}
          />
        ))}
      </Wrap>
      <View
        style={{
          borderRadius: radius.md,
          backgroundColor: colors.greySoft,
          padding: spacing.sm,
          gap: spacing.sm,
        }}
      >
        <Pressable
          onPress={() => setOpenFlags((o) => !o)}
          accessibilityRole="button"
          accessibilityState={{ expanded: openFlags }}
          style={{
            flexDirection: "row",
            gap: spacing.sm,
            alignItems: "center",
          }}
        >
          <IconTile icon="medkit-outline" hue="amber" size={32} />
          <View style={{ flex: 1 }}>
            <SmallTitle>{t("engage.jtFlags")}</SmallTitle>
            <Text style={[type.caption, { color: colors.muted }]}>
              {t("engage.jtFlagsHint")}
            </Text>
          </View>
          {flags.length ? (
            <Tag label={String(flags.length)} hue="amber" />
          ) : null}
          <Ionicons
            name={openFlags ? "chevron-up" : "chevron-down"}
            size={18}
            color={colors.muted}
          />
        </Pressable>
        {openFlags
          ? v.redFlags.map((f) => {
              const on = flags.includes(f.key);
              return (
                <Pressable
                  key={f.key}
                  onPress={() => setFlags((xs) => toggle(xs, f.key))}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  style={{
                    flexDirection: "row",
                    gap: spacing.sm,
                    alignItems: "center",
                    padding: spacing.sm,
                    borderRadius: radius.md,
                    backgroundColor: colors.panel,
                  }}
                >
                  <Ionicons
                    name={on ? "checkbox" : "square-outline"}
                    size={22}
                    color={on ? colors.primary : colors.muted}
                  />
                  <Text style={[type.footnote, { color: colors.ink, flex: 1 }]}>
                    {locale === "hi" ? f.textHi : f.text}
                  </Text>
                </Pressable>
              );
            })
          : null}
      </View>
      <Row>
        <IconTile icon="flame-outline" hue="peach" size={32} />
        <View style={{ flex: 1 }}>
          <ToggleRow
            label={t("engage.jtFlare")}
            hint={t("engage.jtFlareHint")}
            value={flare}
            onChange={setFlare}
          />
        </View>
      </Row>
      <Button
        label={t("engage.jtSave")}
        disabled={pain == null}
        loading={busy === "day"}
        onPress={async () => {
          if (pain == null) return;
          setSaved(false);
          const ok = await send("day", {
            action: "day",
            day,
            pain,
            stiffness,
            walk,
            flare,
            warnings: flags,
          });
          if (ok) setSaved(true);
        }}
      />
      {saved ? (
        <Notice tone="mint" icon="checkmark-circle-outline">
          {t("engage.jtSaved", { day: dayLabel })}
        </Notice>
      ) : entry?.pain != null ? (
        <Muted>{t("engage.jtNotedAlready", { day: dayLabel })}</Muted>
      ) : null}
    </Panel>
  );
}

function FlareCard({ v }: { v: JointsView }) {
  const { t, locale } = useLocale();
  return (
    <Panel style={{ gap: spacing.sm }}>
      <Head
        icon="flame-outline"
        hue="peach"
        title={t("engage.jtFlareTitle")}
        hint={t("engage.jtFlareIntro")}
      />
      {v.flareSteps.map((s, i) => (
        <Step
          key={s.key}
          n={i + 1}
          hue="peach"
          text={locale === "hi" ? s.textHi : s.text}
        />
      ))}
    </Panel>
  );
}

function ExerciseItem({
  e,
  n,
  hue,
}: {
  e: JointsView["exercises"][number]["items"][number];
  n: number;
  hue: Hue;
}) {
  const { locale } = useLocale();
  const hi = locale === "hi";
  const [open, setOpen] = useState(false);
  const caution = hi ? e.cautionHi : e.caution;
  return (
    <View
      style={{
        borderRadius: radius.md,
        backgroundColor: colors.greySoft,
        padding: spacing.sm,
        gap: spacing.sm,
      }}
    >
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center" }}
      >
        <View
          style={{
            width: 30,
            height: 30,
            borderRadius: radius.sm,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: hues[hue].soft,
          }}
        >
          <Text
            style={[type.caption, { color: hues[hue].ink, fontWeight: "700" }]}
          >
            {n}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <SmallTitle>{hi ? e.titleHi : e.title}</SmallTitle>
          <Text style={[type.caption, { color: colors.muted }]}>
            {hi ? e.doseHi : e.dose}
          </Text>
        </View>
        <Ionicons
          name={open ? "chevron-up" : "chevron-down"}
          size={18}
          color={colors.muted}
        />
      </Pressable>
      {open ? (
        <View style={{ gap: 4, paddingLeft: 38 }}>
          {(hi ? e.stepsHi : e.steps).map((s, j) => (
            <Text key={j} style={[type.footnote, { color: colors.ink }]}>
              {`${j + 1}. ${s}`}
            </Text>
          ))}
          {caution ? (
            <View
              style={{ flexDirection: "row", gap: 6, alignItems: "flex-start" }}
            >
              <Ionicons
                name="information-circle-outline"
                size={16}
                color={hues.amber.ink}
              />
              <Text style={[type.caption, { color: hues.amber.ink, flex: 1 }]}>
                {caution}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function ExerciseCard({ v, busy, send }: Props) {
  const { t, locale } = useLocale();
  const done = v.todayEntry?.exercised ?? false;
  return (
    <Panel style={{ gap: spacing.sm }}>
      <Head
        icon="barbell-outline"
        hue="sky"
        title={t("engage.jtExTitle")}
        hint={t("engage.jtExHint")}
      />
      {done ? (
        <TagRow>
          <Tag
            label={t("engage.jtExDoneYes")}
            hue="mint"
            icon="checkmark-circle-outline"
          />
        </TagRow>
      ) : null}
      {v.doctorPlan ? (
        <Pressable
          onPress={() => router.push("/exercises")}
          accessibilityRole="button"
          style={{
            flexDirection: "row",
            gap: spacing.sm,
            alignItems: "center",
            padding: spacing.sm,
            borderRadius: radius.md,
            backgroundColor: hues.teal.soft,
          }}
        >
          <IconTile icon="medkit-outline" hue="teal" size={32} />
          <View style={{ flex: 1 }}>
            <Text
              style={[
                type.subhead,
                { color: hues.teal.ink, fontWeight: "600" },
              ]}
            >
              {t("engage.jtDoctorPlan")}
            </Text>
            <Text style={[type.caption, { color: colors.muted }]}>
              {t("engage.jtDoctorPlanHint")}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={hues.teal.ink} />
        </Pressable>
      ) : null}
      {v.exercises.map((g) => {
        const S = JT_AREA_STYLE[g.area];
        return (
          <View key={g.area} style={{ gap: 6 }}>
            <View
              style={{
                flexDirection: "row",
                gap: spacing.sm,
                alignItems: "center",
              }}
            >
              <IconTile icon={S.icon} hue={S.hue} size={28} />
              <SmallTitle>{locale === "hi" ? g.labelHi : g.label}</SmallTitle>
            </View>
            {g.items.map((e, i) => (
              <ExerciseItem key={e.key} e={e} n={i + 1} hue={S.hue} />
            ))}
          </View>
        );
      })}
      <Button
        variant={done ? "ghost" : "primary"}
        label={done ? t("engage.jtExUndo") : t("engage.jtExDone")}
        loading={busy === "exercised"}
        onPress={() =>
          void send("exercised", { action: "exercised", done: !done })
        }
      />
    </Panel>
  );
}

function WeekCard({ v }: { v: JointsView }) {
  const { t } = useLocale();
  const w = v.week;
  const tr = w.trend ? TREND_STYLE[w.trend] : null;
  return (
    <>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <View style={{ gap: 2 }}>
          <SectionTitle>{t("engage.jtWeekTitle")}</SectionTitle>
          <Muted>{t("engage.jtWeekHint", { n: w.daysNoted })}</Muted>
        </View>
        {tr && w.trend ? (
          <Tag
            label={t(k(`engage.jtTrend${w.trend}`))}
            hue={tr.hue}
            icon={tr.icon}
          />
        ) : null}
      </View>
      <StatGrid>
        <Stat
          icon={
            w.avgBand ? JT_BAND_STYLE[w.avgBand].icon : "speedometer-outline"
          }
          hue={w.avgBand ? JT_BAND_STYLE[w.avgBand].hue : "teal"}
          value={
            w.avgPain != null
              ? t("engage.jtOf10", { n: w.avgPain.toFixed(1) })
              : "–"
          }
          label={`${t("engage.jtAvgPain")}${w.avgBand ? ` · ${t(k(`engage.jtBand${w.avgBand}`))}` : ""}`}
        />
        <Stat
          icon="happy-outline"
          hue="mint"
          value={w.best ? t("engage.jtPainN", { n: w.best.pain }) : "–"}
          label={`${t("engage.jtBestDay")}${w.best ? ` · ${w.best.label}` : ""}`}
        />
        <Stat
          icon="sad-outline"
          hue="rose"
          value={w.worst ? t("engage.jtPainN", { n: w.worst.pain }) : "–"}
          label={`${t("engage.jtHardDay")}${w.worst ? ` · ${w.worst.label}` : ""}`}
        />
        <Stat
          icon="barbell-outline"
          hue="sky"
          value={`${w.exerciseDays}/7`}
          label={t("engage.jtExDays")}
        />
        <Stat
          icon="flame-outline"
          hue="peach"
          value={w.flareDays}
          label={t("engage.jtFlareDays")}
        />
        <Stat
          icon={tr ? tr.icon : "analytics-outline"}
          hue={tr ? tr.hue : "lavender"}
          value={
            w.avgPain != null && w.prevAvg != null
              ? `${w.avgPain - w.prevAvg > 0 ? "+" : w.avgPain - w.prevAvg < 0 ? "−" : ""}${Math.abs(w.avgPain - w.prevAvg).toFixed(1)}`
              : "–"
          }
          label={
            w.prevAvg != null
              ? `${t("engage.jtTrendLabel")} · ${t("engage.jtLastWeekAvg", { n: w.prevAvg.toFixed(1) })}`
              : t("engage.jtTrendNone")
          }
        />
      </StatGrid>
      <Panel style={{ gap: spacing.sm }}>
        <Head
          icon="calendar-outline"
          hue="lavender"
          title={t("engage.jtLast14")}
        />
        <View style={{ flexDirection: "row", gap: 3 }}>
          {v.last14.map((d) => (
            <View
              key={d.day}
              accessibilityLabel={`${d.label}${
                d.band ? ` · ${t(k(`engage.jtBand${d.band}`))}` : ""
              }${d.exercised ? ` · ${t("engage.jtLegendEx")}` : ""}`}
              style={{
                flex: 1,
                height: 26,
                borderRadius: 5,
                alignItems: "center",
                justifyContent: "flex-end",
                paddingBottom: 4,
                backgroundColor: d.band
                  ? bandInk(d.band)
                  : d.state === "blank"
                    ? colors.greySoft
                    : "transparent",
                borderWidth: d.state === "open" ? 1 : 0,
                borderStyle: "dashed",
                borderColor: colors.border,
              }}
            >
              {d.exercised ? (
                <View
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: d.band ? colors.panel : hues.mint.ink,
                  }}
                />
              ) : null}
            </View>
          ))}
        </View>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={[type.caption, { color: colors.muted }]}>
            {v.last14[0]?.label}
          </Text>
          <Text style={[type.caption, { color: colors.muted }]}>
            {v.todayLabel}
          </Text>
        </View>
        <TagRow>
          {JT_BANDS.map((b) => (
            <Tag
              key={b}
              label={t(k(`engage.jtBand${b}`))}
              hue={JT_BAND_STYLE[b].hue}
              icon={JT_BAND_STYLE[b].icon}
            />
          ))}
          <Tag
            label={t("engage.jtLegendNone")}
            hue="sky"
            icon="ellipse-outline"
          />
          <Tag label={t("engage.jtLegendEx")} hue="mint" icon="ellipse" />
        </TagRow>
      </Panel>
    </>
  );
}

function TipsCard({ v }: { v: JointsView }) {
  const { t, locale } = useLocale();
  if (!v.tips.length) return null;
  return (
    <Panel style={{ gap: spacing.sm }}>
      <Head icon="bulb-outline" hue="amber" title={t("engage.jtTipsTitle")} />
      {v.tips.map((g) => {
        const S = JT_AREA_STYLE[g.area];
        return (
          <View key={g.area} style={{ gap: 6 }}>
            <View
              style={{
                flexDirection: "row",
                gap: spacing.sm,
                alignItems: "center",
              }}
            >
              <IconTile icon={S.icon} hue={S.hue} size={28} />
              <SmallTitle>{locale === "hi" ? g.labelHi : g.label}</SmallTitle>
            </View>
            {g.tips.map((s) => (
              <View
                key={s.key}
                style={{
                  flexDirection: "row",
                  gap: spacing.sm,
                  alignItems: "flex-start",
                  padding: spacing.sm,
                  borderRadius: radius.md,
                  backgroundColor: hues[S.hue].soft,
                }}
              >
                <Ionicons
                  name="checkmark-circle-outline"
                  size={18}
                  color={hues[S.hue].ink}
                />
                <Text style={[type.footnote, { color: colors.ink, flex: 1 }]}>
                  {locale === "hi" ? s.textHi : s.text}
                </Text>
              </View>
            ))}
          </View>
        );
      })}
    </Panel>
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

function SettingsCard({ v, busy, send }: Props) {
  const { t } = useLocale();
  const p = v.plan!;
  const OFF = "off";
  const saving = busy === "settings";
  return (
    <Panel style={{ gap: spacing.md }}>
      <Head
        icon="notifications-outline"
        hue="amber"
        title={t("engage.jtSettingsTitle")}
      />
      <SettingRow icon="barbell-outline" hue="sky">
        <Text style={[type.headline, { color: colors.ink }]}>
          {t("engage.jtExTime")}
        </Text>
        <Muted>{t("engage.jtExTimeHint")}</Muted>
      </SettingRow>
      <ChipRow
        options={[
          { value: OFF, label: t("engage.jtReminderOff"), disabled: saving },
          ...withValue(REMINDER_TIMES, p.exerciseTime ?? "").map((x) => ({
            value: x,
            label: x,
            disabled: saving,
          })),
        ]}
        value={p.exerciseTime ?? OFF}
        onChange={(x) =>
          void send("settings", {
            action: "settings",
            exerciseTime: x === OFF ? null : x,
          })
        }
      />
      <SettingRow icon="people-outline" hue="rose">
        <ToggleRow
          label={t("engage.jtFamily")}
          hint={
            v.helpers.length
              ? `${t("engage.jtFamilyHint")} · ${v.helpers.map((h) => h.name).join(", ")}`
              : t("engage.jtNoFamily")
          }
          value={p.familyAlerts}
          disabled={saving || (!v.helpers.length && !p.familyAlerts)}
          onChange={(familyAlerts) =>
            void send("settings", { action: "settings", familyAlerts })
          }
        />
      </SettingRow>
      <SettingRow icon="heart-outline" hue="lavender">
        <ToggleRow
          label={t("engage.jtShareNums")}
          hint={t("engage.jtShareNumsHint")}
          value={p.shareFamily}
          disabled={saving}
          onChange={(shareFamily) =>
            void send("settings", { action: "settings", shareFamily })
          }
        />
      </SettingRow>
    </Panel>
  );
}

function Footer({ v, busy, send, onEdit }: Props & { onEdit: () => void }) {
  const { t } = useLocale();
  const p = v.plan!;
  return (
    <>
      <TagRow>
        {p.reviewLabel ? (
          <Tag
            label={t("engage.jtReviewOn", { day: p.reviewLabel })}
            hue="sky"
            icon="calendar-outline"
          />
        ) : null}
        {p.startedBy ? (
          <Tag
            label={t("engage.jtStartedBy", { doctor: p.startedBy })}
            hue="lavender"
            icon="medkit-outline"
          />
        ) : null}
        <Tag
          label={t("engage.jtSince", { day: p.startLabel })}
          hue="teal"
          icon="time-outline"
        />
      </TagRow>
      <Notice tone="peach" icon="gift-outline">
        {t("engage.jtPointsHint")}
      </Notice>
      <Row>
        <IconTile icon="lock-closed-outline" hue="teal" size={32} />
        <View style={{ flex: 1 }}>
          <Muted>{t("engage.jtPrivate")}</Muted>
        </View>
      </Row>
      <Row>
        <IconTile icon="information-circle-outline" hue="sky" size={32} />
        <View style={{ flex: 1 }}>
          <Muted>{t("engage.jtNotAdvice")}</Muted>
        </View>
      </Row>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}>
        <LinkButton
          label={t("engage.jtPrintDiary")}
          onPress={() =>
            openWebPage("/patient/joints/diary", t("engage.jtDiaryTitle"))
          }
        />
        <LinkButton label={t("engage.jtEdit")} onPress={onEdit} />
      </View>
      <LinkButton
        tone="muted"
        label={t("engage.jtStop")}
        disabled={busy === "stop"}
        onPress={() => void send("stop", { action: "stop" })}
      />
    </>
  );
}
