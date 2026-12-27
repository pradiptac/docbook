import { useEffect, useState } from "react";
import { Linking, Text, View } from "react-native";
import { router, Stack } from "expo-router";
import type { CheckinFeeling, CheckinView } from "@docbook/api-client";
import { IconTile } from "@/components/habits";
import { Stat, StatGrid } from "@/components/older-care";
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
} from "@/components/ui";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n/locale";
import { colors, hues, spacing, type, onThemeChange } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const FEELING_KEY: Record<CheckinFeeling, string> = {
  tired: "engage.imokFtired",
  dizzy: "engage.imokFdizzy",
  pain: "engage.imokFpain",
  fever: "engage.imokFfever",
  breathless: "engage.imokFbreathless",
  chest: "engage.imokFchest",
  low: "engage.imokFlow",
  sleep: "engage.imokFsleep",
  fall: "engage.imokFfall",
};

const makeDOT = () => ({
  ok: { bg: hues.mint.ink, border: hues.mint.ink },
  unwell: { bg: hues.amber.ink, border: hues.amber.ink },
  missed: { bg: hues.rose.soft, border: hues.rose.soft },
  open: { bg: "transparent", border: colors.border },
  off: { bg: colors.greySoft, border: colors.greySoft },
} as const);
let DOT = makeDOT();
onThemeChange(() => {
  DOT = makeDOT();
});

/** Plan M4: the daily "I'm okay" check-in: one tap a day so the family know all is well. */
export default function DailyCheckinScreen() {
  const t = useT();
  const handle = useErrorHandler();
  const data = useLoad<CheckinView>(() => api.getMyCheckin(), [], {
    fallback: "Could not load your check-in.",
  });
  const v = data.data;
  const [unwellOpen, setUnwellOpen] = useState(false);
  const [changing, setChanging] = useState(false);
  const [feelings, setFeelings] = useState<CheckinFeeling[]>([]);
  const [note, setNote] = useState("");
  const [minute, setMinute] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (v && minute == null)
      setMinute(v.setup?.dueMinute ?? v.dueChoices[0]?.value ?? 600);
  }, [v, minute]);

  async function run(key: string, fn: () => Promise<CheckinView>) {
    setBusy(key);
    setError(null);
    try {
      data.setData(await fn());
      setUnwellOpen(false);
      setChanging(false);
      setFeelings([]);
      setNote("");
    } catch (e) {
      setError(handle(e, "Could not save. Please try again."));
    } finally {
      setBusy(null);
    }
  }

  const on = Boolean(v?.setup?.active);
  const done = v?.todayCheckin;
  const urgent = feelings.some((f) => v?.urgent.includes(f));
  const askOpen = on && (!done || changing);

  return (
    <ScrollScreen>
      <Stack.Screen
        options={{
          title: t("engage.imokTitle"),
          headerTitle: t("engage.imokTitle"),
        }}
      />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {v ? (
          <>
            <ErrorText>{error}</ErrorText>
            {!on ? (
              <Panel style={{ gap: spacing.md }}>
                <View
                  style={{
                    flexDirection: "row",
                    gap: spacing.md,
                    alignItems: "center",
                  }}
                >
                  <IconTile icon="hand-left-outline" hue="mint" />
                  <View style={{ flex: 1, gap: 2 }}>
                    <SectionTitle>
                      {v.setup ? t("engage.imokOff") : t("engage.imokSetup")}
                    </SectionTitle>
                    <Muted>{t("engage.imokSetupHint")}</Muted>
                  </View>
                </View>
                <Label>{t("engage.imokTime")}</Label>
                <TimeChips v={v} minute={minute} onPick={setMinute} />
                <Button
                  label={t("engage.imokTurnOn")}
                  loading={busy === "on"}
                  onPress={() =>
                    void run("on", () =>
                      api.setMyCheckin({
                        active: true,
                        dueMinute: minute ?? undefined,
                      }),
                    )
                  }
                />
              </Panel>
            ) : null}

            {on && done && !changing ? (
              <Panel style={{ gap: spacing.sm }}>
                <View
                  style={{
                    flexDirection: "row",
                    gap: spacing.md,
                    alignItems: "center",
                  }}
                >
                  <IconTile
                    icon={
                      done.status === "ok"
                        ? "checkmark-circle-outline"
                        : "heart-half-outline"
                    }
                    hue={done.status === "ok" ? "mint" : "amber"}
                  />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[type.headline, { color: colors.ink }]}>
                      {done.status === "ok"
                        ? t("engage.imokDoneOk", { time: done.timeLabel })
                        : t("engage.imokDoneUnwell")}
                    </Text>
                    {done.byName ? (
                      <Muted>
                        {t("engage.imokBy", {
                          name: done.byName,
                          time: done.timeLabel,
                        })}
                      </Muted>
                    ) : null}
                    {done.feelings.length ? (
                      <Muted>
                        {done.feelings
                          .map((f) => t(FEELING_KEY[f] as "engage.imokFtired"))
                          .join(", ")}
                      </Muted>
                    ) : null}
                  </View>
                </View>
                <LinkButton
                  label={t("engage.imokChange")}
                  onPress={() => setChanging(true)}
                />
              </Panel>
            ) : null}

            {askOpen ? (
              <Panel style={{ gap: spacing.md }}>
                <SectionTitle>{t("engage.imokAsk")}</SectionTitle>
                <Button
                  label={t("engage.imokOk")}
                  loading={busy === "ok"}
                  onPress={() =>
                    void run("ok", () => api.dailyCheckIn({ status: "ok" }))
                  }
                />
                <Muted>{t("engage.imokOkHint")}</Muted>
                <Button
                  label={t("engage.imokUnwell")}
                  variant="ghost"
                  onPress={() => setUnwellOpen((o) => !o)}
                />
                {unwellOpen ? (
                  <View style={{ gap: spacing.sm }}>
                    <Label>{t("engage.imokPick")}</Label>
                    <View
                      style={{
                        flexDirection: "row",
                        flexWrap: "wrap",
                        gap: 8,
                      }}
                    >
                      {v.feelings.map((f) => (
                        <Chip
                          key={f}
                          label={t(FEELING_KEY[f] as "engage.imokFtired")}
                          selected={feelings.includes(f)}
                          onPress={() =>
                            setFeelings((s) =>
                              s.includes(f)
                                ? s.filter((x) => x !== f)
                                : [...s, f],
                            )
                          }
                        />
                      ))}
                    </View>
                    {urgent ? (
                      <>
                        <Notice tone="red">{t("engage.imokUrgent")}</Notice>
                        <Button
                          label="Call 108"
                          variant="danger"
                          onPress={() => void Linking.openURL("tel:108")}
                        />
                      </>
                    ) : null}
                    {feelings.includes("fall") ? (
                      <LinkButton
                        label={t("engage.fallsFromCheckin")}
                        onPress={() => router.push("/falls")}
                      />
                    ) : null}
                    <Field
                      placeholder={t("engage.imokNote")}
                      value={note}
                      onChangeText={setNote}
                      maxLength={300}
                      multiline
                    />
                    <Button
                      label={t("engage.imokSend")}
                      loading={busy === "unwell"}
                      onPress={() =>
                        void run("unwell", () =>
                          api.dailyCheckIn({
                            status: "unwell",
                            feelings,
                            note: note.trim() || undefined,
                          }),
                        )
                      }
                    />
                  </View>
                ) : null}
              </Panel>
            ) : null}

            {v.setup ? (
              <>
                <StatGrid>
                  <Stat
                    icon="flame-outline"
                    hue="peach"
                    label={t("engage.imokStreak", { count: v.streak })}
                  />
                  <Stat
                    icon="calendar-outline"
                    hue="sky"
                    label={t("engage.imokDays", {
                      count: v.checked30,
                      of: v.of30,
                    })}
                  />
                </StatGrid>
                <Panel style={{ gap: spacing.sm }}>
                  <View
                    style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}
                  >
                    {v.days30.map((d) => (
                      <View
                        key={d.day}
                        accessibilityLabel={`${d.label}: ${d.state}`}
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 11,
                          backgroundColor: DOT[d.state].bg,
                          borderWidth: 1,
                          borderColor: DOT[d.state].border,
                        }}
                      />
                    ))}
                  </View>
                  <View
                    style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}
                  >
                    {(
                      [
                        ["ok", "engage.imokLegendOk"],
                        ["unwell", "engage.imokLegendUnwell"],
                        ["missed", "engage.imokLegendMissed"],
                      ] as const
                    ).map(([k, key]) => (
                      <View
                        key={k}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <View
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: 5,
                            backgroundColor: DOT[k].bg,
                          }}
                        />
                        <Text style={[type.caption, { color: colors.muted }]}>
                          {t(key)}
                        </Text>
                      </View>
                    ))}
                  </View>
                </Panel>
              </>
            ) : null}

            <Panel style={{ gap: spacing.sm }}>
              <SectionTitle>{t("engage.imokTold")}</SectionTitle>
              {v.helpers.length ? (
                v.helpers.map((h) => (
                  <View
                    key={h.name + h.relation}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: spacing.sm,
                    }}
                  >
                    <IconTile icon="people-outline" hue="lavender" size={32} />
                    <Text style={[type.body, { color: colors.ink, flex: 1 }]}>
                      {h.name}
                      {h.relation ? ` · ${h.relation}` : ""}
                    </Text>
                  </View>
                ))
              ) : (
                <Muted>{t("engage.imokNoHelpers")}</Muted>
              )}
            </Panel>

            {on && v.setup ? (
              <Panel style={{ gap: spacing.sm }}>
                <SectionTitle>{t("engage.imokTime")}</SectionTitle>
                <Muted>{t("engage.imokDue", { time: v.setup.dueLabel })}</Muted>
                {v.setup.setByHelper && v.helpers[0] ? (
                  <Muted>
                    {t("engage.imokSetBy", { name: v.helpers[0].name })}
                  </Muted>
                ) : null}
                <TimeChips v={v} minute={minute} onPick={setMinute} />
                <Button
                  label={t("engage.imokSave")}
                  variant="ghost"
                  loading={busy === "time"}
                  disabled={minute === v.setup.dueMinute}
                  onPress={() =>
                    void run("time", () =>
                      api.setMyCheckin({ dueMinute: minute ?? undefined }),
                    )
                  }
                />
                <LinkButton
                  label={t("engage.imokTurnOff")}
                  tone="muted"
                  onPress={() =>
                    void run("off", () => api.setMyCheckin({ active: false }))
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

function TimeChips({
  v,
  minute,
  onPick,
}: {
  v: CheckinView;
  minute: number | null;
  onPick: (m: number) => void;
}) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {v.dueChoices.map((c) => (
        <Chip
          key={c.value}
          label={c.label}
          selected={minute === c.value}
          onPress={() => onPick(c.value)}
        />
      ))}
    </View>
  );
}
