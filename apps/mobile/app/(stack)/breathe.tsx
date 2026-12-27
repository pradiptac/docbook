import { useState } from "react";
import { Linking, Text, View } from "react-native";
import { router, Stack } from "expo-router";
import type {
  BreatheAction,
  BreatheCondition,
  BreatheControlQ,
  BreatheFeel,
  BreatheInhaler,
  BreathePlanFields,
  BreatheRedFlag,
  BreatheTechniqueType,
  BreatheTrigger,
  BreatheView,
  BreatheZone,
} from "@docbook/api-client";
import type { MessageKey } from "@docbook/i18n";
import { peakRange, ZONE_STYLE } from "@/components/breathe";
import { IconTile } from "@/components/habits";
import { Tag, TagRow } from "@/components/home-plans";
import { daysBefore, Stat, StatGrid } from "@/components/older-care";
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
  ToggleRow,
} from "@/components/ui";
import { api } from "@/lib/api";
import { useLocale } from "@/lib/i18n/locale";
import { openWebPage } from "@/lib/routes";
import { colors, hues, spacing, type, onThemeChange } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const k = (s: string) => s as MessageKey;
const ZONES: BreatheZone[] = ["green", "amber", "red"];
const FEEL_ICON = {
  fine: "happy-outline",
  tight: "remove-circle-outline",
  bad: "sad-outline",
} as const;

const makeDOT = (): Record<string, { bg: string; border: string }> => ({
  green: { bg: hues.mint.ink, border: hues.mint.ink },
  amber: { bg: hues.amber.ink, border: hues.amber.ink },
  red: { bg: hues.rose.ink, border: hues.rose.ink },
  blank: { bg: colors.greySoft, border: colors.greySoft },
  open: { bg: "transparent", border: colors.border },
  before: { bg: "transparent", border: colors.greySoft },
});
let DOT = makeDOT();
onThemeChange(() => {
  DOT = makeDOT();
});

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

const toggle = <T,>(list: T[], x: T) =>
  list.includes(x) ? list.filter((y) => y !== x) : [...list, x];

/** Plan O4: the breathing companion: action plan, a daily check, inhaler technique and the monthly check. */
export default function BreatheScreen() {
  const { t, locale } = useLocale();
  const hi = locale === "hi";
  const handle = useErrorHandler();
  const data = useLoad<BreatheView>(() => api.getMyBreathe(), [], {
    fallback: "Could not load your breathing plan.",
  });
  const v = data.data;
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [dayFor, setDayFor] = useState<string | null>(null);

  async function send(key: string, body: BreatheAction) {
    setBusy(key);
    setError(null);
    try {
      data.setData(await api.updateMyBreathe(body));
      return true;
    } catch (e) {
      setError(handle(e, "Could not save. Please try again."));
      return false;
    } finally {
      setBusy(null);
    }
  }

  const plan = v?.plan;

  return (
    <ScrollScreen>
      <Stack.Screen
        options={{
          title: t("engage.breatheTitle"),
          headerTitle: t("engage.breatheTitle"),
        }}
      />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {v ? (
          <>
            <Muted>{t("engage.breatheIntro")}</Muted>
            <ErrorText>{error}</ErrorText>
            {!plan || editing ? (
              <SetupForm
                v={v}
                busy={busy === "setup"}
                onCancel={plan ? () => setEditing(false) : undefined}
                onSave={async (body) => {
                  if (await send("setup", { action: "setup", ...body }))
                    setEditing(false);
                }}
              />
            ) : plan.status === "ended" ? (
              <Panel style={{ gap: spacing.md }}>
                <Row>
                  <IconTile icon="ban-outline" hue="lavender" />
                  <Text style={[type.headline, { color: colors.ink, flex: 1 }]}>
                    {t("engage.breatheEnded")}
                  </Text>
                </Row>
                <Button
                  label={t("engage.breatheRestart")}
                  onPress={() => setEditing(true)}
                />
              </Panel>
            ) : (
              <>
                <TodayCard
                  key={`${dayFor ?? v.today}:${v.todayDay?.zone ?? ""}`}
                  v={v}
                  day={dayFor ?? v.today}
                  busy={busy === "day"}
                  onYesterday={() => setDayFor(daysBefore(v.today, 1))}
                  onCancelYesterday={() => setDayFor(null)}
                  onSave={async (body) => {
                    if (
                      await send("day", {
                        action: "day",
                        day: dayFor ?? v.today,
                        ...body,
                      })
                    )
                      setDayFor(null);
                  }}
                />
                <ActionPlan v={v} hi={hi} />
                <WeekCard v={v} />
                <Last14 v={v} />
                {v.technique && v.technique.types.length ? (
                  <Technique
                    v={v}
                    hi={hi}
                    busy={busy === "technique"}
                    onSave={(type, done) =>
                      void send("technique", {
                        action: "technique",
                        type,
                        done,
                      })
                    }
                  />
                ) : null}
                <ControlCheck
                  key={v.control?.month ?? "none"}
                  v={v}
                  busy={busy === "control"}
                  onSave={(answers) =>
                    send("control", { action: "control", answers })
                  }
                />
                {v.helpers.length ? (
                  <Panel style={{ gap: spacing.sm }}>
                    <ToggleRow
                      label={t("engage.breatheFamily")}
                      value={plan.redAlerts}
                      disabled={busy === "settings"}
                      onChange={(redAlerts) =>
                        void send("settings", {
                          action: "settings",
                          redAlerts,
                        })
                      }
                    />
                    <Muted>{t("engage.breatheFamilyHint")}</Muted>
                  </Panel>
                ) : null}
                <Notice tone="peach" icon="gift-outline">
                  {t("engage.breathePointsHint")}
                </Notice>
                <ButtonRow>
                  <Button
                    flex
                    compact
                    variant="ghost"
                    label={t("engage.breatheEdit")}
                    onPress={() => setEditing(true)}
                  />
                  <Button
                    flex
                    compact
                    variant="ghost"
                    label={t("engage.breatheCardLink")}
                    onPress={() =>
                      openWebPage(
                        "/patient/breathe/card",
                        t("engage.breatheCardTitle"),
                      )
                    }
                  />
                </ButtonRow>
                <LinkButton
                  tone="muted"
                  label={t("engage.breatheStop")}
                  disabled={busy === "end"}
                  onPress={() => void send("end", { action: "end" })}
                />
              </>
            )}
            <Muted>{t("engage.breatheNotAdvice")}</Muted>
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}

function SetupForm({
  v,
  busy,
  onCancel,
  onSave,
}: {
  v: BreatheView;
  busy: boolean;
  onCancel?: () => void;
  onSave: (body: BreathePlanFields) => void;
}) {
  const { t } = useLocale();
  const p = v.plan;
  const [condition, setCondition] = useState<BreatheCondition>(
    p?.condition ?? "asthma",
  );
  const [reliever, setReliever] = useState(p?.reliever ?? "");
  const [preventer, setPreventer] = useState(p?.preventer ?? "");
  const [dose, setDose] = useState(p?.preventerDose ?? "");
  const [inhalers, setInhalers] = useState<BreatheInhaler[]>(p?.inhalers ?? []);
  const [best, setBest] = useState(
    p?.bestPeakFlow ? String(p.bestPeakFlow) : "",
  );
  const [triggers, setTriggers] = useState<BreatheTrigger[]>(p?.triggers ?? []);
  const [amber, setAmber] = useState(p?.amberNote ?? "");
  const [red, setRed] = useState(p?.redNote ?? "");
  const [phone, setPhone] = useState(p?.doctorPhone ?? "");
  const ready = reliever.trim().length > 0 && inhalers.length > 0;
  return (
    <Panel style={{ gap: spacing.md }}>
      <Row>
        <IconTile icon="cloud-outline" hue="sky" />
        <View style={{ flex: 1, gap: 2 }}>
          <SectionTitle>{t("engage.breatheSetup")}</SectionTitle>
          <Muted>{t("engage.breatheSetupHint")}</Muted>
        </View>
      </Row>
      <Label>{t("engage.breatheCondition")}</Label>
      <Wrap>
        {v.conditions.map((c) => (
          <Chip
            key={c}
            label={t(k(`engage.breatheC${c}`))}
            selected={condition === c}
            onPress={() => setCondition(c)}
          />
        ))}
      </Wrap>
      <Label>{t("engage.breatheReliever")}</Label>
      <Wrap>
        {v.relievers.map((r) => (
          <Chip
            key={r}
            label={r}
            selected={reliever === r}
            onPress={() => setReliever(r)}
          />
        ))}
      </Wrap>
      <Field
        value={reliever}
        onChangeText={setReliever}
        maxLength={80}
        accessibilityLabel={t("engage.breatheReliever")}
      />
      <Label>{t("engage.breathePreventer")}</Label>
      <Wrap>
        {v.preventers.map((r) => (
          <Chip
            key={r}
            label={r}
            selected={preventer === r}
            onPress={() => setPreventer(preventer === r ? "" : r)}
          />
        ))}
      </Wrap>
      <Field
        value={preventer}
        onChangeText={setPreventer}
        maxLength={80}
        accessibilityLabel={t("engage.breathePreventer")}
      />
      <Label>{t("engage.breatheDose")}</Label>
      <Field
        value={dose}
        onChangeText={setDose}
        maxLength={80}
        accessibilityLabel={t("engage.breatheDose")}
      />
      <Label>{t("engage.breatheInhaler")}</Label>
      <Wrap>
        {v.inhalers.map((i) => (
          <Chip
            key={i}
            label={t(k(`engage.breatheI${i}`))}
            selected={inhalers.includes(i)}
            onPress={() => setInhalers((l) => toggle(l, i))}
          />
        ))}
      </Wrap>
      <Label>{t("engage.breatheBest")}</Label>
      <Field
        keyboardType="number-pad"
        value={best}
        onChangeText={setBest}
        maxLength={3}
        accessibilityLabel={t("engage.breatheBest")}
      />
      <Muted>{t("engage.breatheBestHint")}</Muted>
      <Label>{t("engage.breatheKnown")}</Label>
      <Wrap>
        {v.triggers.map((x) => (
          <Chip
            key={x}
            label={t(k(`engage.breatheT${x}`))}
            selected={triggers.includes(x)}
            onPress={() => setTriggers((l) => toggle(l, x))}
          />
        ))}
      </Wrap>
      <Label>{t("engage.breatheAmberNote")}</Label>
      <Field
        value={amber}
        onChangeText={setAmber}
        maxLength={300}
        multiline
        accessibilityLabel={t("engage.breatheAmberNote")}
      />
      <Label>{t("engage.breatheRedNote")}</Label>
      <Field
        value={red}
        onChangeText={setRed}
        maxLength={300}
        multiline
        accessibilityLabel={t("engage.breatheRedNote")}
      />
      <Label>{t("engage.breatheDoctorPhone")}</Label>
      <Field
        keyboardType="phone-pad"
        value={phone}
        onChangeText={setPhone}
        maxLength={20}
        accessibilityLabel={t("engage.breatheDoctorPhone")}
      />
      <Button
        label={t("engage.breatheSave")}
        disabled={!ready}
        loading={busy}
        onPress={() =>
          onSave({
            condition,
            reliever: reliever.trim(),
            preventer: preventer.trim(),
            preventerDose: dose.trim(),
            inhalers,
            bestPeakFlow: best ? Number(best) : null,
            triggers,
            amberNote: amber.trim(),
            redNote: red.trim(),
            doctorPhone: phone.trim(),
          })
        }
      />
      {onCancel ? (
        <LinkButton
          tone="muted"
          label={t("engage.quitCancel")}
          onPress={onCancel}
        />
      ) : null}
    </Panel>
  );
}

function TodayCard({
  v,
  day,
  busy,
  onYesterday,
  onCancelYesterday,
  onSave,
}: {
  v: BreatheView;
  day: string;
  busy: boolean;
  onYesterday: () => void;
  onCancelYesterday: () => void;
  onSave: (body: {
    feel: BreatheFeel;
    relieverPuffs: number;
    nightWaking: boolean;
    peakFlow: number | null;
    redFlags: BreatheRedFlag[];
    triggers: BreatheTrigger[];
    note: string;
  }) => void;
}) {
  const { t } = useLocale();
  const forYesterday = day !== v.today;
  const d = forYesterday ? null : v.todayDay;
  const [changing, setChanging] = useState(false);
  const [feel, setFeel] = useState<BreatheFeel | null>(d?.feel ?? null);
  const [puffs, setPuffs] = useState(d ? String(d.relieverPuffs) : "0");
  const [night, setNight] = useState(d?.nightWaking ?? false);
  const [peak, setPeak] = useState(d?.peakFlow ? String(d.peakFlow) : "");
  const [flags, setFlags] = useState<BreatheRedFlag[]>(d?.redFlags ?? []);
  const [triggers, setTriggers] = useState<BreatheTrigger[]>(d?.triggers ?? []);
  const [note, setNote] = useState(d?.note ?? "");

  if (d && !changing) {
    const Z = ZONE_STYLE[d.zone];
    return (
      <Panel
        style={{
          gap: spacing.sm,
          borderColor: hues[Z.hue].ink,
          borderWidth: 1,
        }}
      >
        <Row>
          <IconTile icon={Z.icon} hue={Z.hue} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[type.headline, { color: hues[Z.hue].ink }]}>
              {t(Z.key)}
            </Text>
            <Muted>{t(Z.done)}</Muted>
          </View>
        </Row>
        {d.zone === "red" ? (
          <Button
            variant="danger"
            label={`${t("engage.breatheZred")} · ${v.emergency.number}`}
            onPress={() => void Linking.openURL(`tel:${v.emergency.tel}`)}
          />
        ) : null}
        {d.zone !== "green" && v.plan?.doctorPhone ? (
          <Button
            variant="ghost"
            compact
            label={t("engage.breatheCallDoctor")}
            onPress={() => void Linking.openURL(`tel:${v.plan!.doctorPhone}`)}
          />
        ) : null}
        <LinkButton
          label={t("engage.breatheChange")}
          onPress={() => setChanging(true)}
        />
        {v.yesterdayOpen ? (
          <LinkButton
            label={t("engage.breatheYesterdayAdd")}
            onPress={onYesterday}
          />
        ) : null}
      </Panel>
    );
  }

  const n = Number(puffs) || 0;
  return (
    <Panel style={{ gap: spacing.sm }}>
      <Row>
        <IconTile icon="pulse-outline" hue="sky" />
        <View style={{ flex: 1, gap: 2 }}>
          <SectionTitle>{t("engage.breatheToday")}</SectionTitle>
          {forYesterday ? (
            <Muted>{t("engage.breatheForYesterday")}</Muted>
          ) : null}
        </View>
      </Row>
      {!forYesterday && !d && v.yesterdayOpen ? (
        <Notice tone="sky" icon="calendar-outline">
          {t("engage.breatheYesterday")}
        </Notice>
      ) : null}
      <Wrap>
        {v.feels.map((f) => (
          <Chip
            key={f}
            label={t(k(`engage.breatheF${f}`))}
            selected={feel === f}
            onPress={() => setFeel(f)}
          />
        ))}
      </Wrap>
      <Label>{t("engage.breathePuffs")}</Label>
      <View
        style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center" }}
      >
        <Button
          compact
          variant="ghost"
          label="−"
          disabled={n <= 0}
          onPress={() => setPuffs(String(Math.max(0, n - 1)))}
        />
        <Text
          style={[
            type.title,
            { color: colors.ink, minWidth: 40, textAlign: "center" },
          ]}
          accessibilityLabel={`${t("engage.breathePuffs")}: ${n}`}
        >
          {n}
        </Text>
        <Button
          compact
          variant="ghost"
          label="+"
          disabled={n >= 40}
          onPress={() => setPuffs(String(Math.min(40, n + 1)))}
        />
      </View>
      <ToggleRow
        label={t("engage.breatheNight")}
        value={night}
        onChange={setNight}
      />
      <Label>{t("engage.breathePeak")}</Label>
      <Field
        keyboardType="number-pad"
        value={peak}
        onChangeText={setPeak}
        maxLength={3}
        accessibilityLabel={t("engage.breathePeak")}
      />
      <Label>{t("engage.breatheFlags")}</Label>
      <Wrap>
        {v.redFlags.map((f) => (
          <Chip
            key={f}
            label={t(k(`engage.breatheR${f}`))}
            selected={flags.includes(f)}
            onPress={() => setFlags((l) => toggle(l, f))}
          />
        ))}
      </Wrap>
      {flags.length ? (
        <Button
          variant="danger"
          label={`${t("engage.breatheZred")} · ${v.emergency.number}`}
          onPress={() => void Linking.openURL(`tel:${v.emergency.tel}`)}
        />
      ) : null}
      <Label>{t("engage.breatheWhat")}</Label>
      <Wrap>
        {v.triggers.map((x) => (
          <Chip
            key={x}
            label={t(k(`engage.breatheT${x}`))}
            selected={triggers.includes(x)}
            onPress={() => setTriggers((l) => toggle(l, x))}
          />
        ))}
      </Wrap>
      <Label>{t("engage.breatheNote")}</Label>
      <Field
        value={note}
        onChangeText={setNote}
        maxLength={300}
        accessibilityLabel={t("engage.breatheNote")}
      />
      <Button
        label={t("engage.breatheSave")}
        disabled={!feel}
        loading={busy}
        onPress={() =>
          feel &&
          onSave({
            feel,
            relieverPuffs: n,
            nightWaking: night,
            peakFlow: peak ? Number(peak) : null,
            redFlags: flags,
            triggers,
            note: note.trim(),
          })
        }
      />
      {forYesterday || d ? (
        <LinkButton
          tone="muted"
          label={t("engage.quitCancel")}
          onPress={() => {
            setChanging(false);
            if (forYesterday) onCancelYesterday();
          }}
        />
      ) : null}
    </Panel>
  );
}

function ActionPlan({ v, hi }: { v: BreatheView; hi: boolean }) {
  const { t } = useLocale();
  const p = v.plan!;
  return (
    <>
      <SectionTitle>{t("engage.breathePlanTitle")}</SectionTitle>
      <Panel style={{ gap: spacing.sm }}>
        <Row>
          <IconTile icon="medkit-outline" hue="sky" size={36} />
          <View style={{ flex: 1, gap: 2 }}>
            <Muted>{t("engage.breatheCardReliever")}</Muted>
            <Text style={[type.headline, { color: colors.ink }]}>
              {p.reliever}
            </Text>
          </View>
        </Row>
        {p.preventer ? (
          <Row>
            <IconTile icon="shield-checkmark-outline" hue="mint" size={36} />
            <View style={{ flex: 1, gap: 2 }}>
              <Muted>{t("engage.breatheCardPreventer")}</Muted>
              <Text style={[type.headline, { color: colors.ink }]}>
                {p.preventer}
              </Text>
              {p.preventerDose ? <Muted>{p.preventerDose}</Muted> : null}
            </View>
          </Row>
        ) : null}
      </Panel>
      {ZONES.map((zone) => {
        const Z = ZONE_STYLE[zone];
        const text = v.zoneText[zone];
        const range = peakRange(zone, p.bestPeakFlow, p.peakZones);
        const doctorNote =
          zone === "amber" ? p.amberNote : zone === "red" ? p.redNote : null;
        return (
          <Panel
            key={zone}
            style={{
              gap: spacing.sm,
              borderColor: hues[Z.hue].ink,
              borderWidth: 1,
            }}
          >
            <Row>
              <IconTile icon={Z.icon} hue={Z.hue} size={36} />
              <Text
                style={[type.headline, { color: hues[Z.hue].ink, flex: 1 }]}
              >
                {t(Z.key)}
              </Text>
            </Row>
            {range ? (
              <TagRow>
                <Tag
                  label={`${range} L/min`}
                  hue={Z.hue}
                  icon="speedometer-outline"
                />
              </TagRow>
            ) : null}
            <Muted>{hi ? text.meansHi : text.means}</Muted>
            {(hi ? text.stepsHi : text.steps).map((s, i) => (
              <Text key={s} style={[type.body, { color: colors.ink }]}>
                {`${i + 1}. ${s}`}
              </Text>
            ))}
            {doctorNote ? (
              <Notice tone="grey" icon="person-outline">
                {`${t("engage.breatheDoctorSays")}: ${doctorNote}`}
              </Notice>
            ) : null}
            {zone === "red" ? (
              <Button
                variant="danger"
                compact
                label={`${t("engage.breatheZred")} · ${v.emergency.number}`}
                onPress={() => void Linking.openURL(`tel:${v.emergency.tel}`)}
              />
            ) : null}
          </Panel>
        );
      })}
      {p.doctorPhone ? (
        <Button
          variant="ghost"
          compact
          label={`${t("engage.breatheCallDoctor")} · ${p.doctorPhone}`}
          onPress={() => void Linking.openURL(`tel:${p.doctorPhone}`)}
        />
      ) : null}
      <LinkButton
        label={t("engage.breatheEmergencyHint")}
        onPress={() => router.push("/emergency-card")}
      />
    </>
  );
}

function WeekCard({ v }: { v: BreatheView }) {
  const { t } = useLocale();
  const w = v.week;
  if (!w) return null;
  return (
    <>
      <SectionTitle>{t("engage.breatheWeek")}</SectionTitle>
      <StatGrid>
        <Stat
          icon="checkmark-circle-outline"
          hue="mint"
          value={w.green}
          label={t("engage.breatheWeekGreen")}
        />
        <Stat
          icon="medkit-outline"
          hue="amber"
          value={w.relieverDays}
          label={t("engage.breatheWeekReliever")}
        />
        <Stat
          icon="cloud-outline"
          hue="sky"
          value={w.relieverPuffs}
          label={t("engage.breatheWeekPuffs")}
        />
        <Stat
          icon="moon-outline"
          hue="lavender"
          value={w.nights}
          label={t("engage.breatheWeekNights")}
        />
      </StatGrid>
      {v.reviewHint ? (
        <Notice tone="amber">
          {t("engage.breatheReview", { count: w.relieverDays })}
        </Notice>
      ) : null}
    </>
  );
}

function Last14({ v }: { v: BreatheView }) {
  const { t } = useLocale();
  return (
    <Panel style={{ gap: spacing.sm }}>
      <SectionTitle>{t("engage.quitLast14")}</SectionTitle>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {v.last14.map((d) => {
          const c = DOT[d.state] ?? DOT.open!;
          return (
            <View
              key={d.day}
              style={{ alignItems: "center", gap: 2, width: 38 }}
              accessibilityLabel={`${d.label}: ${
                d.state in ZONE_STYLE
                  ? t(ZONE_STYLE[d.state as BreatheZone].key)
                  : t("engage.breatheNotNoted")
              }`}
            >
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  backgroundColor: c.bg,
                  borderWidth: 2,
                  borderColor: c.border,
                }}
              />
              <Text style={{ fontSize: 10, color: colors.muted }}>
                {d.label.slice(0, 5)}
              </Text>
            </View>
          );
        })}
      </View>
      <TagRow>
        {ZONES.map((z) => (
          <Tag
            key={z}
            label={t(ZONE_STYLE[z].key).split(":")[0]!}
            hue={ZONE_STYLE[z].hue}
            icon={ZONE_STYLE[z].icon}
          />
        ))}
      </TagRow>
      {v.topTriggers.length ? (
        <Muted>
          {`${t("engage.breatheTopTriggers")}: ${v.topTriggers
            .map((x) => t(k(`engage.breatheT${x.key}`)))
            .join(", ")}`}
        </Muted>
      ) : null}
    </Panel>
  );
}

function Technique({
  v,
  hi,
  busy,
  onSave,
}: {
  v: BreatheView;
  hi: boolean;
  busy: boolean;
  onSave: (type: BreatheTechniqueType, done: string[]) => void;
}) {
  const { t } = useLocale();
  const tq = v.technique!;
  const [type_, setType] = useState<BreatheTechniqueType>(tq.types[0]!);
  const [done, setDone] = useState<string[]>([]);
  const guide = tq.guides.find((g) => g.type === type_);
  return (
    <Panel style={{ gap: spacing.sm }}>
      <Row>
        <IconTile icon="list-outline" hue="teal" />
        <View style={{ flex: 1, gap: 2 }}>
          <SectionTitle>{t("engage.breatheTechnique")}</SectionTitle>
          <Muted>
            {tq.lastLabel
              ? `${t("engage.breatheTechniqueLast", { date: tq.lastLabel })} · ${
                  tq.lastMissed.length
                    ? t("engage.breatheTechniqueMissed", {
                        count: tq.lastMissed.length,
                      })
                    : t("engage.breatheTechniqueAll")
                }`
              : t("engage.breatheTechniqueHint")}
          </Muted>
        </View>
      </Row>
      {tq.due ? (
        <Notice tone="teal" icon="time-outline">
          {t("engage.breatheTechniqueDue")}
        </Notice>
      ) : null}
      {tq.types.length > 1 ? (
        <Wrap>
          {tq.types.map((x) => (
            <Chip
              key={x}
              label={t(k(`engage.breatheI${x}`))}
              selected={type_ === x}
              onPress={() => {
                setType(x);
                setDone([]);
              }}
            />
          ))}
        </Wrap>
      ) : null}
      {guide?.steps.map((s, i) => (
        <Chip
          key={s.key}
          label={`${i + 1}. ${hi ? s.textHi : s.text}`}
          selected={done.includes(s.key)}
          onPress={() => setDone((l) => toggle(l, s.key))}
        />
      ))}
      <Button
        variant="ghost"
        label={t("engage.breatheTechniqueSave")}
        loading={busy}
        onPress={() => {
          onSave(type_, done);
          setDone([]);
        }}
      />
    </Panel>
  );
}

const LEVEL_HUE = { well: "mint", partly: "amber", poor: "rose" } as const;

function ControlCheck({
  v,
  busy,
  onSave,
}: {
  v: BreatheView;
  busy: boolean;
  onSave: (answers: Record<BreatheControlQ, boolean>) => Promise<boolean>;
}) {
  const { t } = useLocale();
  const [again, setAgain] = useState(false);
  const [answers, setAnswers] = useState<
    Partial<Record<BreatheControlQ, boolean>>
  >(v.control?.answers ?? {});
  const c = v.control;
  if (c && !again) {
    const hue = LEVEL_HUE[c.level];
    return (
      <Panel style={{ gap: spacing.sm }}>
        <Row>
          <IconTile icon="clipboard-outline" hue={hue} />
          <View style={{ flex: 1, gap: 2 }}>
            <Muted>{t("engage.breatheControl")}</Muted>
            <Text style={[type.headline, { color: hues[hue].ink }]}>
              {t(k(`engage.breatheL${c.level}`))}
            </Text>
            <Muted>{t(k(`engage.breatheL${c.level}Hint`))}</Muted>
          </View>
        </Row>
        <LinkButton
          label={t("engage.breatheControlAgain")}
          onPress={() => setAgain(true)}
        />
      </Panel>
    );
  }
  const ready = v.controlQs.every((q) => answers[q] != null);
  return (
    <Panel style={{ gap: spacing.sm }}>
      <Row>
        <IconTile icon="clipboard-outline" hue="lavender" />
        <View style={{ flex: 1, gap: 2 }}>
          <SectionTitle>{t("engage.breatheControl")}</SectionTitle>
          <Muted>{t("engage.breatheControlHint")}</Muted>
        </View>
      </Row>
      {v.controlQs.map((q) => (
        <View key={q} style={{ gap: 6 }}>
          <Label>{t(k(`engage.breatheQ${q}`))}</Label>
          <Wrap>
            <Chip
              label={t("engage.breatheYes")}
              selected={answers[q] === true}
              onPress={() => setAnswers((a) => ({ ...a, [q]: true }))}
            />
            <Chip
              label={t("engage.breatheNo")}
              selected={answers[q] === false}
              onPress={() => setAnswers((a) => ({ ...a, [q]: false }))}
            />
          </Wrap>
        </View>
      ))}
      <Button
        label={t("engage.breatheControlSave")}
        disabled={!ready}
        loading={busy}
        onPress={async () => {
          if (await onSave(answers as Record<BreatheControlQ, boolean>))
            setAgain(false);
        }}
      />
    </Panel>
  );
}
