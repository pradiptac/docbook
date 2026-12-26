import { Text, View } from "react-native";
import { Stack } from "expo-router";
import type { ClinicMindCareView } from "@docbook/api-client";
import { IconTile } from "@/components/habits";
import { ProgressBar, Tag, TagRow } from "@/components/home-plans";
import { hoursLabel, MIND_OUTCOME_STYLE } from "@/components/mind";
import { Stat, StatGrid } from "@/components/older-care";
import {
  Button,
  Muted,
  Notice,
  Panel,
  ScrollScreen,
  SectionTitle,
  StateView,
} from "@/components/ui";
import { api } from "@/lib/api";
import { openWebPage } from "@/lib/routes";
import { colors, spacing, type } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

/** Check score this month, with the change from last month as a coloured tag. */
function Trend({ now, before }: { now: number | null; before: number | null }) {
  if (now == null) return <Muted>No checks this month yet.</Muted>;
  const diff = before == null ? null : Math.round((now - before) * 10) / 10;
  return (
    <TagRow>
      <Tag
        label={`Check score ${now}`}
        hue="lavender"
        icon="clipboard-outline"
      />
      {diff != null && diff !== 0 ? (
        <Tag
          label={`${diff > 0 ? "+" : ""}${diff} vs last month`}
          hue={diff < 0 ? "mint" : "peach"}
          icon={diff < 0 ? "trending-down-outline" : "trending-up-outline"}
        />
      ) : before != null ? (
        <Tag label="Same as last month" hue="teal" icon="remove-outline" />
      ) : null}
    </TagRow>
  );
}

/** Plan P: clinic owner's view of Calm mind: check scores, low days and sleep by doctor, calls and the camp template. */
export default function ClinicMindScreen() {
  const data = useLoad<ClinicMindCareView>(() => api.getClinicMindCare(), [], {
    fallback: "Could not load mind and sleep figures.",
  });
  const v = data.data;
  const t = v?.totals;
  return (
    <ScrollScreen>
      <Stack.Screen
        options={{
          title: "Mind and sleep care",
          headerTitle: "Mind and sleep care",
        }}
      />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {v && t ? (
          <>
            <StatGrid>
              <Stat
                icon="leaf-outline"
                hue="mint"
                value={t.using}
                label={`Using Calm mind (${t.sharing} share with their doctors)`}
              />
              <Stat
                icon="clipboard-outline"
                hue="lavender"
                value={t.checkHigh}
                label="High check score in the last 4 weeks"
              />
              <Stat
                icon="rainy-outline"
                hue="sky"
                value={t.lowRun}
                label="Several low days this week"
              />
              <Stat
                icon="bed-outline"
                hue="amber"
                value={t.sleepAvg == null ? "–" : hoursLabel(t.sleepAvg)}
                label={`Average sleep (${t.poorSleep} sleeping poorly)`}
              />
            </StatGrid>
            <TagRow>
              <Tag
                label={`${t.active} noted in the last 30 days`}
                hue="teal"
                icon="pulse-outline"
              />
              <Tag
                label={`${t.steady} steady`}
                hue="mint"
                icon="checkmark-circle-outline"
              />
              <Tag
                label={`${t.started} suggested at a visit`}
                hue="peach"
                icon="sparkles-outline"
              />
            </TagRow>
            <Notice tone="grey" icon="lock-closed-outline">
              Figures come only from patients who chose to share Calm mind with
              their doctors. Notes are never shown. The check score adds the two
              low-mood and two worry questions (0 to 12); 3 or more on either
              pair is high.
            </Notice>
            <Panel style={{ gap: spacing.sm }}>
              <View
                style={{
                  flexDirection: "row",
                  gap: spacing.md,
                  alignItems: "center",
                }}
              >
                <IconTile icon="people-outline" hue="teal" size={36} />
                <Text style={[type.headline, { color: colors.ink, flex: 1 }]}>
                  Across the clinic
                </Text>
              </View>
              <Trend now={t.checkAvgMonth} before={t.checkAvgLastMonth} />
            </Panel>
            <SectionTitle>By doctor</SectionTitle>
            {v.perDoctor.length ? (
              v.perDoctor.map((d) => (
                <Panel key={d.doctor} style={{ gap: spacing.sm }}>
                  <View
                    style={{
                      flexDirection: "row",
                      gap: spacing.md,
                      alignItems: "center",
                    }}
                  >
                    <IconTile icon="medkit-outline" hue="lavender" size={36} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[type.headline, { color: colors.ink }]}>
                        {d.doctor}
                      </Text>
                      <Muted>{`${d.sharing} sharing of ${d.using} · ${d.started} suggested · ${d.calls} call${d.calls === 1 ? "" : "s"} this month`}</Muted>
                    </View>
                  </View>
                  {d.checkHigh || d.lowRun || d.poorSleep ? (
                    <TagRow>
                      {d.checkHigh ? (
                        <Tag
                          label={`High check: ${d.checkHigh}`}
                          hue="lavender"
                          icon="clipboard-outline"
                        />
                      ) : null}
                      {d.lowRun ? (
                        <Tag
                          label={`Low days: ${d.lowRun}`}
                          hue="sky"
                          icon="rainy-outline"
                        />
                      ) : null}
                      {d.poorSleep ? (
                        <Tag
                          label={`Poor sleep: ${d.poorSleep}`}
                          hue="amber"
                          icon="bed-outline"
                        />
                      ) : null}
                    </TagRow>
                  ) : null}
                  <Trend now={d.checkAvgMonth} before={d.checkAvgLastMonth} />
                </Panel>
              ))
            ) : (
              <Notice tone="grey">Nobody is using Calm mind yet.</Notice>
            )}
            <SectionTitle>{`How calls went in ${v.monthLabel}`}</SectionTitle>
            {t.callsMonth ? (
              <Panel style={{ gap: spacing.sm }}>
                {v.byOutcome.map((o) => {
                  const S = MIND_OUTCOME_STYLE[o.key];
                  return (
                    <View
                      key={o.key}
                      style={{
                        flexDirection: "row",
                        gap: spacing.sm,
                        alignItems: "center",
                      }}
                    >
                      <IconTile icon={S.icon} hue={S.hue} size={28} />
                      <Text
                        style={[type.footnote, { color: colors.ink, flex: 1 }]}
                      >
                        {o.label}
                      </Text>
                      <View style={{ flexDirection: "row", width: 64 }}>
                        <ProgressBar
                          share={o.count / t.callsMonth}
                          hue={S.hue}
                        />
                      </View>
                      <Text
                        style={[
                          type.footnote,
                          { color: colors.ink, width: 28, textAlign: "right" },
                        ]}
                      >
                        {o.count}
                      </Text>
                    </View>
                  );
                })}
              </Panel>
            ) : (
              <Muted>No calls noted this month.</Muted>
            )}
            <Notice tone="lavender" icon="call-outline">
              Patients with a very hard day see the free Tele-MANAS helpline
              (14416) in the app.
            </Notice>
            <Panel style={{ gap: spacing.sm }}>
              <View
                style={{
                  flexDirection: "row",
                  gap: spacing.md,
                  alignItems: "center",
                }}
              >
                <IconTile icon="megaphone-outline" hue="peach" />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[type.headline, { color: colors.ink }]}>
                    {v.camp.title}
                  </Text>
                  <Muted>{v.camp.summary}</Muted>
                </View>
              </View>
              <Button
                variant="ghost"
                label="Plan a wellbeing camp"
                onPress={() =>
                  openWebPage(
                    "/clinic/events?template=mind",
                    "Camps and classes",
                  )
                }
              />
            </Panel>
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
