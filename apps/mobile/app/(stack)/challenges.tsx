import { useState } from "react";
import { Alert, Pressable, Share, Text, View } from "react-native";
import { Stack } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type {
  ChallengeCardView,
  ChallengeDotState,
  ChallengesView,
} from "@docbook/api-client";
import { IconTile, TOPIC, useContentLang } from "@/components/habits";
import {
  Button,
  ButtonRow,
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
  type IconName,
} from "@/components/ui";
import { api } from "@/lib/api";
import { formatCalendarDate } from "@/lib/format";
import { colors, hues, spacing, type, type Hue, onThemeChange } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const BADGES: Record<
  ChallengesView["badges"][number]["key"],
  { label: string; icon: IconName; hue: Hue }
> = {
  first: { label: "First day", icon: "footsteps-outline", hue: "teal" },
  streak7: { label: "7 in a row", icon: "flame-outline", hue: "peach" },
  finisher: { label: "Finisher", icon: "trophy-outline", hue: "amber" },
  champion21: {
    label: "21-day champion",
    icon: "medal-outline",
    hue: "lavender",
  },
  team: { label: "Team player", icon: "people-outline", hue: "sky" },
  cheer: { label: "Cheerleader", icon: "heart-outline", hue: "rose" },
};

const makeDOT = (): Record<ChallengeDotState, string> => ({
  done: hues.mint.ink,
  missed: colors.border,
  today: hues.amber.soft,
  open: hues.amber.soft,
  future: colors.greySoft,
});
let DOT = makeDOT();
onThemeChange(() => {
  DOT = makeDOT();
});

const date = (d: string) => formatCalendarDate(d, { weekday: false });

/** Plan I2: 7 or 21-day challenges, alone, with family (join code) or run by your doctor or clinic. */
export default function ChallengesScreen() {
  const lang = useContentLang();
  const handle = useErrorHandler();
  const data = useLoad<ChallengesView>(() => api.getChallenges(lang), [lang], {
    fallback: "Could not load your challenges.",
  });
  const [tpl, setTpl] = useState<string | null>(null);
  const [days, setDays] = useState<number | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const d = data.data;
  const chosen = d?.templates.find((t) => t.key === tpl) ?? null;

  async function run(
    key: string,
    fn: () => Promise<unknown>,
    fallback: string,
  ) {
    setBusy(key);
    setError(null);
    setNote(null);
    try {
      await fn();
      await data.reload();
    } catch (err) {
      setError(handle(err, fallback));
    } finally {
      setBusy(null);
    }
  }

  const checkIn = (
    c: ChallengeCardView,
    day: "today" | "yesterday",
    undo = false,
  ) =>
    run(
      `${c.id}:${day}`,
      async () => {
        const r = await api.challengeCheckIn(c.id, { day, undo });
        if (r.justFinished)
          setNote(
            `You finished ${c.title}.${r.points ? ` You earned ${r.points} care points.` : ""}`,
          );
      },
      "Could not save that.",
    );

  function leave(c: ChallengeCardView) {
    Alert.alert("Leave this challenge?", c.title, [
      { text: "Stay", style: "cancel" },
      {
        text: "Leave",
        style: "destructive",
        onPress: () =>
          void run(
            `${c.id}:leave`,
            () => api.leaveChallenge(c.id),
            "Could not leave.",
          ),
      },
    ]);
  }

  return (
    <ScrollScreen>
      <Stack.Screen
        options={{
          title: "Health challenges",
          headerTitle: "Health challenges",
        }}
      />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {d ? (
          <>
            {note ? (
              <Notice tone="mint" icon="trophy-outline">
                {note}
              </Notice>
            ) : null}
            {d.active.length === 0 ? (
              <Notice tone="sky" icon="walk-outline">
                {`Pick one small habit for 7 or 21 days. Do it alone or invite family with a code.${d.points ? ` Finish to earn ${d.points} care points.` : ""}`}
              </Notice>
            ) : null}
            {d.active.map((c) => (
              <ChallengeCard
                key={c.id}
                c={c}
                busy={busy}
                onCheckIn={checkIn}
                onCheer={(uid) =>
                  void run(
                    `${c.id}:cheer:${uid}`,
                    () => api.cheerChallengeMember(c.id, uid),
                    "Could not send a cheer.",
                  )
                }
                onLeave={() => leave(c)}
              />
            ))}

            {d.clinicOpen.length ? (
              <>
                <SectionTitle>From your doctors and clinics</SectionTitle>
                {d.clinicOpen.map((o) => (
                  <Panel
                    key={o.id}
                    style={{
                      flexDirection: "row",
                      gap: spacing.md,
                      alignItems: "center",
                    }}
                  >
                    <IconTile {...TOPIC[o.topic]} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[type.headline, { color: colors.ink }]}>
                        {o.title}
                      </Text>
                      <Muted>{`${o.from ?? "Your clinic"} · ${o.days} days · ${date(o.startDate)} – ${date(o.endDate)} · ${o.members} taking part`}</Muted>
                    </View>
                    <Button
                      label="Join"
                      compact
                      variant="ghost"
                      loading={busy === `join:${o.id}`}
                      onPress={() =>
                        void run(
                          `join:${o.id}`,
                          () => api.joinChallenge({ challengeId: o.id }),
                          "Could not join.",
                        )
                      }
                    />
                  </Panel>
                ))}
              </>
            ) : null}

            <Panel style={{ gap: spacing.sm }}>
              <View
                style={{
                  flexDirection: "row",
                  gap: spacing.md,
                  alignItems: "center",
                }}
              >
                <IconTile icon="add-circle-outline" hue="teal" />
                <Text style={[type.headline, { color: colors.ink, flex: 1 }]}>
                  Start a challenge
                </Text>
              </View>
              {d.canStart ? (
                <>
                  <ChipRow
                    wrap
                    options={d.templates.map((t) => ({
                      value: t.key,
                      label: t.suggested ? `${t.title} · for you` : t.title,
                    }))}
                    value={tpl}
                    onChange={(k) => {
                      setTpl(k);
                      setDays(
                        d.templates.find((t) => t.key === k)?.days[0] ?? null,
                      );
                    }}
                  />
                  {chosen ? (
                    <>
                      <Muted>{`Each day: ${chosen.action}`}</Muted>
                      <Label>How long</Label>
                      <ChipRow
                        options={chosen.days.map((n) => ({
                          value: n,
                          label: `${n} days`,
                        }))}
                        value={days}
                        onChange={setDays}
                      />
                      <Button
                        label="Start today"
                        loading={busy === "start"}
                        disabled={!days}
                        onPress={() =>
                          void run(
                            "start",
                            async () => {
                              await api.startChallenge({
                                templateKey: chosen.key,
                                days: days ?? chosen.days[0]!,
                              });
                              setTpl(null);
                            },
                            "Could not start the challenge.",
                          )
                        }
                      />
                    </>
                  ) : null}
                </>
              ) : (
                <Muted>{`You can do up to ${d.max} challenges at a time. Finish or leave one to start another.`}</Muted>
              )}
            </Panel>

            <Panel style={{ gap: spacing.sm }}>
              <View
                style={{
                  flexDirection: "row",
                  gap: spacing.md,
                  alignItems: "center",
                }}
              >
                <IconTile icon="people-outline" hue="sky" />
                <Text style={[type.headline, { color: colors.ink, flex: 1 }]}>
                  Join with a family code
                </Text>
              </View>
              <Field
                value={code}
                onChangeText={setCode}
                autoCapitalize="characters"
                placeholder="e.g. K7Q2MD"
                maxLength={12}
              />
              <Button
                label="Join"
                variant="ghost"
                disabled={code.trim().length < 4}
                loading={busy === "code"}
                onPress={() =>
                  void run(
                    "code",
                    async () => {
                      await api.joinChallenge({ code: code.trim() });
                      setCode("");
                    },
                    "That code did not work.",
                  )
                }
              />
            </Panel>

            <SectionTitle>Badges</SectionTitle>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: spacing.sm,
              }}
            >
              {d.badges.map((b) => {
                const look = BADGES[b.key];
                return (
                  <View
                    key={b.key}
                    accessibilityLabel={`${look.label}${b.earned ? ", earned" : ", not yet"}`}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 999,
                      backgroundColor: b.earned
                        ? hues[look.hue].soft
                        : colors.greySoft,
                      opacity: b.earned ? 1 : 0.7,
                    }}
                  >
                    <Ionicons
                      name={look.icon}
                      size={14}
                      color={b.earned ? hues[look.hue].ink : colors.muted}
                    />
                    <Text
                      style={[
                        type.caption,
                        { color: b.earned ? hues[look.hue].ink : colors.muted },
                      ]}
                    >
                      {look.label}
                    </Text>
                  </View>
                );
              })}
            </View>

            {d.past.length ? (
              <>
                <SectionTitle>Earlier challenges</SectionTitle>
                <Panel style={{ gap: spacing.sm }}>
                  {d.past.map((c) => (
                    <View
                      key={c.id}
                      style={{
                        flexDirection: "row",
                        gap: spacing.md,
                        alignItems: "center",
                      }}
                    >
                      <IconTile {...TOPIC[c.topic]} size={32} />
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            type.subhead,
                            { color: colors.ink, fontWeight: "600" },
                          ]}
                        >
                          {c.title}
                        </Text>
                        <Muted>{`${date(c.startDate)} – ${date(c.endDate)} · ${c.me.done} of ${c.me.len} days${c.me.finished ? " · finished" : ""}`}</Muted>
                      </View>
                    </View>
                  ))}
                </Panel>
              </>
            ) : null}
            <ErrorText>{error}</ErrorText>
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}

function ChallengeCard({
  c,
  busy,
  onCheckIn,
  onCheer,
  onLeave,
}: {
  c: ChallengeCardView;
  busy: string | null;
  onCheckIn: (
    c: ChallengeCardView,
    day: "today" | "yesterday",
    undo?: boolean,
  ) => void;
  onCheer: (userId: string) => void;
  onLeave: () => void;
}) {
  const todayDone = c.me.dots.some(
    (x) => x.state === "done" && x.day === todayOf(c),
  );
  const others = c.members.filter((m) => !m.isMe);
  return (
    <Panel style={{ gap: spacing.sm }}>
      <View
        style={{
          flexDirection: "row",
          gap: spacing.md,
          alignItems: "flex-start",
        }}
      >
        <IconTile {...TOPIC[c.topic]} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: colors.ink }]}>{c.title}</Text>
          <Muted>{`${c.kind === "clinic" && c.from ? `${c.from} · ` : ""}${date(c.startDate)} – ${date(c.endDate)}`}</Muted>
        </View>
      </View>
      <Text
        style={[type.subhead, { color: colors.ink }]}
      >{`Each day: ${c.action}`}</Text>
      <View
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}
        accessibilityLabel={`${c.me.done} of ${c.me.need} days needed done`}
      >
        {c.me.dots.map((x) => (
          <View
            key={x.day}
            style={{
              width: 14,
              height: 14,
              borderRadius: 7,
              backgroundColor: DOT[x.state],
              borderWidth: x.state === "today" ? 1.5 : 0,
              borderColor: hues.amber.ink,
            }}
          />
        ))}
      </View>
      <Text
        style={[
          type.footnote,
          { color: c.me.finished ? hues.mint.ink : colors.muted },
        ]}
      >
        {c.me.finished
          ? `Finished · ${c.me.done} days`
          : `${c.me.done} of ${c.me.need} days${c.me.streak ? ` · ${c.me.streak} in a row` : ""}`}
        {c.rank ? ` · #${c.rank.rank} of ${c.rank.of}` : ""}
      </Text>
      {!c.started ? (
        <Muted>{`Starts ${date(c.startDate)}.`}</Muted>
      ) : c.ended ? null : (
        <ButtonRow>
          <Button
            label={todayDone ? "Done today" : "I did it today"}
            variant={todayDone ? "ghost" : "primary"}
            flex
            loading={busy === `${c.id}:today`}
            onPress={() => onCheckIn(c, "today", todayDone)}
          />
          {c.me.canYesterday ? (
            <Button
              label="Yesterday"
              variant="ghost"
              flex
              loading={busy === `${c.id}:yesterday`}
              onPress={() => onCheckIn(c, "yesterday")}
            />
          ) : null}
        </ButtonRow>
      )}
      {others.length ? (
        <View style={{ gap: 6 }}>
          {others.map((m) => (
            <View
              key={m.userId}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.sm,
              }}
            >
              <Text
                style={[type.subhead, { color: colors.ink, flex: 1 }]}
                numberOfLines={1}
              >
                {`${m.name} · ${m.done} day${m.done === 1 ? "" : "s"}${m.finished ? " · finished" : ""}`}
              </Text>
              <Pressable
                onPress={() => onCheer(m.userId)}
                disabled={m.cheered}
                accessibilityRole="button"
                accessibilityLabel={
                  m.cheered ? `Cheered ${m.name}` : `Cheer ${m.name}`
                }
                hitSlop={6}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                  opacity: m.cheered ? 0.6 : 1,
                }}
              >
                <Ionicons
                  name={m.cheered ? "heart" : "heart-outline"}
                  size={16}
                  color={hues.rose.ink}
                />
                <Text style={[type.caption, { color: hues.rose.ink }]}>
                  {m.cheered ? "Cheered" : "Cheer"}
                </Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
      {c.cheersToday ? (
        <Muted>{`${c.cheersToday} cheer${c.cheersToday === 1 ? "" : "s"} for you today`}</Muted>
      ) : null}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        {c.joinCode ? (
          <LinkButton
            label={`Invite family · code ${c.joinCode}`}
            onPress={() =>
              void Share.share({
                message: `Join my ${c.days}-day "${c.title}" challenge on DoctorX. Code: ${c.joinCode}`,
              }).catch(() => null)
            }
          />
        ) : (
          <View />
        )}
        <LinkButton label="Leave" tone="muted" onPress={onLeave} />
      </View>
    </Panel>
  );
}

/** Today in India time, from the dots (the one marked today, or done on today). */
function todayOf(c: ChallengeCardView) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return (
    c.me.dots.find((x) => x.state === "today")?.day ?? fmt.format(new Date())
  );
}
