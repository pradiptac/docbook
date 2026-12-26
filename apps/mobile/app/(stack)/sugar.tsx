import { useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { router, Stack } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type {
  SgContext,
  SugarAction,
  SugarCondition,
  SugarTargetKey,
  SugarTargets,
  SugarView,
} from "@docbook/api-client";
import type { MessageKey } from "@docbook/i18n";
import { IconTile } from "@/components/habits";
import { Tag, TagRow } from "@/components/home-plans";
import { DateInput } from "@/components/life-stage";
import { Stat, StatGrid } from "@/components/older-care";
import {
  LevelLegend,
  ReadingLine,
  SG_CONDITION_STYLE,
  levelInk,
  worstOf,
} from "@/components/sugar";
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
type Send = (key: string, body: SugarAction) => Promise<boolean>;
type Props = { v: SugarView; busy: string | null; send: Send };

/** Half-hour reminder times, 06:00 to 22:00, plus the saved time if it is not on the list. */
const REMINDER_TIMES = Array.from({ length: 33 }, (_, i) => {
  const m = 6 * 60 + i * 30;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
});
const withValue = (list: string[], v: string) =>
  v && !list.includes(v) ? [v, ...list] : list;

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

/** Plan Q: Steady sugar, a diabetes and BP companion: readings against targets, the week, HbA1c, feet and eyes. */
export default function SugarScreen() {
  const { t } = useLocale();
  const handle = useErrorHandler();
  const data = useLoad<SugarView>(() => api.getMySugar(), [], {
    fallback: "Could not load Steady sugar.",
  });
  const v = data.data;
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const send: Send = async (key, body) => {
    setBusy(key);
    setError(null);
    try {
      data.setData(await api.updateMySugar(body));
      return true;
    } catch (e) {
      setError(handle(e, "Could not save. Please try again."));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const active = !!v?.plan?.active;
  const diabetes = !!v?.plan?.conditions.includes("diabetes");
  return (
    <ScrollScreen>
      <Stack.Screen
        options={{
          title: t("engage.sgTitle"),
          headerTitle: t("engage.sgTitle"),
        }}
      />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {v ? (
          <>
            <Muted>{t("engage.sgIntro")}</Muted>
            <ErrorText>{error}</ErrorText>
            {!active ? (
              <SetupCard v={v} busy={busy} send={send} />
            ) : (
              <>
                {v.alert ? <AlertCard v={v} /> : null}
                <LogCard v={v} busy={busy} send={send} />
                <TodayCard v={v} />
                <WeekCard v={v} />
                <TargetsCard
                  key={JSON.stringify(v.plan?.targets)}
                  v={v}
                  busy={busy}
                  send={send}
                />
                {diabetes ? (
                  <>
                    <A1cCard
                      key={v.hba1c.last?.dayLabel ?? "none"}
                      v={v}
                      busy={busy}
                      send={send}
                    />
                    <FootCard v={v} busy={busy} send={send} />
                    <EyeCard v={v} busy={busy} send={send} />
                  </>
                ) : null}
                <SwapsCard v={v} />
                <SettingsCard v={v} busy={busy} send={send} />
                <Footer v={v} busy={busy} send={send} />
              </>
            )}
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}

function SetupCard({ v, busy, send }: Props) {
  const { t } = useLocale();
  const [conds, setConds] = useState<SugarCondition[]>(
    v.plan?.conditions ?? ["diabetes"],
  );
  const [lowRisk, setLowRisk] = useState(v.plan?.lowRisk ?? false);
  const stopped = !!v.plan && !v.plan.active;
  return (
    <Panel style={{ gap: spacing.sm }}>
      <Head
        icon="water-outline"
        hue="rose"
        title={stopped ? t("engage.sgStopped") : t("engage.sgSetupTitle")}
        hint={t("engage.sgSetupHint")}
      />
      {v.conditionsList.map((c) => {
        const on = conds.includes(c);
        const S = SG_CONDITION_STYLE[c];
        return (
          <Pressable
            key={c}
            onPress={() =>
              setConds((xs) => (on ? xs.filter((x) => x !== c) : [...xs, c]))
            }
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            style={{
              flexDirection: "row",
              gap: spacing.md,
              alignItems: "center",
              padding: spacing.sm,
              borderRadius: radius.md,
              borderWidth: on ? 2 : 1,
              borderColor: on ? colors.primary : colors.border,
              backgroundColor: on ? colors.primarySoft : colors.panel,
            }}
          >
            <IconTile icon={S.icon} hue={S.hue} size={36} />
            <Text style={[type.headline, { color: colors.ink, flex: 1 }]}>
              {t(k(`engage.sgC${c}`))}
            </Text>
            {on ? (
              <Ionicons
                name="checkmark-circle"
                size={22}
                color={colors.primary}
              />
            ) : null}
          </Pressable>
        );
      })}
      {conds.includes("diabetes") ? (
        <Row>
          <IconTile icon="medkit-outline" hue="lavender" size={36} />
          <View style={{ flex: 1 }}>
            <ToggleRow
              label={t("engage.sgLowRisk")}
              value={lowRisk}
              onChange={setLowRisk}
            />
          </View>
        </Row>
      ) : null}
      <Button
        label={stopped ? t("engage.sgRestart") : t("engage.sgStart")}
        disabled={!conds.length}
        loading={busy === "setup"}
        onPress={() =>
          void send("setup", {
            action: "setup",
            conditions: conds,
            lowRisk: conds.includes("diabetes") && lowRisk,
          })
        }
      />
    </Panel>
  );
}

function AlertCard({ v }: { v: SugarView }) {
  const { t, locale } = useLocale();
  const a = v.alert!;
  const strong = a === "highSugar" || a === "highBp";
  const hue: Hue = strong ? "rose" : "sky";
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
        icon={strong ? "call-outline" : "information-circle-outline"}
        hue={hue}
        title={t(k(`engage.sgA${a}Title`))}
        hint={t(k(`engage.sgA${a}Hint`))}
      />
      {a === "lowSugar"
        ? v.lowSteps.map((s, i) => (
            <View
              key={s.key}
              style={{
                flexDirection: "row",
                gap: spacing.sm,
                alignItems: "flex-start",
                padding: spacing.sm,
                borderRadius: radius.md,
                backgroundColor: colors.panel,
              }}
            >
              <View
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 13,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: hues.sky.soft,
                }}
              >
                <Text
                  style={[
                    type.caption,
                    { color: hues.sky.ink, fontWeight: "700" },
                  ]}
                >
                  {i + 1}
                </Text>
              </View>
              <Text style={[type.footnote, { color: colors.ink, flex: 1 }]}>
                {locale === "hi" ? s.textHi : s.text}
              </Text>
            </View>
          ))
        : null}
      {a !== "lowBp" ? (
        <ButtonRow>
          <Button
            flex
            compact
            variant={strong ? "danger" : "ghost"}
            label={t("engage.sgCall108")}
            onPress={() => void Linking.openURL("tel:108")}
          />
          {strong ? (
            <Button
              flex
              compact
              variant="ghost"
              label="Book my doctor"
              onPress={() => router.push("/search")}
            />
          ) : null}
        </ButtonRow>
      ) : null}
    </Panel>
  );
}

function LogCard({ v, busy, send }: Props) {
  const { t } = useLocale();
  const conds = v.plan!.conditions;
  const types = (["sugar", "bp"] as const).filter((x) =>
    conds.includes(x === "sugar" ? "diabetes" : "bp"),
  );
  const [kind, setKind] = useState<"sugar" | "bp">(types[0] ?? "sugar");
  const [context, setContext] = useState<SgContext>(v.contexts[0] ?? "fasting");
  const [value, setValue] = useState("");
  const [value2, setValue2] = useState("");
  const [saved, setSaved] = useState(false);
  const ready =
    kind === "sugar" ? !!value.trim() : !!value.trim() && !!value2.trim();
  return (
    <Panel style={{ gap: spacing.sm }}>
      <Head
        icon="add-circle-outline"
        hue="teal"
        title={t("engage.sgLog")}
        hint={v.todayLabel}
      />
      {types.length > 1 ? (
        <Wrap>
          {types.map((x) => (
            <Chip
              key={x}
              label={t(x === "sugar" ? "engage.sgSugar" : "engage.sgBp")}
              selected={kind === x}
              onPress={() => {
                setKind(x);
                setSaved(false);
              }}
            />
          ))}
        </Wrap>
      ) : null}
      {kind === "sugar" ? (
        <>
          <Wrap>
            {v.contexts.map((c) => (
              <Chip
                key={c}
                label={t(k(`engage.sgX${c}`))}
                selected={context === c}
                onPress={() => setContext(c)}
              />
            ))}
          </Wrap>
          <Label>{t("engage.sgValue")}</Label>
          <Field
            value={value}
            onChangeText={(x) => {
              setValue(x.replace(/[^\d]/g, ""));
              setSaved(false);
            }}
            keyboardType="number-pad"
            maxLength={3}
            placeholder="110"
            accessibilityLabel={t("engage.sgValue")}
          />
        </>
      ) : (
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Label>{t("engage.sgSys")}</Label>
            <Field
              value={value}
              onChangeText={(x) => {
                setValue(x.replace(/[^\d]/g, ""));
                setSaved(false);
              }}
              keyboardType="number-pad"
              maxLength={3}
              placeholder="120"
              accessibilityLabel={t("engage.sgSys")}
            />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Label>{t("engage.sgDia")}</Label>
            <Field
              value={value2}
              onChangeText={(x) => {
                setValue2(x.replace(/[^\d]/g, ""));
                setSaved(false);
              }}
              keyboardType="number-pad"
              maxLength={3}
              placeholder="80"
              accessibilityLabel={t("engage.sgDia")}
            />
          </View>
        </View>
      )}
      <Button
        label={t("engage.sgSave")}
        disabled={!ready}
        loading={busy === "reading"}
        onPress={async () => {
          const ok = await send(
            "reading",
            kind === "sugar"
              ? {
                  action: "reading",
                  type: "sugar",
                  value: Number(value),
                  context,
                }
              : {
                  action: "reading",
                  type: "bp",
                  value: Number(value),
                  value2: Number(value2),
                },
          );
          if (ok) {
            setValue("");
            setValue2("");
            setSaved(true);
          }
        }}
      />
      {saved ? <Notice tone="mint">{t("engage.sgSaved")}</Notice> : null}
    </Panel>
  );
}

function TodayCard({ v }: { v: SugarView }) {
  const { t } = useLocale();
  return (
    <Panel style={{ gap: spacing.sm }}>
      <Head icon="today-outline" hue="sky" title={t("engage.sgToday")} />
      {v.todayReadings.length ? (
        v.todayReadings.map((r) => <ReadingLine key={r.id} r={r} />)
      ) : (
        <Muted>{t("engage.sgNoneToday")}</Muted>
      )}
    </Panel>
  );
}

function WeekCard({ v }: { v: SugarView }) {
  const { t } = useLocale();
  const w = v.week;
  const conds = v.plan!.conditions;
  const of = (n: number, total: number) =>
    total ? ` · ${t("engage.sgOfReadings", { n, total })}` : "";
  return (
    <>
      <SectionTitle>{t("engage.sgWeek")}</SectionTitle>
      <StatGrid>
        {conds.includes("diabetes") ? (
          <>
            <Stat
              icon="locate-outline"
              hue="mint"
              value={w.sugar.pct != null ? `${w.sugar.pct}%` : "–"}
              label={`${t("engage.sgWeekSugarIn")}${of(w.sugar.inRange, w.sugar.count)}`}
            />
            <Stat
              icon="water-outline"
              hue="rose"
              value={w.sugar.avgFasting ?? "–"}
              label={`${t("engage.sgWeekFasting")} (mg/dL)`}
            />
            <Stat
              icon="restaurant-outline"
              hue="peach"
              value={w.sugar.avgAfterMeal ?? "–"}
              label={`${t("engage.sgWeekAfter")} (mg/dL)`}
            />
            <Stat
              icon="trending-down-outline"
              hue="sky"
              value={w.sugar.lows}
              label={t("engage.sgWeekLows")}
            />
          </>
        ) : null}
        {conds.includes("bp") ? (
          <>
            <Stat
              icon="locate-outline"
              hue="teal"
              value={w.bp.pct != null ? `${w.bp.pct}%` : "–"}
              label={`${t("engage.sgWeekBpIn")}${of(w.bp.inRange, w.bp.count)}`}
            />
            <Stat
              icon="pulse-outline"
              hue="sky"
              value={
                w.bp.avgSys != null ? `${w.bp.avgSys}/${w.bp.avgDia}` : "–"
              }
              label={`${t("engage.sgWeekBp")} (mmHg)`}
            />
          </>
        ) : null}
        <Stat
          icon="calendar-outline"
          hue="lavender"
          value={`${w.daysLogged}/7`}
          label={t("engage.sgWeekDays")}
        />
      </StatGrid>
      <Panel style={{ gap: spacing.sm }}>
        <Head icon="sparkles-outline" hue="mint" title={t("engage.sgLast30")} />
        <View style={{ flexDirection: "row", gap: 2 }}>
          {v.last30.map((d) => {
            const worst = worstOf(d.sugar, d.bp);
            return (
              <View
                key={d.day}
                accessibilityLabel={`${d.label}${
                  worst ? ` · ${t(k(`engage.sgL${worst}`))}` : ""
                }`}
                style={{
                  flex: 1,
                  height: 22,
                  borderRadius: 4,
                  backgroundColor: worst
                    ? levelInk(worst)
                    : d.state === "blank"
                      ? colors.greySoft
                      : "transparent",
                  borderWidth: d.state === "open" ? 1 : 0,
                  borderStyle: "dashed",
                  borderColor: colors.border,
                }}
              />
            );
          })}
        </View>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={[type.caption, { color: colors.muted }]}>
            {v.last30[0]?.label}
          </Text>
          <Text style={[type.caption, { color: colors.muted }]}>
            {v.todayLabel}
          </Text>
        </View>
        <LevelLegend />
      </Panel>
    </>
  );
}

const TARGET_ROWS: {
  key: SugarTargetKey;
  label: MessageKey;
  cond: SugarCondition;
}[] = [
  { key: "fastingLow", label: k("engage.sgTargetFasting"), cond: "diabetes" },
  { key: "fastingHigh", label: k("engage.sgTargetFasting"), cond: "diabetes" },
  { key: "afterMealHigh", label: k("engage.sgTargetAfter"), cond: "diabetes" },
  { key: "sysHigh", label: k("engage.sgTargetBp"), cond: "bp" },
  { key: "diaHigh", label: k("engage.sgTargetBp"), cond: "bp" },
];

function TargetsCard({ v, busy, send }: Props) {
  const { t } = useLocale();
  const p = v.plan!;
  const lim = v.targetLimits;
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState<Record<SugarTargetKey, string>>(
    () =>
      Object.fromEntries(
        Object.entries(p.targets).map(([key, n]) => [key, String(n)]),
      ) as Record<SugarTargetKey, string>,
  );
  const diabetes = p.conditions.includes("diabetes");
  const bp = p.conditions.includes("bp");
  const field = (key: SugarTargetKey) => (
    <View style={{ flex: 1, gap: 4 }}>
      <Text style={[type.caption, { color: colors.muted }]}>
        {`${lim[key][0]}–${lim[key][1]}`}
      </Text>
      <Field
        value={f[key]}
        onChangeText={(x) =>
          setF((o) => ({ ...o, [key]: x.replace(/[^\d]/g, "") }))
        }
        keyboardType="number-pad"
        maxLength={3}
        accessibilityLabel={`${t(TARGET_ROWS.find((r) => r.key === key)!.label)} ${key}`}
      />
    </View>
  );
  return (
    <Panel style={{ gap: spacing.sm }}>
      <Head
        icon="locate-outline"
        hue="mint"
        title={t("engage.sgTargets")}
        hint={
          p.targetsBy
            ? t("engage.sgTargetsBy", { name: p.targetsBy })
            : t("engage.sgTargetsDefault")
        }
      />
      {!edit ? (
        <>
          <TagRow>
            {diabetes ? (
              <>
                <Tag
                  label={`${t("engage.sgTargetFasting")} ${p.targets.fastingLow}–${p.targets.fastingHigh} mg/dL`}
                  hue="rose"
                  icon="water-outline"
                />
                <Tag
                  label={`${t("engage.sgTargetAfter")} ${p.targets.afterMealHigh} mg/dL`}
                  hue="peach"
                  icon="restaurant-outline"
                />
              </>
            ) : null}
            {bp ? (
              <Tag
                label={`${t("engage.sgTargetBp")} ${p.targets.sysHigh}/${p.targets.diaHigh} mmHg`}
                hue="sky"
                icon="pulse-outline"
              />
            ) : null}
          </TagRow>
          {!p.targetsBy ? (
            <LinkButton
              label={t("engage.sgEdit")}
              onPress={() => setEdit(true)}
            />
          ) : null}
        </>
      ) : (
        <>
          {diabetes ? (
            <>
              <Label>{`${t("engage.sgTargetFasting")} (mg/dL)`}</Label>
              <View style={{ flexDirection: "row", gap: spacing.sm }}>
                {field("fastingLow")}
                {field("fastingHigh")}
              </View>
              <Label>{`${t("engage.sgTargetAfter")} (mg/dL)`}</Label>
              <View style={{ flexDirection: "row", gap: spacing.sm }}>
                {field("afterMealHigh")}
                <View style={{ flex: 1 }} />
              </View>
            </>
          ) : null}
          {bp ? (
            <>
              <Label>{`${t("engage.sgTargetBp")} (mmHg)`}</Label>
              <View style={{ flexDirection: "row", gap: spacing.sm }}>
                {field("sysHigh")}
                {field("diaHigh")}
              </View>
            </>
          ) : null}
          <ButtonRow>
            <Button
              flex
              compact
              label={t("engage.sgSave")}
              loading={busy === "targets"}
              onPress={async () => {
                const targets: Partial<SugarTargets> = {};
                for (const r of TARGET_ROWS)
                  if (f[r.key]) targets[r.key] = Number(f[r.key]);
                if (await send("targets", { action: "targets", targets }))
                  setEdit(false);
              }}
            />
            <Button
              flex
              compact
              variant="ghost"
              label={t("engage.sgCancel")}
              onPress={() => setEdit(false)}
            />
          </ButtonRow>
        </>
      )}
    </Panel>
  );
}

function A1cCard({ v, busy, send }: Props) {
  const { t } = useLocale();
  const h = v.hba1c;
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [day, setDay] = useState(v.today);
  const n = Number(value);
  return (
    <Panel style={{ gap: spacing.sm }}>
      <Head
        icon="flask-outline"
        hue="lavender"
        title={t("engage.sgA1c")}
        hint={t("engage.sgA1cHint", { target: v.a1cTarget })}
      />
      <TagRow>
        <Tag
          label={
            h.last
              ? t("engage.sgA1cLast", {
                  value: h.last.value,
                  date: h.last.dayLabel,
                })
              : t("engage.sgA1cNone")
          }
          hue={
            h.last ? (h.last.value <= v.a1cTarget ? "mint" : "amber") : "teal"
          }
          icon="flask-outline"
        />
        {h.due ? (
          <Tag
            label={t("engage.sgA1cDue")}
            hue="amber"
            icon="notifications-outline"
          />
        ) : h.dueLabel ? (
          <Tag
            label={t("engage.sgA1cNext", { date: h.dueLabel })}
            hue="mint"
            icon="calendar-outline"
          />
        ) : null}
      </TagRow>
      {h.history.length > 1 ? (
        <Muted>
          {h.history
            .slice(1)
            .map((x) => `${x.value} % · ${x.dayLabel}`)
            .join("   ")}
        </Muted>
      ) : null}
      {open ? (
        <>
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Label>{t("engage.sgA1cValue")}</Label>
              <Field
                value={value}
                onChangeText={(x) => setValue(x.replace(/[^\d.]/g, ""))}
                keyboardType="decimal-pad"
                maxLength={4}
                placeholder="6.8"
                accessibilityLabel={t("engage.sgA1cValue")}
              />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Label>{t("engage.sgA1cDate")}</Label>
              <DateInput value={day} onChange={setDay} max={v.today} />
            </View>
          </View>
          <ButtonRow>
            <Button
              flex
              compact
              label={t("engage.sgSave")}
              disabled={!value || !Number.isFinite(n) || !day}
              loading={busy === "hba1c"}
              onPress={async () => {
                if (
                  await send("hba1c", {
                    action: "hba1c",
                    value: n,
                    takenOn: day,
                  })
                ) {
                  setOpen(false);
                  setValue("");
                }
              }}
            />
            <Button
              flex
              compact
              variant="ghost"
              label={t("engage.sgCancel")}
              onPress={() => setOpen(false)}
            />
          </ButtonRow>
        </>
      ) : (
        <LinkButton
          label={t("engage.sgA1cAdd")}
          onPress={() => setOpen(true)}
        />
      )}
    </Panel>
  );
}

function FootCard({ v, busy, send }: Props) {
  const { t, locale } = useLocale();
  const f = v.foot;
  return (
    <Panel style={{ gap: spacing.sm }}>
      <Head
        icon="footsteps-outline"
        hue="peach"
        title={t("engage.sgFoot")}
        hint={
          f.lastLabel ? t("engage.sgFootLast", { date: f.lastLabel }) : null
        }
      />
      {f.due || f.doneToday ? (
        <TagRow>
          {f.due ? (
            <Tag
              label={t("engage.sgFootDue")}
              hue="amber"
              icon="notifications-outline"
            />
          ) : null}
          {f.doneToday ? (
            <Tag
              label={t("engage.sgDone")}
              hue="mint"
              icon="checkmark-circle-outline"
            />
          ) : null}
        </TagRow>
      ) : null}
      {v.footSteps.map((s) => (
        <View
          key={s.key}
          style={{
            flexDirection: "row",
            gap: spacing.sm,
            alignItems: "flex-start",
          }}
        >
          <View
            style={{
              width: 6,
              height: 6,
              borderRadius: 3,
              marginTop: 7,
              backgroundColor: hues.peach.ink,
            }}
          />
          <Text style={[type.footnote, { color: colors.ink, flex: 1 }]}>
            {locale === "hi" ? s.textHi : s.text}
          </Text>
        </View>
      ))}
      <View style={{ gap: spacing.sm }}>
        <Button
          compact
          label={t("engage.sgFootOk")}
          loading={busy === "foot:ok"}
          onPress={() => void send("foot:ok", { action: "foot", result: "ok" })}
        />
        <Button
          compact
          variant="ghost"
          label={t("engage.sgFootConcern")}
          loading={busy === "foot:concern"}
          onPress={() =>
            void send("foot:concern", { action: "foot", result: "concern" })
          }
        />
      </View>
      {f.lastResult === "concern" ? (
        <Notice tone="amber">{t("engage.sgFootConcernHint")}</Notice>
      ) : null}
    </Panel>
  );
}

function EyeCard({ v, busy, send }: Props) {
  const { t } = useLocale();
  const e = v.eye;
  return (
    <Panel style={{ gap: spacing.sm }}>
      <Head
        icon="eye-outline"
        hue="sky"
        title={t("engage.sgEye")}
        hint={
          e.lastLabel
            ? t("engage.sgEyeLast", { date: e.lastLabel })
            : t("engage.sgEyeHint")
        }
      />
      {e.due ? (
        <TagRow>
          <Tag
            label={t("engage.sgEyeDue")}
            hue="amber"
            icon="notifications-outline"
          />
        </TagRow>
      ) : null}
      <Button
        compact
        variant="ghost"
        label={t("engage.sgEyeDone")}
        loading={busy === "eye"}
        onPress={() => void send("eye", { action: "eye" })}
      />
    </Panel>
  );
}

function SwapsCard({ v }: { v: SugarView }) {
  const { t, locale } = useLocale();
  const tones: Hue[] = [
    "mint",
    "teal",
    "amber",
    "peach",
    "sky",
    "lavender",
    "rose",
  ];
  return (
    <Panel style={{ gap: spacing.sm }}>
      <Head icon="nutrition-outline" hue="mint" title={t("engage.sgSwaps")} />
      {v.swaps.map((s, i) => (
        <View
          key={s.key}
          style={{
            flexDirection: "row",
            gap: spacing.sm,
            alignItems: "center",
            padding: spacing.sm,
            borderRadius: radius.md,
            backgroundColor: hues[tones[i % tones.length]!].soft,
          }}
        >
          <Text
            style={[
              type.caption,
              {
                width: 18,
                textAlign: "center",
                fontWeight: "700",
                color: hues[tones[i % tones.length]!].ink,
              },
            ]}
          >
            {i + 1}
          </Text>
          <Text style={[type.footnote, { color: colors.ink, flex: 1 }]}>
            {locale === "hi" ? s.textHi : s.text}
          </Text>
        </View>
      ))}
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
        icon="options-outline"
        hue="lavender"
        title={t("engage.sgSettings")}
      />
      <SettingRow icon="notifications-outline" hue="amber">
        <Text style={[type.headline, { color: colors.ink }]}>
          {t("engage.sgReminder")}
        </Text>
        <Muted>{t("engage.sgReminderHint")}</Muted>
      </SettingRow>
      <ChipRow
        options={[
          { value: OFF, label: t("engage.sgReminderOff"), disabled: saving },
          ...withValue(REMINDER_TIMES, p.reminderTime ?? "").map((x) => ({
            value: x,
            label: x,
            disabled: saving,
          })),
        ]}
        value={p.reminderTime ?? OFF}
        onChange={(x) =>
          void send("settings", {
            action: "settings",
            reminderTime: x === OFF ? null : x,
          })
        }
      />
      <SettingRow icon="people-outline" hue="peach">
        <ToggleRow
          label={t("engage.sgFamily")}
          hint={
            v.helpers.length
              ? `${t("engage.sgFamilyHint")} · ${v.helpers.map((h) => h.name).join(", ")}`
              : t("engage.sgNoFamily")
          }
          value={p.familyAlerts}
          disabled={saving || (!v.helpers.length && !p.familyAlerts)}
          onChange={(familyAlerts) =>
            void send("settings", { action: "settings", familyAlerts })
          }
        />
      </SettingRow>
      <SettingRow icon="heart-outline" hue="rose">
        <ToggleRow
          label={t("engage.sgShareNums")}
          hint={t("engage.sgShareNumsHint")}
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

function Footer({ busy, send }: Props) {
  const { t } = useLocale();
  return (
    <>
      <Notice tone="peach" icon="gift-outline">
        {t("engage.sgPointsHint")}
      </Notice>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}>
        <LinkButton
          label={t("engage.sgRecord")}
          onPress={() => router.push("/health")}
        />
        <LinkButton
          label={t("engage.sgPrintLog")}
          onPress={() =>
            openWebPage("/patient/sugar/log", t("engage.sgLogTitle"))
          }
        />
      </View>
      <Row>
        <IconTile icon="lock-closed-outline" hue="teal" size={32} />
        <View style={{ flex: 1 }}>
          <Muted>{t("engage.sgPrivate")}</Muted>
        </View>
      </Row>
      <Muted>{t("engage.sgNotAdvice")}</Muted>
      <LinkButton
        tone="muted"
        label={t("engage.sgStop")}
        disabled={busy === "stop"}
        onPress={() => void send("stop", { action: "stop" })}
      />
    </>
  );
}
