import { useEffect, useState } from "react";
import { Linking, Text, View } from "react-native";
import { router, Stack } from "expo-router";
import type {
  FallHurt,
  FallPlace,
  FallsAction,
  FallsView,
  SafetyAnswer,
} from "@docbook/api-client";
import { IconTile } from "@/components/habits";
import { Tag, TagRow } from "@/components/home-plans";
import { daysBefore, dmy, Stat, StatGrid } from "@/components/older-care";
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
  ToggleRow,
} from "@/components/ui";
import { api } from "@/lib/api";
import { useLocale, useT } from "@/lib/i18n/locale";
import { colors, spacing, type, type Hue } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

type Key = Parameters<ReturnType<typeof useT>>[0];

const HURT_HUE: Record<FallHurt, Hue> = {
  none: "mint",
  minor: "amber",
  care: "rose",
};

const ANSWERS: { value: SafetyAnswer; key: Key }[] = [
  { value: "yes", key: "engage.fallsYes" },
  { value: "no", key: "engage.fallsNo" },
  { value: "na", key: "engage.fallsNa" },
];

/** Plan M4: note a fall, go through the home safety checklist and take the yearly fall-risk check. */
export default function FallsScreen() {
  const t = useT();
  const { locale } = useLocale();
  const hi = locale === "hi";
  const handle = useErrorHandler();
  const data = useLoad<FallsView>(() => api.getMyFalls(), [], {
    fallback: "Could not load falls and home safety.",
  });
  const v = data.data;
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  // Note a fall.
  const [logOpen, setLogOpen] = useState(false);
  const [day, setDay] = useState<string | null>(null);
  const [place, setPlace] = useState<FallPlace | null>(null);
  const [hurt, setHurt] = useState<FallHurt>("none");
  const [gotUp, setGotUp] = useState(true);
  const [note, setNote] = useState("");
  // Checklist and risk check.
  const [answers, setAnswers] = useState<Record<string, SafetyAnswer>>({});
  const [riskOpen, setRiskOpen] = useState(false);
  const [yes, setYes] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (v) setAnswers(v.safety.answers);
  }, [v]);

  async function act(key: string, body: FallsAction, done?: () => void) {
    setBusy(key);
    setError(null);
    setSaved(null);
    try {
      data.setData(await api.updateMyFalls(body));
      done?.();
    } catch (e) {
      setError(handle(e, "Could not save. Please try again."));
    } finally {
      setBusy(null);
    }
  }

  const days = v
    ? Array.from({ length: 7 }, (_, i) => daysBefore(v.today, i))
    : [];
  const safetyChanged =
    v && JSON.stringify(answers) !== JSON.stringify(v.safety.answers);

  return (
    <ScrollScreen>
      <Stack.Screen
        options={{
          title: t("engage.fallsTitle"),
          headerTitle: t("engage.fallsTitle"),
        }}
      />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {v ? (
          <>
            <Muted>{t("engage.fallsIntro")}</Muted>
            <ErrorText>{error}</ErrorText>
            {saved ? <Notice tone="mint">{saved}</Notice> : null}

            {/* Note a fall */}
            <Panel style={{ gap: spacing.md }}>
              <View
                style={{
                  flexDirection: "row",
                  gap: spacing.md,
                  alignItems: "center",
                }}
              >
                <IconTile icon="walk-outline" hue="peach" />
                <View style={{ flex: 1, gap: 2 }}>
                  <SectionTitle>{t("engage.fallsLog")}</SectionTitle>
                  <Muted>{t("engage.fallsLogHint")}</Muted>
                </View>
              </View>
              {!logOpen ? (
                <Button
                  label={t("engage.fallsFromCheckin")}
                  onPress={() => {
                    setDay(v.today);
                    setLogOpen(true);
                  }}
                />
              ) : (
                <View style={{ gap: spacing.sm }}>
                  <Notice tone="red">{t("engage.fallsUrgent")}</Notice>
                  <Button
                    label="Call 108"
                    variant="danger"
                    compact
                    onPress={() => void Linking.openURL("tel:108")}
                  />
                  <Label>{t("engage.fallsWhen")}</Label>
                  <ChipWrap>
                    {days.map((d) => (
                      <Chip
                        key={d}
                        label={dmy(d)}
                        selected={day === d}
                        onPress={() => setDay(d)}
                      />
                    ))}
                  </ChipWrap>
                  <Label>{t("engage.fallsWhere")}</Label>
                  <ChipWrap>
                    {v.places.map((p) => (
                      <Chip
                        key={p.key}
                        label={t(`engage.fallsP${p.key}` as Key)}
                        selected={place === p.key}
                        onPress={() => setPlace(p.key)}
                      />
                    ))}
                  </ChipWrap>
                  <Label>{t("engage.fallsHurt")}</Label>
                  <ChipWrap>
                    {v.hurts.map((h) => (
                      <Chip
                        key={h.key}
                        label={t(`engage.fallsH${h.key}` as Key)}
                        selected={hurt === h.key}
                        onPress={() => setHurt(h.key)}
                      />
                    ))}
                  </ChipWrap>
                  <ToggleRow
                    label={t("engage.fallsGotUp")}
                    value={gotUp}
                    onChange={setGotUp}
                  />
                  <Field
                    placeholder={t("engage.fallsNote")}
                    value={note}
                    onChangeText={setNote}
                    maxLength={300}
                    multiline
                  />
                  <Muted>{t("engage.fallsWhoTold")}</Muted>
                  <View style={{ flexDirection: "row", gap: spacing.sm }}>
                    <Button
                      flex
                      label={t("engage.fallsSave")}
                      disabled={!place}
                      loading={busy === "fall"}
                      onPress={() =>
                        void act(
                          "fall",
                          {
                            action: "fall",
                            fall: {
                              day: day ?? v.today,
                              place: place!,
                              hurt,
                              gotUp,
                              note: note.trim() || undefined,
                            },
                          },
                          () => {
                            setLogOpen(false);
                            setPlace(null);
                            setHurt("none");
                            setGotUp(true);
                            setNote("");
                          },
                        )
                      }
                    />
                    <Button
                      flex
                      variant="ghost"
                      label={t("engage.fallsCancel")}
                      onPress={() => setLogOpen(false)}
                    />
                  </View>
                </View>
              )}
            </Panel>

            {/* Falls noted */}
            <Panel style={{ gap: spacing.sm }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: spacing.sm,
                }}
              >
                <SectionTitle>{t("engage.fallsList")}</SectionTitle>
                {v.falls.length ? (
                  <Tag
                    label={t("engage.fallsYear", { count: v.fallsYear })}
                    hue={v.fallsYear ? "peach" : "mint"}
                  />
                ) : null}
              </View>
              {v.falls.length ? (
                v.falls.slice(0, 10).map((f) => (
                  <View
                    key={f.id}
                    style={{
                      flexDirection: "row",
                      gap: spacing.sm,
                      paddingVertical: 6,
                      borderTopWidth: 1,
                      borderTopColor: colors.border,
                    }}
                  >
                    <IconTile
                      icon="walk-outline"
                      hue={HURT_HUE[f.hurt]}
                      size={32}
                    />
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={[type.headline, { color: colors.ink }]}>
                        {f.dayLabel}
                        {f.timeLabel ? ` · ${f.timeLabel}` : ""} ·{" "}
                        {t(`engage.fallsP${f.place}` as Key)}
                      </Text>
                      <TagRow>
                        <Tag
                          label={t(`engage.fallsH${f.hurt}` as Key)}
                          hue={HURT_HUE[f.hurt]}
                        />
                        {!f.gotUp ? (
                          <Tag label={t("engage.fallsStuck")} hue="rose" />
                        ) : null}
                      </TagRow>
                      {f.note ? <Muted>{f.note}</Muted> : null}
                      {f.byName ? (
                        <Text style={[type.caption, { color: colors.muted }]}>
                          {t("engage.fallsBy", { name: f.byName })}
                        </Text>
                      ) : null}
                    </View>
                    {f.byMe ? (
                      <LinkButton
                        label={t("engage.fallsRemove")}
                        tone="muted"
                        disabled={busy === f.id}
                        onPress={() =>
                          void act(f.id, { action: "removeFall", fallId: f.id })
                        }
                      />
                    ) : null}
                  </View>
                ))
              ) : (
                <Muted>{t("engage.fallsNoneYet")}</Muted>
              )}
            </Panel>

            {/* Home safety */}
            <StatGrid>
              <Stat
                icon="home-outline"
                hue="teal"
                label={t("engage.fallsSafetyCount", {
                  safe: v.safety.safe,
                  of: v.safety.of,
                })}
              />
              <Stat
                icon="construct-outline"
                hue="amber"
                label={t("engage.fallsToFix", { count: v.safety.toFix.length })}
              />
            </StatGrid>
            <Panel style={{ gap: spacing.md }}>
              <View style={{ gap: 2 }}>
                <SectionTitle>{t("engage.fallsSafety")}</SectionTitle>
                <Muted>{t("engage.fallsSafetyHint")}</Muted>
                {v.safety.updatedLabel ? (
                  <Text style={[type.caption, { color: colors.muted }]}>
                    {t("engage.fallsSaved")} {v.safety.updatedLabel}
                  </Text>
                ) : null}
              </View>
              {v.rooms.map((room) => (
                <View key={room.key} style={{ gap: spacing.sm }}>
                  <Label>
                    {hi && room.labelHi ? room.labelHi : room.label}
                  </Label>
                  {v.items
                    .filter((i) => i.room === room.key)
                    .map((i) => (
                      <View key={i.key} style={{ gap: 6 }}>
                        <Text style={[type.body, { color: colors.ink }]}>
                          {hi && i.textHi ? i.textHi : i.text}
                        </Text>
                        <ChipWrap>
                          {ANSWERS.map((a) => (
                            <Chip
                              key={a.value}
                              label={t(a.key)}
                              selected={answers[i.key] === a.value}
                              onPress={() =>
                                setAnswers((s) => ({ ...s, [i.key]: a.value }))
                              }
                            />
                          ))}
                        </ChipWrap>
                      </View>
                    ))}
                </View>
              ))}
              <Button
                label={t("engage.fallsSaveList")}
                disabled={!safetyChanged}
                loading={busy === "safety"}
                onPress={() =>
                  void act("safety", { action: "safety", answers }, () =>
                    setSaved(t("engage.fallsSaved")),
                  )
                }
              />
            </Panel>

            {/* Fall-risk check */}
            <Panel style={{ gap: spacing.md }}>
              <View
                style={{
                  flexDirection: "row",
                  gap: spacing.md,
                  alignItems: "center",
                }}
              >
                <IconTile icon="speedometer-outline" hue="amber" />
                <View style={{ flex: 1, gap: 2 }}>
                  <SectionTitle>{t("engage.fallsRisk")}</SectionTitle>
                  <Muted>{t("engage.fallsRiskHint")}</Muted>
                </View>
              </View>
              {v.risk.due ? (
                <TagRow>
                  <Tag
                    label={t("engage.fallsRiskDue")}
                    hue="amber"
                    icon="time-outline"
                  />
                </TagRow>
              ) : null}
              {v.risk.last ? (
                <View style={{ gap: 6 }}>
                  <Text style={[type.headline, { color: colors.ink }]}>
                    {t("engage.fallsRiskLast", {
                      date: v.risk.last.dayLabel,
                      score: v.risk.last.score,
                    })}
                  </Text>
                  <Notice tone={v.risk.last.atRisk ? "amber" : "mint"}>
                    {v.risk.last.atRisk
                      ? t("engage.fallsRiskHigh")
                      : t("engage.fallsRiskLow")}
                  </Notice>
                  {!v.risk.due && v.risk.nextLabel ? (
                    <Muted>
                      {t("engage.fallsRiskNext", { date: v.risk.nextLabel })}
                    </Muted>
                  ) : null}
                </View>
              ) : null}
              {!riskOpen ? (
                <Button
                  label={t("engage.fallsRiskStart")}
                  variant={v.risk.due ? "primary" : "ghost"}
                  onPress={() => {
                    setYes({});
                    setRiskOpen(true);
                  }}
                />
              ) : (
                <View style={{ gap: spacing.md }}>
                  {v.questions.map((q, n) => (
                    <View key={q.key} style={{ gap: 6 }}>
                      <Text style={[type.body, { color: colors.ink }]}>
                        {n + 1}. {hi && q.textHi ? q.textHi : q.text}
                      </Text>
                      <ChipWrap>
                        <Chip
                          label={t("engage.fallsYes")}
                          selected={yes[q.key] === true}
                          onPress={() =>
                            setYes((s) => ({ ...s, [q.key]: true }))
                          }
                        />
                        <Chip
                          label={t("engage.fallsAnswerNo")}
                          selected={yes[q.key] === false}
                          onPress={() =>
                            setYes((s) => ({ ...s, [q.key]: false }))
                          }
                        />
                      </ChipWrap>
                    </View>
                  ))}
                  <Button
                    label={t("engage.fallsRiskSubmit")}
                    disabled={Object.keys(yes).length < v.questions.length}
                    loading={busy === "risk"}
                    onPress={() =>
                      void act(
                        "risk",
                        {
                          action: "risk",
                          yes: Object.keys(yes).filter((k) => yes[k]),
                        },
                        () => setRiskOpen(false),
                      )
                    }
                  />
                  <LinkButton
                    label={t("engage.fallsCancel")}
                    tone="muted"
                    onPress={() => setRiskOpen(false)}
                  />
                </View>
              )}
            </Panel>

            {/* Balance exercises */}
            {v.balance.suggest ? (
              <Panel style={{ gap: spacing.sm }}>
                <View
                  style={{
                    flexDirection: "row",
                    gap: spacing.md,
                    alignItems: "center",
                  }}
                >
                  <IconTile icon="body-outline" hue="teal" />
                  <View style={{ flex: 1, gap: 2 }}>
                    <SectionTitle>{t("engage.fallsBalance")}</SectionTitle>
                    <Muted>{t("engage.fallsBalanceHint")}</Muted>
                  </View>
                </View>
                {v.balance.exercises.map((e, n) => (
                  <Text key={e.key} style={[type.body, { color: colors.ink }]}>
                    {n + 1}. {hi && e.titleHi ? e.titleHi : e.title}
                  </Text>
                ))}
                <Button
                  variant="ghost"
                  label={
                    v.balance.hasPlan
                      ? t("engage.fallsBalanceOpen")
                      : t("engage.fallsBook")
                  }
                  onPress={() =>
                    router.push(
                      v.balance.hasPlan ? "/exercises" : "/(app)/search",
                    )
                  }
                />
              </Panel>
            ) : null}
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}

function ChipWrap({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {children}
    </View>
  );
}
