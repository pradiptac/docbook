import { Text, View } from "react-native";
import { Stack } from "expo-router";
import type { ClinicBreatheCareView } from "@docbook/api-client";
import { BREATHE_OUTCOME_STYLE } from "@/components/breathe";
import { IconTile } from "@/components/habits";
import { ProgressBar, Tag, TagRow } from "@/components/home-plans";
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

const rate = (r: number | null) => (r == null ? "–" : `${r}%`);

/** Plan O4: clinic owner's view of patients with a breathing plan: control, red days and calls per doctor, and the camp template. */
export default function ClinicBreathingScreen() {
  const data = useLoad<ClinicBreatheCareView>(
    () => api.getClinicBreatheCare(),
    [],
    { fallback: "Could not load breathing care figures." },
  );
  const v = data.data;
  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "Breathing care", headerTitle: "Breathing care" }}
      />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {v ? (
          <>
            <StatGrid>
              <Stat
                icon="cloud-outline"
                hue="sky"
                value={v.totals.active}
                label={`With a plan (${v.totals.asthma} asthma, ${v.totals.copd} COPD)`}
              />
              <Stat
                icon="help-buoy-outline"
                hue="amber"
                value={v.totals.needHelp}
                label="Red or amber days, poor control or no check"
              />
              <Stat
                icon="alert-circle-outline"
                hue="rose"
                value={v.totals.redWeek}
                label="Red day this week"
              />
              <Stat
                icon="checkmark-circle-outline"
                hue="mint"
                value={rate(v.totals.wellRate)}
                label={`Well controlled (${v.totals.well} of ${v.totals.checked} checked)`}
              />
            </StatGrid>
            {v.totals.checked ? (
              <Panel style={{ gap: spacing.sm }}>
                <SectionTitle>Monthly breathing check</SectionTitle>
                <TagRow>
                  <Tag
                    label={`Well controlled: ${v.totals.well}`}
                    hue="mint"
                    icon="checkmark-circle-outline"
                  />
                  <Tag
                    label={`Partly: ${v.totals.partly}`}
                    hue="amber"
                    icon="remove-circle-outline"
                  />
                  <Tag
                    label={`Not well controlled: ${v.totals.poor}`}
                    hue="rose"
                    icon="trending-down-outline"
                  />
                </TagRow>
              </Panel>
            ) : null}
            {v.totals.reviewDue ? (
              <Notice tone="lavender" icon="calendar-outline">
                {`${v.totals.reviewDue} plan${v.totals.reviewDue === 1 ? "" : "s"} not reviewed by a doctor for 6 months.`}
              </Notice>
            ) : null}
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
                      <Muted>{`${d.active} with a plan · ${d.started} started · ${d.calls} call${d.calls === 1 ? "" : "s"} this month`}</Muted>
                    </View>
                  </View>
                  {d.redWeek || d.needHelp || d.reviewDue ? (
                    <TagRow>
                      {d.redWeek ? (
                        <Tag
                          label={`Red this week: ${d.redWeek}`}
                          hue="rose"
                          icon="alert-circle-outline"
                        />
                      ) : null}
                      {d.needHelp ? (
                        <Tag
                          label={`Need help: ${d.needHelp}`}
                          hue="amber"
                          icon="help-buoy-outline"
                        />
                      ) : null}
                      {d.reviewDue ? (
                        <Tag
                          label={`Review due: ${d.reviewDue}`}
                          hue="lavender"
                          icon="calendar-outline"
                        />
                      ) : null}
                    </TagRow>
                  ) : null}
                  <Muted>{`Well controlled: ${rate(d.wellRate)} (${d.well} of ${d.checked} checked)`}</Muted>
                  <View style={{ flexDirection: "row" }}>
                    <ProgressBar share={(d.wellRate ?? 0) / 100} hue="mint" />
                  </View>
                </Panel>
              ))
            ) : (
              <Notice tone="grey">
                No doctor has a patient with a breathing plan yet.
              </Notice>
            )}
            <SectionTitle>{`Calls in ${v.monthLabel}`}</SectionTitle>
            {v.totals.callsMonth ? (
              <TagRow>
                {v.byOutcome
                  .filter((o) => o.count)
                  .map((o) => (
                    <Tag
                      key={o.key}
                      label={`${o.label}: ${o.count}`}
                      hue={BREATHE_OUTCOME_STYLE[o.key].hue}
                      icon={BREATHE_OUTCOME_STYLE[o.key].icon}
                    />
                  ))}
              </TagRow>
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
                    {v.camp.title}
                  </Text>
                  <Muted>{v.camp.summary}</Muted>
                </View>
              </View>
              <Button
                variant="ghost"
                label="Plan a breathing camp"
                onPress={() =>
                  openWebPage(
                    "/clinic/events?template=breathe",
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
