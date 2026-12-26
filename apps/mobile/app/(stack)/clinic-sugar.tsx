import { Text, View } from "react-native";
import { Stack } from "expo-router";
import type { ClinicSugarCareView } from "@docbook/api-client";
import { IconTile } from "@/components/habits";
import { ProgressBar, Tag, TagRow } from "@/components/home-plans";
import { Stat, StatGrid } from "@/components/older-care";
import { SUGAR_OUTCOME_STYLE } from "@/components/sugar";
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

const rate = (p: number | null, n: number) =>
  p == null ? "None yet" : `${p}%${n ? ` of ${n}` : ""}`;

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

/** Plan Q: clinic owner's view of Steady sugar: control, lows and HbA1c by doctor, calls and the camp template. */
export default function ClinicSugarScreen() {
  const data = useLoad<ClinicSugarCareView>(
    () => api.getClinicSugarCare(),
    [],
    { fallback: "Could not load sugar and BP figures." },
  );
  const v = data.data;
  const t = v?.totals;
  return (
    <ScrollScreen>
      <Stack.Screen
        options={{
          title: "Sugar and BP care",
          headerTitle: "Sugar and BP care",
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
              Patients of your clinic&apos;s doctors who use Steady sugar: sugar
              and BP control for each doctor, lows, overdue HbA1c tests and how
              follow-up calls went.
            </Muted>
            <StatGrid>
              <Stat
                icon="water-outline"
                hue="rose"
                value={t.active}
                label={`Using Steady sugar (${t.diabetes} diabetes, ${t.bp} BP)`}
              />
              <Stat
                icon="trending-down-outline"
                hue="mint"
                value={
                  t.sugarControlled == null ? "–" : `${t.sugarControlled}%`
                }
                label={`Sugar mostly in range${t.sugarJudged ? ` (of ${t.sugarJudged})` : ""}`}
              />
              <Stat
                icon="pulse-outline"
                hue="sky"
                value={t.bpControlled == null ? "–" : `${t.bpControlled}%`}
                label={`BP mostly in range${t.bpJudged ? ` (of ${t.bpJudged})` : ""}`}
              />
              <Stat
                icon="flask-outline"
                hue="amber"
                value={t.a1cDue}
                label={`HbA1c due${t.a1cAvg != null ? ` (average ${t.a1cAvg}%)` : ""}`}
              />
            </StatGrid>
            <TagRow>
              <Tag
                label={`${t.needHelp} may need a call`}
                hue="lavender"
                icon="call-outline"
              />
              <Tag
                label={`${t.lows} had a low in 2 weeks`}
                hue="sky"
                icon="trending-down-outline"
              />
              <Tag
                label={`${t.started} started at a visit`}
                hue="teal"
                icon="sparkles-outline"
              />
              <Tag
                label={`${t.steady} steady`}
                hue="mint"
                icon="checkmark-circle-outline"
              />
            </TagRow>
            <Notice tone="grey" icon="information-circle-outline">
              {`Mostly in range means ${v.controlledPct}% or more of readings in the last 14 days sit within the patient's targets, with at least 3 readings. HbA1c is due 3 months after the last test; the average uses tests from the last 6 months.`}
            </Notice>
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
                    <Text
                      style={[type.headline, { color: colors.ink, flex: 1 }]}
                    >
                      {d.doctor}
                    </Text>
                  </View>
                  <TagRow>
                    <Tag
                      label={`${d.active} using`}
                      hue="rose"
                      icon="water-outline"
                    />
                    {d.started ? (
                      <Tag
                        label={`${d.started} started at a visit`}
                        hue="teal"
                        icon="sparkles-outline"
                      />
                    ) : null}
                    {d.lows ? (
                      <Tag
                        label={`${d.lows} with lows`}
                        hue="sky"
                        icon="trending-down-outline"
                      />
                    ) : null}
                    {d.a1cDue ? (
                      <Tag
                        label={`${d.a1cDue} HbA1c due`}
                        hue="amber"
                        icon="flask-outline"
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
                      icon="water-outline"
                      hue="mint"
                      label="Sugar in range"
                      value={rate(d.sugarControlled, d.sugarJudged)}
                    />
                    <Figure
                      icon="pulse-outline"
                      hue="sky"
                      label="BP in range"
                      value={rate(d.bpControlled, d.bpJudged)}
                    />
                    {d.a1cAvg != null ? (
                      <Figure
                        icon="flask-outline"
                        hue="amber"
                        label="HbA1c average"
                        value={`${d.a1cAvg}%`}
                      />
                    ) : null}
                  </View>
                </Panel>
              ))
            ) : (
              <Muted>Nobody is using Steady sugar yet.</Muted>
            )}
            <SectionTitle>{`How calls went in ${v.monthLabel}`}</SectionTitle>
            {t.callsMonth ? (
              <Panel style={{ gap: spacing.sm }}>
                {v.byOutcome.map((o) => {
                  const S = SUGAR_OUTCOME_STYLE[o.key];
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
                    Run a sugar and BP check camp
                  </Text>
                  <Muted>{`A ready-made camp: “${v.camp.summary}”. Pick the date, branch and seats, then publish.`}</Muted>
                </View>
              </View>
              <Button
                variant="ghost"
                label="Use the template"
                onPress={() =>
                  openWebPage(
                    "/clinic/events?template=sugar",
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
