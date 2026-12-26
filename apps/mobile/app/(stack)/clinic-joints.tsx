import { Text, View } from "react-native";
import { Stack } from "expo-router";
import type { ClinicJointCareView } from "@docbook/api-client";
import { IconTile } from "@/components/habits";
import { ProgressBar, Tag, TagRow } from "@/components/home-plans";
import { JOINT_OUTCOME_STYLE, JT_BAND_STYLE } from "@/components/joints";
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

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** A small coloured figure: icon tile beside the label and value. */
function Figure({
  icon,
  hue,
  label,
  value,
}: {
  icon: React.ComponentProps<typeof IconTile>["icon"];
  hue: React.ComponentProps<typeof IconTile>["hue"];
  label: string;
  value: string;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        gap: spacing.sm,
        alignItems: "center",
        flexBasis: "47%",
        flexGrow: 1,
      }}
    >
      <IconTile icon={icon} hue={hue} size={28} />
      <View style={{ flex: 1 }}>
        <Text style={[type.caption, { color: colors.muted }]}>{label}</Text>
        <Text style={[type.footnote, { color: colors.ink, fontWeight: "600" }]}>
          {value}
        </Text>
      </View>
    </View>
  );
}

/** Plan R: clinic owner's view of Easy joints: pain, warning signs and reviews by doctor, calls and the camp template. */
export default function ClinicJointsScreen() {
  const data = useLoad<ClinicJointCareView>(
    () => api.getClinicJointCare(),
    [],
    { fallback: "Could not load joint and back care figures." },
  );
  const v = data.data;
  const t = v?.totals;
  const tb = t?.avgBand ? JT_BAND_STYLE[t.avgBand] : null;
  return (
    <ScrollScreen>
      <Stack.Screen
        options={{
          title: "Joint and back care",
          headerTitle: "Joint and back care",
        }}
      />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {v && t ? (
          <>
            <Muted>
              Patients of your clinic&apos;s doctors who use Easy joints:
              average pain and exercise days for each doctor, warning signs,
              reviews due and how follow-up calls went.
            </Muted>
            <StatGrid>
              <Stat
                icon="body-outline"
                hue="teal"
                value={t.active}
                label={`Using Easy joints (${t.started} started at a visit)`}
              />
              <Stat
                icon={tb ? tb.icon : "speedometer-outline"}
                hue={tb ? tb.hue : "sky"}
                value={t.avgPain == null ? "None yet" : `${t.avgPain}/10`}
                label={`Average pain this week (of ${t.judged})`}
              />
              <Stat
                icon="warning-outline"
                hue="rose"
                value={t.warning}
                label={`Warning sign in 2 weeks (${t.rising} pain going up)`}
              />
              <Stat
                icon="calendar-outline"
                hue="amber"
                value={t.reviewDue}
                label="Review due"
              />
            </StatGrid>
            <TagRow>
              <Tag
                label={`${t.needHelp} may need a call`}
                hue="lavender"
                icon="call-outline"
              />
              <Tag
                label={`${t.steady} steady`}
                hue="mint"
                icon="checkmark-circle-outline"
              />
              <Tag
                label={
                  t.exerciseAvg == null
                    ? "No exercise days yet"
                    : `${t.exerciseAvg} exercise days a week`
                }
                hue="peach"
                icon="barbell-outline"
              />
            </TagRow>
            <Notice tone="grey" icon="information-circle-outline">
              Pain is each patient&apos;s own 0 to 10 score, averaged over the
              last 7 days. Pain going up means the weekly average rose by 2 or
              more, or 3 hard days out of the last 4 noted. Exercise days are
              out of the last 7.
            </Notice>
            <SectionTitle>By doctor</SectionTitle>
            {v.perDoctor.length ? (
              v.perDoctor.map((d) => {
                const b = d.avgBand ? JT_BAND_STYLE[d.avgBand] : null;
                return (
                  <Panel key={d.doctor} style={{ gap: spacing.sm }}>
                    <View
                      style={{
                        flexDirection: "row",
                        gap: spacing.md,
                        alignItems: "center",
                      }}
                    >
                      <IconTile
                        icon="medkit-outline"
                        hue="lavender"
                        size={36}
                      />
                      <Text
                        style={[type.headline, { color: colors.ink, flex: 1 }]}
                      >
                        {d.doctor}
                      </Text>
                    </View>
                    <TagRow>
                      <Tag
                        label={`${d.active} using`}
                        hue="teal"
                        icon="body-outline"
                      />
                      {d.started ? (
                        <Tag
                          label={`${d.started} started at a visit`}
                          hue="lavender"
                          icon="sparkles-outline"
                        />
                      ) : null}
                      {d.warning ? (
                        <Tag
                          label={plural(d.warning, "warning sign")}
                          hue="rose"
                          icon="warning-outline"
                        />
                      ) : null}
                      {d.rising ? (
                        <Tag
                          label={`${d.rising} pain going up`}
                          hue="amber"
                          icon="trending-up-outline"
                        />
                      ) : null}
                      {d.reviewDue ? (
                        <Tag
                          label={`${d.reviewDue} review due`}
                          hue="amber"
                          icon="calendar-outline"
                        />
                      ) : null}
                      <Tag
                        label={plural(d.calls, "call")}
                        hue="peach"
                        icon="call-outline"
                      />
                    </TagRow>
                    <View
                      style={{
                        flexDirection: "row",
                        flexWrap: "wrap",
                        gap: spacing.sm,
                      }}
                    >
                      <Figure
                        icon={b ? b.icon : "speedometer-outline"}
                        hue={b ? b.hue : "sky"}
                        label="Average pain"
                        value={
                          d.avgPain == null
                            ? "None yet"
                            : `${d.avgPain}/10${d.avgBand ? ` · ${d.avgBand[0]!.toUpperCase()}${d.avgBand.slice(1)}` : ""}`
                        }
                      />
                      <Figure
                        icon="barbell-outline"
                        hue="peach"
                        label="Exercise days"
                        value={
                          d.exerciseAvg == null
                            ? "None yet"
                            : `${d.exerciseAvg}/7 on average`
                        }
                      />
                    </View>
                  </Panel>
                );
              })
            ) : (
              <Muted>Nobody is using Easy joints yet.</Muted>
            )}
            <SectionTitle>{`How calls went in ${v.monthLabel}`}</SectionTitle>
            {t.callsMonth ? (
              <Panel style={{ gap: spacing.sm }}>
                {v.byOutcome.map((o) => {
                  const S = JOINT_OUTCOME_STYLE[o.key];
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
                    Run a joint and back care camp
                  </Text>
                  <Muted>{`A ready-made camp: “${v.camp.summary}”. Pick the date, branch and seats, then publish.`}</Muted>
                </View>
              </View>
              <Button
                variant="ghost"
                label="Use the template"
                onPress={() =>
                  openWebPage(
                    "/clinic/events?template=joints",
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
