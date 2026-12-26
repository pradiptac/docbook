import { Text, View } from "react-native";
import { Stack } from "expo-router";
import type { ClinicQuitCareView } from "@docbook/api-client";
import { IconTile } from "@/components/habits";
import { ProgressBar, Tag, TagRow } from "@/components/home-plans";
import { Stat, StatGrid } from "@/components/older-care";
import { QUIT_OUTCOME_STYLE } from "@/components/quit";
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

/** Plan N4: clinic owner's view of people trying to quit tobacco: quit rates, staying quit, calls and the camp template. */
export default function ClinicQuitSupportScreen() {
  const data = useLoad<ClinicQuitCareView>(() => api.getClinicQuitCare(), [], {
    fallback: "Could not load quit tobacco figures.",
  });
  const v = data.data;
  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "Quit tobacco", headerTitle: "Quit tobacco" }}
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
                icon="leaf-outline"
                hue="mint"
                value={v.totals.trying}
                label={`Trying to quit (${v.totals.started} started by a doctor)`}
              />
              <Stat
                icon="help-buoy-outline"
                hue="amber"
                value={v.totals.needHelp}
                label="Slipped, back to using or not ticking"
              />
              <Stat
                icon="trending-up-outline"
                hue="sky"
                value={rate(v.totals.rate30)}
                label={`Quit at 30 days (${v.totals.quit30} of ${v.totals.eligible30})`}
              />
              <Stat
                icon="checkmark-circle-outline"
                hue="teal"
                value={rate(v.totals.rate90)}
                label={`Quit at 90 days (${v.totals.quit90} of ${v.totals.eligible90})`}
              />
            </StatGrid>
            <Muted>
              Quit at 30 or 90 days counts people whose quit date is at least
              that long ago, whose plan is still on and who had no slip in the
              last 7 days.
            </Muted>
            {v.totals.stay6.asked || v.totals.stay12.asked ? (
              <Panel style={{ gap: spacing.sm }}>
                <SectionTitle>
                  Still tobacco-free, in their own words
                </SectionTitle>
                <TagRow>
                  <Tag
                    label={`6 months: ${v.totals.stay6.free} of ${v.totals.stay6.asked}`}
                    hue="mint"
                    icon="calendar-outline"
                  />
                  <Tag
                    label={`1 year: ${v.totals.stay12.free} of ${v.totals.stay12.asked}`}
                    hue="teal"
                    icon="calendar-outline"
                  />
                </TagRow>
              </Panel>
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
                      <Muted>{`${d.trying} trying · ${d.started} started · ${d.calls} call${d.calls === 1 ? "" : "s"} this month`}</Muted>
                    </View>
                  </View>
                  <Muted>{`30 days: ${rate(d.rate30)}`}</Muted>
                  <ProgressBar share={(d.rate30 ?? 0) / 100} hue="sky" />
                  <Muted>{`90 days: ${rate(d.rate90)}`}</Muted>
                  <ProgressBar share={(d.rate90 ?? 0) / 100} hue="teal" />
                </Panel>
              ))
            ) : (
              <Notice tone="grey">
                No doctor has a patient trying to quit yet.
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
                      hue={QUIT_OUTCOME_STYLE[o.key].hue}
                      icon={QUIT_OUTCOME_STYLE[o.key].icon}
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
                label="Plan a quit tobacco camp"
                onPress={() =>
                  openWebPage(
                    "/clinic/events?template=quit",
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
