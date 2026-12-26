import { Text, View } from "react-native";
import { Stack } from "expo-router";
import type { ClinicOlderCareView } from "@docbook/api-client";
import { IconTile } from "@/components/habits";
import { ProgressBar } from "@/components/home-plans";
import {
  FlagTags,
  LastCall,
  OUTCOME_STYLE,
  Stat,
  StatGrid,
} from "@/components/older-care";
import {
  Muted,
  Notice,
  Panel,
  ScrollScreen,
  SectionTitle,
  StateView,
} from "@/components/ui";
import { api } from "@/lib/api";
import { colors, spacing, type } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

/** Plan M4: the clinic's older patients at home (owner only, read-only): falls, calls by outcome, per doctor. */
export default function ClinicOlderPatientsScreen() {
  const data = useLoad<ClinicOlderCareView>(
    () => api.getClinicOlderCare(),
    [],
    { fallback: "Could not load older patients." },
  );
  const v = data.data;
  const maxOutcome = Math.max(1, ...(v?.byOutcome ?? []).map((o) => o.count));
  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "Older patients", headerTitle: "Older patients" }}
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
                icon="people-outline"
                hue="mint"
                value={v.counts.tracked}
                label={`Followed (${v.counts.usingCheckin} use the check-in)`}
              />
              <Stat
                icon="walk-outline"
                hue="peach"
                value={v.counts.fallsMonth}
                label={`Falls noted in ${v.monthLabel}`}
              />
              <Stat
                icon="speedometer-outline"
                hue="amber"
                value={v.counts.highRisk}
                label="Higher fall-risk score"
              />
              <Stat
                icon="call-outline"
                hue="sky"
                value={v.counts.callsMonth}
                label={`Calls noted in ${v.monthLabel}`}
              />
            </StatGrid>

            <Panel style={{ gap: spacing.sm }}>
              <SectionTitle>How calls went in {v.monthLabel}</SectionTitle>
              {v.byOutcome.map((o) => (
                <View
                  key={o.key}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: spacing.sm,
                  }}
                >
                  <IconTile
                    icon={OUTCOME_STYLE[o.key].icon}
                    hue={OUTCOME_STYLE[o.key].hue}
                    size={28}
                  />
                  <Text
                    style={[type.footnote, { color: colors.ink, width: 120 }]}
                    numberOfLines={2}
                  >
                    {o.label}
                  </Text>
                  <ProgressBar
                    share={o.count / maxOutcome}
                    hue={OUTCOME_STYLE[o.key].hue}
                  />
                  <Text
                    style={[
                      type.footnote,
                      { color: colors.ink, width: 24, textAlign: "right" },
                    ]}
                  >
                    {o.count}
                  </Text>
                </View>
              ))}
            </Panel>

            {v.perDoctor.length ? (
              <Panel style={{ gap: spacing.sm }}>
                <SectionTitle>By doctor</SectionTitle>
                {v.perDoctor.map((d) => (
                  <View
                    key={d.doctor}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: spacing.md,
                    }}
                  >
                    <IconTile icon="person-outline" hue="sky" size={32} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[type.headline, { color: colors.ink }]}>
                        {d.doctor}
                      </Text>
                      <Muted>
                        {d.tracked} followed · {d.flagged} to look at ·{" "}
                        {d.calls} {d.calls === 1 ? "call" : "calls"}
                      </Muted>
                    </View>
                  </View>
                ))}
              </Panel>
            ) : null}

            <SectionTitle>May need a call ({v.flagged.length})</SectionTitle>
            {v.flagged.length ? (
              v.flagged.map((r) => (
                <Panel key={r.patientUserId} style={{ gap: spacing.sm }}>
                  <View
                    style={{
                      flexDirection: "row",
                      gap: spacing.md,
                      alignItems: "center",
                    }}
                  >
                    <IconTile icon="heart-half-outline" hue="peach" size={36} />
                    <View style={{ flex: 1 }}>
                      <Text style={[type.headline, { color: colors.ink }]}>
                        {r.name}
                      </Text>
                      <Muted>{r.doctor}</Muted>
                    </View>
                  </View>
                  <FlagTags flags={r.flags} />
                  <LastCall row={r} />
                </Panel>
              ))
            ) : (
              <Notice tone="mint">Nobody needs a call right now.</Notice>
            )}
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
