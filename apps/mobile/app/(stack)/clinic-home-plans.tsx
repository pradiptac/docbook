import { useState } from "react";
import { Text, View } from "react-native";
import { Stack } from "expo-router";
import type { ClinicHomePlansView } from "@docbook/api-client";
import { IconTile } from "@/components/habits";
import {
  KIND_HUE,
  KIND_ICON,
  ProgressBar,
  Tag,
  TagRow,
  shareHue,
} from "@/components/home-plans";
import {
  ChipRow,
  Muted,
  Panel,
  ScrollScreen,
  SectionTitle,
  StateView,
} from "@/components/ui";
import { api } from "@/lib/api";
import { colors, hues, spacing, type, type Hue } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "quiet", label: "Quiet" },
  { value: "exercise", label: "Exercise" },
  { value: "diet", label: "Diet" },
  { value: "ended", label: "Ended" },
] as const;

const STATUS: Record<string, { label: string; hue: Hue }> = {
  active: { label: "Running", hue: "teal" },
  upcoming: { label: "Starts soon", hue: "sky" },
  finished: { label: "Finished", hue: "mint" },
  done: { label: "Completed", hue: "mint" },
  stopped: { label: "Stopped", hue: "rose" },
};

/** Plan L4: home plans set by the clinic's doctors (owner only, read-only): who keeps up and who has gone quiet. */
export default function ClinicHomePlansScreen() {
  const [filter, setFilter] =
    useState<(typeof FILTERS)[number]["value"]>("all");
  const data = useLoad<ClinicHomePlansView>(
    () => api.getClinicHomePlans(),
    [],
    {
      fallback: "Could not load home plans.",
    },
  );
  const d = data.data;
  const rows = (d?.plans ?? []).filter((p) =>
    filter === "quiet"
      ? p.quiet
      : filter === "exercise" || filter === "diet"
        ? p.kind === filter
        : filter === "ended"
          ? p.status === "finished" ||
            p.status === "done" ||
            p.status === "stopped"
          : true,
  );
  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "Home plans", headerTitle: "Home plans" }}
      />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {d ? (
          <>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: spacing.sm,
              }}
            >
              <Stat
                icon="pulse-outline"
                hue="teal"
                label="Running"
                value={String(d.totals.running)}
                hint={`${d.totals.exercise} exercise · ${d.totals.diet} diet`}
              />
              <Stat
                icon="checkmark-done-outline"
                hue="mint"
                label="Keeping up"
                value={String(d.totals.onTrack)}
                hint={
                  d.totals.adherence != null
                    ? `${d.totals.adherence}% of days logged`
                    : "No days yet"
                }
              />
              <Stat
                icon="moon-outline"
                hue="amber"
                label="Gone quiet"
                value={String(d.totals.quiet)}
                hint="Nothing for 3 days"
              />
              <Stat
                icon="ribbon-outline"
                hue="lavender"
                label="Finished"
                value={String(d.totals.finished)}
                hint="Ran their full course"
              />
            </View>
            {d.byDoctor.length ? (
              <Panel style={{ gap: spacing.sm }}>
                <SectionTitle>By doctor</SectionTitle>
                {d.byDoctor.map((b) => (
                  <View
                    key={b.doctorProfileId}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: spacing.md,
                    }}
                  >
                    <IconTile icon="person-outline" hue="sky" size={32} />
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text
                        style={[
                          type.subhead,
                          { color: colors.ink, fontWeight: "600" },
                        ]}
                      >
                        {b.name}
                      </Text>
                      <Muted>{`${b.running} running · ${b.exercise} exercise · ${b.diet} diet${b.quiet ? ` · ${b.quiet} quiet` : ""}`}</Muted>
                    </View>
                    {b.adherence != null ? (
                      <Tag
                        label={`${b.adherence}%`}
                        hue={shareHue(b.adherence / 100)}
                      />
                    ) : null}
                  </View>
                ))}
              </Panel>
            ) : null}
            <ChipRow options={FILTERS} value={filter} onChange={setFilter} />
            {rows.length ? (
              rows.map((p) => {
                const s = STATUS[p.status] ?? STATUS.active!;
                return (
                  <Panel key={p.id} style={{ gap: spacing.sm }}>
                    <View
                      style={{
                        flexDirection: "row",
                        gap: spacing.md,
                        alignItems: "center",
                      }}
                    >
                      <IconTile
                        icon={KIND_ICON[p.kind]}
                        hue={KIND_HUE[p.kind]}
                        size={36}
                      />
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            type.subhead,
                            { color: colors.ink, fontWeight: "600" },
                          ]}
                        >
                          {p.patient}
                        </Text>
                        <Muted>{`${p.title} · ${p.doctor}`}</Muted>
                      </View>
                      <Tag label={s.label} hue={s.hue} />
                    </View>
                    {p.adherence != null ? (
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: spacing.sm,
                        }}
                      >
                        <ProgressBar share={p.adherence / 100} />
                        <Text
                          style={[type.caption, { color: colors.muted }]}
                        >{`${p.logged} days · ${p.adherence}%`}</Text>
                      </View>
                    ) : null}
                    <TagRow>
                      <Tag
                        label={`${p.startsLabel} – ${p.endsLabel}`}
                        hue="sky"
                        icon="calendar-outline"
                      />
                      {p.status === "active" ? (
                        <Tag
                          label={`Day ${p.dayNumber} of ${p.totalDays}`}
                          hue="lavender"
                        />
                      ) : null}
                      {p.quiet ? (
                        <Tag
                          label="Gone quiet"
                          hue="amber"
                          icon="moon-outline"
                        />
                      ) : null}
                      {p.lastLogLabel ? (
                        <Tag label={`Last log ${p.lastLogLabel}`} hue="mint" />
                      ) : null}
                    </TagRow>
                  </Panel>
                );
              })
            ) : (
              <Muted>No plans match this filter.</Muted>
            )}
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}

function Stat({
  icon,
  hue,
  label,
  value,
  hint,
}: {
  icon: React.ComponentProps<typeof IconTile>["icon"];
  hue: Hue;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Panel
      style={{
        flexBasis: "47%",
        flexGrow: 1,
        flexDirection: "row",
        gap: spacing.sm,
        alignItems: "center",
        padding: spacing.md,
      }}
    >
      <IconTile icon={icon} hue={hue} size={36} />
      <View style={{ flex: 1 }}>
        <Text style={[type.caption, { color: colors.muted }]}>{label}</Text>
        <Text style={[type.title, { color: hues[hue].ink }]}>{value}</Text>
        <Text style={[type.caption, { color: colors.muted }]} numberOfLines={1}>
          {hint}
        </Text>
      </View>
    </Panel>
  );
}
