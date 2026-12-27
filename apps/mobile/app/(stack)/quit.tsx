import { useEffect, useRef, useState } from "react";
import { Linking, Text, View } from "react-native";
import { router, Stack } from "expo-router";
import type {
  QuitAction,
  QuitProduct,
  QuitReason,
  QuitStatus,
  QuitTrigger,
  QuitView,
  StayAnswer,
} from "@docbook/api-client";
import type { MessageKey } from "@docbook/i18n";
import { IconTile } from "@/components/habits";
import { Tag, TagRow } from "@/components/home-plans";
import { daysBefore, dmy, Stat, StatGrid } from "@/components/older-care";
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
  type IconName,
} from "@/components/ui";
import { api } from "@/lib/api";
import { API_BASE_URL } from "@/lib/config";
import { openSignedFile } from "@/lib/files";
import { useLocale } from "@/lib/i18n/locale";
import { openWebPage } from "@/lib/routes";
import { colors, hues, spacing, type, type Hue, onThemeChange } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const k = (s: string) => s as MessageKey;

const STATUS: Record<
  QuitStatus,
  { key: MessageKey; icon: IconName; hue: Hue }
> = {
  free: {
    key: k("engage.quitSfree"),
    icon: "checkmark-circle-outline",
    hue: "mint",
  },
  slip: { key: k("engage.quitSslip"), icon: "refresh-outline", hue: "amber" },
  used: {
    key: k("engage.quitSused"),
    icon: "close-circle-outline",
    hue: "rose",
  },
};

const STAY: Record<StayAnswer, { key: MessageKey; icon: IconName; hue: Hue }> =
  {
    free: {
      key: k("engage.quitStayFree"),
      icon: "checkmark-circle-outline",
      hue: "mint",
    },
    slips: {
      key: k("engage.quitStaySlips"),
      icon: "refresh-outline",
      hue: "amber",
    },
    using: {
      key: k("engage.quitStayUsing"),
      icon: "close-circle-outline",
      hue: "rose",
    },
  };

const makeDOT = (): Record<string, { bg: string; border: string }> => ({
  free: { bg: hues.mint.ink, border: hues.mint.ink },
  slip: { bg: hues.amber.ink, border: hues.amber.ink },
  used: { bg: hues.rose.ink, border: hues.rose.ink },
  blank: { bg: hues.mint.soft, border: hues.mint.soft },
  open: { bg: "transparent", border: colors.border },
  before: { bg: colors.greySoft, border: colors.greySoft },
});
let DOT = makeDOT();
onThemeChange(() => {
  DOT = makeDOT();
});

/** yyyy-mm-dd `n` days after `day`. */
function addDays(day: string, n: number) {
  return daysBefore(day, -n);
}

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

/** Plan N4: the quit-tobacco companion: a daily tick, money saved, help with cravings and rewards. */
export default function QuitScreen() {
  const { t, locale } = useLocale();
  const hi = locale === "hi";
  const handle = useErrorHandler();
  const data = useLoad<QuitView>(() => api.getMyQuit(), [], {
    fallback: "Could not load your quit plan.",
  });
  const v = data.data;
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [restartOpen, setRestartOpen] = useState(false);
  const [changing, setChanging] = useState(false);
  const [tickDay, setTickDay] = useState<string | null>(null);

  async function send(key: string, body: QuitAction) {
    setBusy(key);
    setError(null);
    try {
      const next = await api.updateMyQuit(body);
      data.setData(next);
      return next;
    } catch (e) {
      setError(handle(e, "Could not save. Please try again."));
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function share() {
    setError(null);
    try {
      await openSignedFile(
        `${API_BASE_URL}/api/v1/me/quit/card`,
        "tobacco-free.png",
        "image/png",
      );
    } catch (e) {
      setError(handle(e, "Could not make the picture. Please try again."));
    }
  }

  const plan = v?.plan;
  const p = v?.progress;

  return (
    <ScrollScreen>
      <Stack.Screen
        options={{
          title: t("engage.quitTitle"),
          headerTitle: t("engage.quitTitle"),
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
                  <IconTile icon="ban-outline" hue="sky" />
                  <Text style={[type.headline, { color: colors.ink, flex: 1 }]}>
                    {t("engage.quitEnded")}
                  </Text>
                </Row>
                <RestartBox
                  v={v}
                  busy={busy === "restart"}
                  onSave={(quitDate) =>
                    void send("restart", { action: "restart", quitDate })
                  }
                />
              </Panel>
            ) : p ? (
              <>
                {!p.started ? (
                  <Panel>
                    <Row>
                      <IconTile icon="calendar-outline" hue="sky" />
                      <Text
                        style={[type.headline, { color: colors.ink, flex: 1 }]}
                      >
                        {t("engage.quitDaysToGo", {
                          count: p.daysToGo,
                          date: plan.quitDateLabel,
                        })}
                      </Text>
                    </Row>
                  </Panel>
                ) : null}

                <StayCard
                  v={v}
                  busy={busy === "stay"}
                  onAnswer={(checkpoint, answer) =>
                    void send("stay", { action: "stay", checkpoint, answer })
                  }
                  onRestart={() => setRestartOpen(true)}
                />

                <StatGrid>
                  <Stat
                    icon="leaf-outline"
                    hue="mint"
                    value={p.freeDays}
                    label={t("engage.quitFreeDays")}
                  />
                  <Stat
                    icon="wallet-outline"
                    hue="amber"
                    value={p.moneyLabel}
                    label={t("engage.quitSaved")}
                  />
                  <Stat
                    icon="ban-outline"
                    hue="peach"
                    value={p.notUsed}
                    label={t("engage.quitNotUsed")}
                  />
                  <Stat
                    icon="flame-outline"
                    hue="sky"
                    value={p.streak}
                    label={t("engage.quitStreak", { count: p.streak }).replace(
                      /[:：].*$/,
                      "",
                    )}
                  />
                </StatGrid>
                {p.started && p.nextIn != null ? (
                  <Notice tone="teal" icon="sparkles-outline">
                    {t("engage.quitNext", { count: p.nextIn })}
                  </Notice>
                ) : null}

                {p.started ? (
                  <TodayCard
                    key={`${tickDay ?? v.today}:${v.todayDay?.status ?? ""}:${changing}`}
                    v={v}
                    tickDay={tickDay ?? v.today}
                    changing={changing}
                    busy={busy === "day"}
                    onChange={() => {
                      setTickDay(v.today);
                      setChanging(true);
                    }}
                    onTickYesterday={() => {
                      setTickDay(addDays(v.today, -1));
                      setChanging(true);
                    }}
                    onCancel={() => {
                      setTickDay(null);
                      setChanging(false);
                    }}
                    onSave={async (body) => {
                      const r = await send("day", {
                        action: "day",
                        day: tickDay ?? v.today,
                        ...body,
                      });
                      if (r) {
                        setChanging(false);
                        setTickDay(null);
                      }
                    }}
                  />
                ) : null}

                {v.todayDay?.status === "used" && !changing ? (
                  <Panel>
                    <RestartBox
                      v={v}
                      busy={busy === "restart"}
                      onSave={(quitDate) =>
                        void send("restart", { action: "restart", quitDate })
                      }
                    />
                  </Panel>
                ) : null}

                <CravingHelp v={v} />

                {p.started ? <Last14 v={v} /> : null}

                {p.started ? (
                  <>
                    {v.certificate ? (
                      <Panel style={{ gap: spacing.sm }}>
                        <Row>
                          <IconTile icon="ribbon-outline" hue="amber" />
                          <Text
                            style={[
                              type.headline,
                              { color: colors.ink, flex: 1 },
                            ]}
                          >
                            {t("engage.quitCertReady", {
                              date: v.certificate.reachedLabel,
                            })}
                          </Text>
                        </Row>
                        <Button
                          label={t("engage.quitCertSee")}
                          onPress={() =>
                            openWebPage(
                              "/patient/quit/certificate",
                              t("engage.quitCertTitle"),
                            )
                          }
                        />
                      </Panel>
                    ) : null}
                    <Panel style={{ gap: spacing.sm }}>
                      <Row>
                        <IconTile icon="share-social-outline" hue="lavender" />
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={[type.headline, { color: colors.ink }]}>
                            {t("engage.quitShare")}
                          </Text>
                          <Muted>{t("engage.quitShareHint")}</Muted>
                        </View>
                      </Row>
                      <Button
                        variant="ghost"
                        label={t("engage.quitShareDownload")}
                        onPress={() => void share()}
                      />
                    </Panel>
                    <Panel>
                      <Row>
                        <IconTile icon="gift-outline" hue="peach" />
                        <Text
                          style={[
                            type.headline,
                            { color: colors.ink, flex: 1 },
                          ]}
                        >
                          {t("engage.quitPoints", { count: v.points })}
                        </Text>
                        <LinkButton
                          label="›"
                          onPress={() => router.push("/year")}
                        />
                      </Row>
                    </Panel>
                  </>
                ) : null}

                <SectionTitle>{t("engage.quitBody")}</SectionTitle>
                {v.timeline.map((s) => (
                  <Panel key={s.key} style={{ gap: spacing.xs }}>
                    <Row>
                      <IconTile
                        icon={
                          s.reached
                            ? "checkmark-circle-outline"
                            : "heart-outline"
                        }
                        hue={s.reached ? "mint" : "rose"}
                        size={32}
                      />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[type.body, { color: colors.ink }]}>
                          {hi ? s.textHi : s.text}
                        </Text>
                        <Muted>
                          {hi ? s.whenHi : s.when} · {s.dateLabel}
                        </Muted>
                      </View>
                    </Row>
                  </Panel>
                ))}

                <SectionTitle>{t("engage.quitYourWhy")}</SectionTitle>
                <TagRow>
                  {plan.reasons.map((r, i) => (
                    <Tag
                      key={r}
                      label={t(k(`engage.quitR${r}`))}
                      hue={
                        (["mint", "sky", "lavender", "peach"] as Hue[])[i % 4]!
                      }
                      icon="heart-outline"
                    />
                  ))}
                </TagRow>

                <Panel style={{ gap: spacing.sm }}>
                  <Row>
                    <IconTile icon="people-outline" hue="lavender" />
                    <Text
                      style={[type.headline, { color: colors.ink, flex: 1 }]}
                    >
                      {t("engage.quitFamily")}
                    </Text>
                  </Row>
                  {v.helpers.length ? (
                    <Muted>
                      {v.helpers
                        .map((h) => `${h.name} · ${h.relation}`)
                        .join(", ")}
                    </Muted>
                  ) : (
                    <Muted>{t("engage.quitNoHelpers")}</Muted>
                  )}
                  <ToggleRow
                    label={t("engage.quitFamilyNotes")}
                    value={plan.familyNotes}
                    disabled={busy === "settings"}
                    onChange={(familyNotes) =>
                      void send("settings", { action: "settings", familyNotes })
                    }
                  />
                  <ToggleRow
                    label={t("engage.quitSlipAlerts")}
                    value={plan.slipAlerts}
                    disabled={busy === "settings" || !plan.familyNotes}
                    onChange={(slipAlerts) =>
                      void send("settings", { action: "settings", slipAlerts })
                    }
                  />
                </Panel>

                <ButtonRow>
                  <Button
                    flex
                    compact
                    variant="ghost"
                    label={t("engage.quitEdit")}
                    onPress={() => setEditing(true)}
                  />
                  <Button
                    flex
                    compact
                    variant="ghost"
                    label={t("engage.quitRestart")}
                    onPress={() => setRestartOpen((o) => !o)}
                  />
                </ButtonRow>
                {restartOpen ? (
                  <Panel>
                    <RestartBox
                      v={v}
                      busy={busy === "restart"}
                      onSave={async (quitDate) => {
                        if (
                          await send("restart", { action: "restart", quitDate })
                        )
                          setRestartOpen(false);
                      }}
                    />
                  </Panel>
                ) : null}
                <LinkButton
                  tone="muted"
                  label={t("engage.quitEnd")}
                  disabled={busy === "end"}
                  onPress={() => void send("end", { action: "end" })}
                />
              </>
            ) : null}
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
  v: QuitView;
  busy: boolean;
  onCancel?: () => void;
  onSave: (body: {
    products: QuitProduct[];
    perDay: number;
    costPerDay: number;
    quitDate: string;
    reasons: QuitReason[];
  }) => void;
}) {
  const { t } = useLocale();
  const [products, setProducts] = useState<QuitProduct[]>(
    v.plan?.products ?? [],
  );
  const [perDay, setPerDay] = useState(v.plan ? String(v.plan.perDay) : "");
  const [cost, setCost] = useState(v.plan ? String(v.plan.costPerDay) : "");
  const [quitDate, setQuitDate] = useState(v.plan?.quitDate ?? v.today);
  const [reasons, setReasons] = useState<QuitReason[]>(v.plan?.reasons ?? []);
  const dates = [-3, -1, 0, 1, 2, 3, 7, 14].map((n) => addDays(v.today, n));
  if (!dates.includes(quitDate)) dates.unshift(quitDate);
  const toggle = <T,>(list: T[], x: T) =>
    list.includes(x) ? list.filter((y) => y !== x) : [...list, x];
  const n = Number(perDay);
  const ready = products.length > 0 && Number.isFinite(n) && n > 0;
  return (
    <Panel style={{ gap: spacing.md }}>
      <Row>
        <IconTile icon="leaf-outline" hue="mint" />
        <View style={{ flex: 1, gap: 2 }}>
          <SectionTitle>{t("engage.quitSetup")}</SectionTitle>
          <Muted>{t("engage.quitSetupHint")}</Muted>
        </View>
      </Row>
      <Label>{t("engage.quitWhat")}</Label>
      <Wrap>
        {v.products.map((pr) => (
          <Chip
            key={pr.key}
            label={t(k(`engage.quitP${pr.key}`))}
            selected={products.includes(pr.key)}
            onPress={() => setProducts((l) => toggle(l, pr.key))}
          />
        ))}
      </Wrap>
      <Label>{t("engage.quitPerDay")}</Label>
      <Field
        keyboardType="number-pad"
        value={perDay}
        onChangeText={setPerDay}
        maxLength={3}
        accessibilityLabel={t("engage.quitPerDay")}
      />
      <Label>{t("engage.quitCost")}</Label>
      <Field
        keyboardType="number-pad"
        value={cost}
        onChangeText={setCost}
        maxLength={5}
        accessibilityLabel={t("engage.quitCost")}
      />
      <Label>{t("engage.quitDate")}</Label>
      <Wrap>
        {dates.map((d) => (
          <Chip
            key={d}
            label={dmy(d)}
            selected={quitDate === d}
            onPress={() => setQuitDate(d)}
          />
        ))}
      </Wrap>
      <Label>{t("engage.quitWhy")}</Label>
      <Wrap>
        {v.reasons.map((r) => (
          <Chip
            key={r}
            label={t(k(`engage.quitR${r}`))}
            selected={reasons.includes(r)}
            onPress={() => setReasons((l) => toggle(l, r))}
          />
        ))}
      </Wrap>
      <Button
        label={t("engage.quitStart")}
        disabled={!ready}
        loading={busy}
        onPress={() =>
          onSave({
            products,
            perDay: n,
            costPerDay: Number(cost) || 0,
            quitDate,
            reasons,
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

function StayCard({
  v,
  busy,
  onAnswer,
  onRestart,
}: {
  v: QuitView;
  busy: boolean;
  onAnswer: (checkpoint: 6 | 12, answer: StayAnswer) => void;
  onRestart: () => void;
}) {
  const { t } = useLocale();
  const last = v.stays[v.stays.length - 1];
  if (v.stayCheck) {
    const c = v.stayCheck;
    return (
      <Panel style={{ gap: spacing.sm }}>
        <Row>
          <IconTile icon="help-circle-outline" hue="sky" />
          <View style={{ flex: 1, gap: 2 }}>
            <Muted>
              {t(
                c.checkpoint === 12 ? "engage.quitStay12" : "engage.quitStay6",
              )}
            </Muted>
            <Text style={[type.headline, { color: colors.ink }]}>
              {t("engage.quitStayAsk")}
            </Text>
          </View>
        </Row>
        {(Object.keys(STAY) as StayAnswer[]).map((a) => (
          <Button
            key={a}
            variant={a === "free" ? "primary" : "ghost"}
            disabled={busy}
            label={t(STAY[a].key)}
            onPress={() => onAnswer(c.checkpoint, a)}
          />
        ))}
      </Panel>
    );
  }
  if (!last) return null;
  const S = STAY[last.answer];
  return (
    <Panel style={{ gap: spacing.sm }}>
      <Row>
        <IconTile icon={S.icon} hue={S.hue} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: colors.ink }]}>
            {t(
              last.checkpoint === 12
                ? "engage.quitStayAt12"
                : "engage.quitStayAt6",
            )}
            : {t(S.key)}
          </Text>
          <Muted>
            {last.answer === "using"
              ? t("engage.quitStayUsingHint")
              : t("engage.quitStayThanks")}
          </Muted>
        </View>
      </Row>
      {last.answer === "using" ? (
        <Button
          variant="ghost"
          compact
          label={t("engage.quitRestart")}
          onPress={onRestart}
        />
      ) : null}
    </Panel>
  );
}

function TodayCard({
  v,
  tickDay,
  changing,
  busy,
  onChange,
  onTickYesterday,
  onCancel,
  onSave,
}: {
  v: QuitView;
  tickDay: string;
  changing: boolean;
  busy: boolean;
  onChange: () => void;
  onTickYesterday: () => void;
  onCancel: () => void;
  onSave: (body: {
    status: QuitStatus;
    cravings: number;
    triggers: QuitTrigger[];
    note?: string;
  }) => void;
}) {
  const { t } = useLocale();
  const isToday = tickDay === v.today;
  const current = isToday ? v.todayDay : null;
  const [status, setStatus] = useState<QuitStatus | null>(
    current?.status ?? null,
  );
  const [cravings, setCravings] = useState(current?.cravings ?? 0);
  const [triggers, setTriggers] = useState<QuitTrigger[]>(
    current?.triggers ?? [],
  );
  const [note, setNote] = useState(current?.note ?? "");

  if (v.todayDay && isToday && !changing) {
    const S = STATUS[v.todayDay.status];
    const done =
      v.todayDay.status === "free"
        ? "engage.quitDoneFree"
        : v.todayDay.status === "slip"
          ? "engage.quitDoneSlip"
          : "engage.quitDoneUsed";
    return (
      <Panel style={{ gap: spacing.sm }}>
        <Row>
          <IconTile icon={S.icon} hue={S.hue} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[type.headline, { color: colors.ink }]}>
              {t(k(done))}
            </Text>
            <Muted>{v.todayLabel}</Muted>
          </View>
          <LinkButton label={t("engage.quitChange")} onPress={onChange} />
        </Row>
        {v.yesterdayOpen ? (
          <LinkButton
            label={t("engage.quitTickYesterday")}
            onPress={onTickYesterday}
          />
        ) : null}
      </Panel>
    );
  }
  return (
    <Panel style={{ gap: spacing.md }}>
      <Row>
        <IconTile icon="calendar-outline" hue="teal" />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: colors.ink }]}>
            {t("engage.quitAsk")}
          </Text>
          <Muted>{dmy(tickDay)}</Muted>
        </View>
      </Row>
      {isToday && v.yesterdayOpen ? (
        <Notice tone="sky" icon="calendar-outline">
          {t("engage.quitAskYesterday")}
        </Notice>
      ) : null}
      {isToday && v.yesterdayOpen ? (
        <LinkButton
          label={t("engage.quitTickYesterday")}
          onPress={onTickYesterday}
        />
      ) : null}
      {(Object.keys(STATUS) as QuitStatus[]).map((s) => (
        <Chip
          key={s}
          label={t(STATUS[s].key)}
          selected={status === s}
          onPress={() => setStatus(s)}
        />
      ))}
      {status ? (
        <>
          <Label>{t("engage.quitCravings")}</Label>
          <Wrap>
            {[0, 1, 2, 3].map((c) => (
              <Chip
                key={c}
                label={t(k(`engage.quitC${c}`))}
                selected={cravings === c}
                onPress={() => setCravings(c)}
              />
            ))}
          </Wrap>
          <Label>{t("engage.quitTriggers")}</Label>
          <Wrap>
            {v.triggers.map((tr) => (
              <Chip
                key={tr}
                label={t(k(`engage.quitT${tr}`))}
                selected={triggers.includes(tr)}
                onPress={() =>
                  setTriggers((l) =>
                    l.includes(tr) ? l.filter((x) => x !== tr) : [...l, tr],
                  )
                }
              />
            ))}
          </Wrap>
          <Field
            placeholder={t("engage.quitNote")}
            value={note}
            onChangeText={setNote}
            maxLength={300}
          />
          <Button
            label={t("engage.quitSave")}
            loading={busy}
            onPress={() =>
              onSave({
                status,
                cravings,
                triggers,
                note: note.trim() || undefined,
              })
            }
          />
        </>
      ) : null}
      {changing ? (
        <LinkButton
          tone="muted"
          label={t("engage.quitCancel")}
          onPress={onCancel}
        />
      ) : null}
    </Panel>
  );
}

function CravingHelp({ v }: { v: QuitView }) {
  const { t } = useLocale();
  const [left, setLeft] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
    },
    [],
  );
  function start() {
    if (timer.current) clearInterval(timer.current);
    setLeft(120);
    timer.current = setInterval(() => {
      setLeft((s) => {
        if (s == null || s <= 1) {
          if (timer.current) clearInterval(timer.current);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
  }
  const breathing = left != null && left > 0;
  const phase = breathing
    ? Math.floor((120 - left!) / 4) % 2 === 0
      ? "engage.quitBreatheIn"
      : "engage.quitBreatheOut"
    : null;
  return (
    <Panel style={{ gap: spacing.sm }}>
      <Row>
        <IconTile icon="cloud-outline" hue="sky" />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: colors.ink }]}>
            {t("engage.quitHelp")}
          </Text>
          <Muted>{t("engage.quitHelpHint")}</Muted>
        </View>
      </Row>
      {breathing ? (
        <Notice tone="sky" icon="leaf-outline">
          {`${t(k(phase!))} · ${Math.floor(left! / 60)}:${String(left! % 60).padStart(2, "0")}`}
        </Notice>
      ) : left === 0 ? (
        <Notice tone="mint">{t("engage.quitBreatheDone")}</Notice>
      ) : null}
      <Button variant="ghost" label={t("engage.quitBreathe")} onPress={start} />
      {[1, 2, 3, 4].map((i) => (
        <Row key={i}>
          <IconTile
            icon="checkmark-outline"
            hue={(["mint", "sky", "lavender", "peach"] as Hue[])[i - 1]!}
            size={28}
          />
          <Text style={[type.body, { color: colors.ink, flex: 1 }]}>
            {t(k(`engage.quitD${i}`))}
          </Text>
        </Row>
      ))}
      <Notice tone="mint" icon="call-outline">
        {t("engage.quitLine", { number: v.quitline.number })}
      </Notice>
      <Button
        compact
        label={t("engage.quitCall")}
        onPress={() => void Linking.openURL(`tel:${v.quitline.tel}`)}
      />
    </Panel>
  );
}

function Last14({ v }: { v: QuitView }) {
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
              accessibilityLabel={`${d.label}: ${d.state}`}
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
        <Tag
          label={t("engage.quitSfree")}
          hue="mint"
          icon="checkmark-circle-outline"
        />
        <Tag label={t("engage.quitSslip")} hue="amber" icon="refresh-outline" />
        <Tag
          label={t("engage.quitSused")}
          hue="rose"
          icon="close-circle-outline"
        />
      </TagRow>
      {v.topTriggers.length ? (
        <Muted>
          {t("engage.quitTop")}:{" "}
          {v.topTriggers.map((x) => t(k(`engage.quitT${x.key}`))).join(", ")}
        </Muted>
      ) : null}
    </Panel>
  );
}

function RestartBox({
  v,
  busy,
  onSave,
}: {
  v: QuitView;
  busy: boolean;
  onSave: (quitDate: string) => void;
}) {
  const { t } = useLocale();
  const dates = [0, 1, 2, 3, 7, 14].map((n) => addDays(v.today, n));
  const [quitDate, setQuitDate] = useState(dates[0]!);
  return (
    <View style={{ gap: spacing.sm }}>
      <Label>{t("engage.quitDate")}</Label>
      <Wrap>
        {dates.map((d) => (
          <Chip
            key={d}
            label={dmy(d)}
            selected={quitDate === d}
            onPress={() => setQuitDate(d)}
          />
        ))}
      </Wrap>
      <Button
        label={t("engage.quitRestartSave")}
        loading={busy}
        onPress={() => onSave(quitDate)}
      />
    </View>
  );
}
