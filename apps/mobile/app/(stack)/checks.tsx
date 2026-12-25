import { useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { Stack } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type {
  HealthCheckResultView,
  HealthCheckView,
  HealthChecksView,
  HealthTone,
} from "@docbook/api-client";
import { IconTile, useContentLang } from "@/components/habits";
import {
  Button,
  ButtonRow,
  ErrorText,
  Field,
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
import { formatCalendarDate } from "@/lib/format";
import { openDocbookHref } from "@/lib/routes";
import { colors, hues, spacing, type, type Hue } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

type IconName = keyof typeof Ionicons.glyphMap;

const KIND: Record<string, { icon: IconName; hue: Hue }> = {
  idrs: { icon: "water-outline", hue: "sky" },
  phq9: { icon: "partly-sunny-outline", hue: "lavender" },
  gad7: { icon: "leaf-outline", hue: "mint" },
};

/** Fine, keep an eye, talk to a doctor, act soon. */
const TONE: Hue[] = ["mint", "amber", "peach", "rose"];

const day = (ymd: string) => formatCalendarDate(ymd, { weekday: false });

function LevelPill({ label, tone }: { label: string; tone: HealthTone }) {
  const h = hues[TONE[tone]!];
  return (
    <View
      style={{
        alignSelf: "flex-start",
        backgroundColor: h.soft,
        borderRadius: 999,
        paddingHorizontal: 12,
        paddingVertical: 4,
      }}
    >
      <Text style={[type.caption, { color: h.ink, fontWeight: "600" }]}>
        {label}
      </Text>
    </View>
  );
}

/** Tele-MANAS, shown the moment the self-harm question is answered yes. */
function Helpline({ helpline }: { helpline: HealthChecksView["helpline"] }) {
  return (
    <View
      accessibilityRole="alert"
      style={{
        backgroundColor: hues.lavender.soft,
        borderRadius: 16,
        padding: spacing.md,
        gap: spacing.sm,
      }}
    >
      <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center" }}>
        <IconTile icon="heart-outline" hue="lavender" size={36} />
        <Text style={[type.headline, { color: colors.ink, flex: 1 }]}>
          You don&apos;t have to face this alone
        </Text>
      </View>
      <Text style={[type.body, { color: colors.ink }]}>
        If you have thoughts of hurting yourself, please talk to someone now.{" "}
        {helpline.name} is free, private and open 24 hours.
      </Text>
      <Button
        label={`Call ${helpline.name} ${helpline.short}`}
        onPress={() => void Linking.openURL(`tel:${helpline.short}`)}
      />
      <Muted>In an emergency, call 112.</Muted>
    </View>
  );
}

function ResultBlock({
  result,
  onShared,
}: {
  result: HealthCheckResultView;
  onShared: () => void;
}) {
  const handle = useErrorHandler();
  const [shared, setShared] = useState(result.shared);
  const [error, setError] = useState<string | null>(null);

  async function toggle(next: boolean) {
    setShared(next);
    setError(null);
    try {
      await api.shareHealthCheck(result.id, next);
      onShared();
    } catch (err) {
      setShared(!next);
      setError(handle(err, "Could not change sharing."));
    }
  }

  return (
    <View style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
        <LevelPill label={result.levelName} tone={result.tone} />
        <Muted>
          Score {result.score} of {result.max}
        </Muted>
      </View>
      <Text style={[type.body, { color: colors.ink }]}>{result.advice}</Text>
      {result.href ? (
        <LinkButton
          label="What you can do"
          onPress={() => openDocbookHref(result.href, "Next steps")}
        />
      ) : null}
      <ToggleRow
        label="Share with my doctors"
        hint={
          shared
            ? "Your doctors see your latest result in their notes before your visit."
            : "Only you can see this."
        }
        value={shared}
        onChange={(v) => void toggle(v)}
      />
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

function Questionnaire({
  check,
  lang,
  helpline,
  onDone,
  onCancel,
}: {
  check: HealthCheckView;
  lang: string;
  helpline: HealthChecksView["helpline"];
  onDone: () => void;
  onCancel: () => void;
}) {
  const handle = useErrorHandler();
  const [answers, setAnswers] = useState<(number | null)[]>(() =>
    check.questions.map((q) => (q.key === "age" ? (check.prefill.age ?? null) : null)),
  );
  const [share, setShare] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<HealthCheckResultView | null>(null);
  const harm = check.questions.findIndex((q) => q.key === "harm");
  const showHelp = harm >= 0 && ((answers[harm] ?? 0) > 0 || !!result?.selfHarm);

  async function submit() {
    if (answers.some((a) => a === null)) {
      setError("Answer every question to see your result.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = await api.saveHealthCheck({
        kind: check.kind,
        answers: answers as number[],
        share,
        lang,
      });
      setResult(r);
      onDone();
    } catch (err) {
      setError(handle(err, "Could not save your answers."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel style={{ gap: spacing.md }}>
      <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" }}>
        <IconTile {...KIND[check.kind]!} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: colors.ink }]}>{check.title}</Text>
          <Muted>{check.intro}</Muted>
        </View>
      </View>
      {showHelp ? <Helpline helpline={helpline} /> : null}
      {result ? (
        <>
          <ResultBlock result={result} onShared={onDone} />
          <Button label="Done" variant="ghost" onPress={onCancel} />
        </>
      ) : (
        <>
          {check.questions.map((q, qi) => (
            <View key={q.key} style={{ gap: spacing.xs }}>
              <Text style={[type.body, { color: colors.ink, fontWeight: "600" }]}>
                {qi + 1}. {q.text}
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {q.options.map((o, oi) => {
                  const on = answers[qi] === oi;
                  return (
                    <Pressable
                      key={oi}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      onPress={() =>
                        setAnswers((a) => a.map((v, i) => (i === qi ? oi : v)))
                      }
                      style={{
                        borderRadius: 999,
                        borderWidth: 1,
                        borderColor: on ? colors.primary : colors.border,
                        backgroundColor: on ? colors.primary : colors.panel,
                        paddingHorizontal: 14,
                        paddingVertical: 8,
                      }}
                    >
                      <Text
                        style={[
                          type.caption,
                          { color: on ? colors.onPrimary : colors.ink, fontWeight: on ? "600" : "400" },
                        ]}
                      >
                        {o}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
          <ToggleRow label="Share with my doctors" value={share} onChange={setShare} />
          <ErrorText>{error}</ErrorText>
          <ButtonRow>
            <Button label="Cancel" variant="ghost" flex onPress={onCancel} />
            <Button label="See my result" flex loading={busy} onPress={() => void submit()} />
          </ButtonRow>
        </>
      )}
    </Panel>
  );
}

function BodyCheck({
  body,
  onSaved,
}: {
  body: HealthChecksView["body"];
  onSaved: () => void;
}) {
  const handle = useErrorHandler();
  const [height, setHeight] = useState(body.heightCm ? String(body.heightCm) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await api.setHeight(height.trim() ? Number(height) : null);
      onSaved();
    } catch (err) {
      setError(handle(err, "Could not save your height."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SectionTitle>BP and weight</SectionTitle>
      <Muted>From the readings you have logged.</Muted>
      <Panel style={{ gap: spacing.sm }}>
        <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center" }}>
          <IconTile icon="heart-outline" hue="rose" />
          <View style={{ flex: 1 }}>
            <Text style={[type.headline, { color: colors.ink }]}>BP</Text>
            {body.bp ? <Muted>Average of your last {body.bp.readings} BP readings</Muted> : null}
          </View>
          {body.bp ? (
            <Text style={[type.title, { color: colors.ink }]}>
              {body.bp.sys}/{body.bp.dia}
            </Text>
          ) : null}
        </View>
        {body.bp ? (
          <>
            <LevelPill label={body.bp.levelName} tone={body.bp.tone} />
            <Text style={[type.body, { color: colors.ink }]}>{body.bp.advice}</Text>
            <Muted>
              Latest {body.bp.latest.sys}/{body.bp.latest.dia} on {day(body.bp.latest.date)}
            </Muted>
          </>
        ) : (
          <Muted>No BP readings in the last 30 days.</Muted>
        )}
      </Panel>
      <Panel style={{ gap: spacing.sm }}>
        <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center" }}>
          <IconTile icon="scale-outline" hue="peach" />
          <View style={{ flex: 1 }}>
            <Text style={[type.headline, { color: colors.ink }]}>BMI</Text>
            {body.weight ? (
              <Muted>
                Latest {body.weight.kg} kg on {day(body.weight.date)}
              </Muted>
            ) : null}
          </View>
          {body.bmi ? (
            <Text style={[type.title, { color: colors.ink }]}>{body.bmi.value}</Text>
          ) : null}
        </View>
        {!body.weight ? (
          <Muted>No weight logged in the last 6 months.</Muted>
        ) : body.bmi ? (
          <>
            <LevelPill label={body.bmi.levelName} tone={body.bmi.tone} />
            <Text style={[type.body, { color: colors.ink }]}>{body.bmi.advice}</Text>
          </>
        ) : (
          <Muted>Add your height to see if your weight is in the healthy range.</Muted>
        )}
        <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "flex-end" }}>
          <View style={{ flex: 1 }}>
            <Field
              value={height}
              onChangeText={setHeight}
              keyboardType="number-pad"
              placeholder="Your height (cm)"
              accessibilityLabel="Your height in cm"
            />
          </View>
          <Button label="Save" variant="ghost" compact loading={busy} onPress={() => void save()} />
        </View>
        <ErrorText>{error}</ErrorText>
      </Panel>
      <LinkButton label="Log a reading" onPress={() => openDocbookHref("/patient/health", "Health record")} />
    </>
  );
}

/** Plan G2: diabetes risk, mood and worry checks, and the BP and weight check. */
export default function HealthChecksScreen() {
  const lang = useContentLang();
  const data = useLoad<HealthChecksView>(() => api.getHealthChecks(lang), [lang], {
    fallback: "Could not load your health checks.",
  });
  const [open, setOpen] = useState<string | null>(null);
  const d = data.data;
  const active = d?.checks.find((c) => c.kind === open) ?? null;

  return (
    <ScrollScreen>
      <Stack.Screen options={{ title: "Health checks", headerTitle: "Health checks" }} />
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {d ? (
          <>
            <Notice tone="sky" icon="lock-closed-outline">
              Quick checks for diabetes risk, mood and worry. Private unless you share them. These
              are screening checks, not a diagnosis.
            </Notice>
            {active ? (
              <Questionnaire
                key={active.kind}
                check={active}
                lang={d.lang}
                helpline={d.helpline}
                onDone={() => void data.reload()}
                onCancel={() => setOpen(null)}
              />
            ) : null}
            {d.checks
              .filter((c) => c.kind !== open)
              .map((c) => {
                const r = c.latest;
                return (
                  <Panel key={c.kind} style={{ gap: spacing.sm }}>
                    <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" }}>
                      <IconTile {...KIND[c.kind]!} />
                      <View style={{ flex: 1, gap: 2 }}>
                        <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                          <Text style={[type.headline, { color: colors.ink }]}>{c.title}</Text>
                          {r && c.due ? (
                            <Text
                              style={[
                                type.caption,
                                {
                                  color: hues.amber.ink,
                                  backgroundColor: hues.amber.soft,
                                  borderRadius: 999,
                                  paddingHorizontal: 8,
                                  overflow: "hidden",
                                },
                              ]}
                            >
                              Due
                            </Text>
                          ) : null}
                        </View>
                        <Muted>About {c.minutes} min</Muted>
                      </View>
                    </View>
                    {r?.selfHarm ? <Helpline helpline={d.helpline} /> : null}
                    {r ? (
                      <ResultBlock result={r} onShared={() => void data.reload()} />
                    ) : (
                      <Muted>{c.intro}</Muted>
                    )}
                    <Button
                      label={r ? "Take it again" : "Take the check"}
                      variant={r ? "ghost" : "primary"}
                      onPress={() => setOpen(c.kind)}
                    />
                    <Muted>
                      {r
                        ? r.dueAgain
                          ? `Check again from ${day(r.dueAgain)}`
                          : `Last taken ${day(r.date)}`
                        : "Not taken yet"}
                    </Muted>
                    {c.history.length > 1 ? (
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                        <Ionicons name="time-outline" size={14} color={colors.muted} />
                        {c.history.slice(1).map((h) => (
                          <Text
                            key={h.id}
                            style={[
                              type.caption,
                              {
                                color: hues[TONE[h.tone]!].ink,
                                backgroundColor: hues[TONE[h.tone]!].soft,
                                borderRadius: 999,
                                paddingHorizontal: 8,
                                overflow: "hidden",
                              },
                            ]}
                          >
                            {h.score} · {day(h.date).slice(0, 5)}
                          </Text>
                        ))}
                      </View>
                    ) : null}
                  </Panel>
                );
              })}
            <BodyCheck body={d.body} onSaved={() => void data.reload()} />
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
