import { useState } from "react";
import { Text, View } from "react-native";
import { Stack } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { DoctorOutcomes, OutcomeShares } from "@docbook/api-client";
import {
  Button,
  ChipRow,
  Muted,
  Notice,
  Panel,
  Pill,
  ScrollScreen,
  SectionTitle,
  StateView,
  type IconName,
} from "@/components/ui";
import { TileHeading } from "@/components/visit-extras";
import { api } from "@/lib/api";
import { formatIstDate } from "@/lib/format";
import { openDocbookHref } from "@/lib/routes";
import { colors, hues, type Hue } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

const DAYS = [
  { value: 30 as const, label: "30 days" },
  { value: 90 as const, label: "90 days" },
  { value: 180 as const, label: "180 days" },
];

const monthLabel = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, 1)).toLocaleString("en-GB", {
    month: "short",
    timeZone: "UTC",
  });
};

/** Doctor only: how patients felt three days after a visit. */
export default function OutcomesScreen() {
  const [days, setDays] = useState<30 | 90 | 180>(90);
  const data = useLoad<DoctorOutcomes>(() => api.doctorOutcomes(days), [days], {
    fallback: "Could not load outcomes.",
  });
  const [seen, setSeen] = useState<Record<string, boolean>>({});
  const o = data.data;

  async function mark(id: string, v: boolean) {
    setSeen((s) => ({ ...s, [id]: v }));
    await api
      .markFeelingSeen(id, v)
      .catch(() => setSeen((s) => ({ ...s, [id]: !v })));
  }

  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "Patient outcomes", headerTitle: "Patient outcomes" }}
      />
      <Muted>
        Three days after each visit, patients are asked how they feel. Only you
        see this.
      </Muted>
      <ChipRow options={DAYS} value={days} onChange={setDays} />
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {o ? (
          <>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <Kpi
                icon="happy-outline"
                hue="mint"
                value={pct(o.overall.betterPct)}
                label="Felt better"
              />
              <Kpi
                icon="remove-circle-outline"
                hue="amber"
                value={pct(o.overall.samePct)}
                label="About the same"
              />
              <Kpi
                icon="sad-outline"
                hue="rose"
                value={pct(o.overall.worsePct)}
                label="Felt worse"
              />
              <Kpi
                icon="people-outline"
                hue="sky"
                value={String(o.overall.answered)}
                label={
                  o.responseRate == null
                    ? "Answers"
                    : `Answers · ${o.responseRate}% replied`
                }
              />
            </View>
            {o.overall.answered < o.minSample ? (
              <Notice tone="sky" icon="information-circle-outline">
                {o.overall.answered === 0
                  ? "No answers yet. Patients are asked three days after each completed visit."
                  : `Only ${o.overall.answered} answer${o.overall.answered === 1 ? "" : "s"} so far. Percentages settle once about ${o.minSample} patients have answered.`}
              </Notice>
            ) : null}

            <Panel style={{ gap: 10 }}>
              <TileHeading
                icon="stats-chart-outline"
                hue="mint"
                title="Felt better, month by month"
              />
              <View
                style={{
                  flexDirection: "row",
                  gap: 8,
                  alignItems: "flex-end",
                  height: 120,
                }}
              >
                {o.months.map((m) => (
                  <View
                    key={m.month}
                    style={{ flex: 1, alignItems: "center", gap: 4 }}
                  >
                    <Text style={{ fontSize: 11, color: colors.muted }}>
                      {m.betterPct == null ? "" : `${m.betterPct}%`}
                    </Text>
                    <View
                      style={{
                        height: 72,
                        width: "100%",
                        justifyContent: "flex-end",
                      }}
                    >
                      <View
                        style={{
                          height: `${m.betterPct == null ? 4 : Math.max(6, m.betterPct)}%`,
                          backgroundColor:
                            m.betterPct == null ? colors.border : hues.mint.ink,
                          borderTopLeftRadius: 6,
                          borderTopRightRadius: 6,
                        }}
                      />
                    </View>
                    <Text style={{ fontSize: 11, color: colors.muted }}>
                      {monthLabel(m.month)}
                    </Text>
                  </View>
                ))}
              </View>
              <ShareBar s={o.overall} />
              <Muted>{`${o.completed} completed visit${o.completed === 1 ? "" : "s"}; ${o.asked} patient${o.asked === 1 ? " was" : "s were"} asked.`}</Muted>
              {o.byType.length > 1
                ? o.byType.map((t) => (
                    <Muted
                      key={t.label}
                    >{`${t.label}: ${t.shares.betterPct}% better (${t.shares.answered})`}</Muted>
                  ))
                : null}
            </Panel>

            <SectionTitle>Not feeling better</SectionTitle>
            {o.needsLook.length === 0 ? (
              <Notice>No one said they feel worse in the last 30 days.</Notice>
            ) : null}
            {o.needsLook.map((n) => {
              const isSeen = seen[n.appointmentId] ?? n.seen;
              return (
                <Panel
                  key={n.appointmentId}
                  style={{ gap: 8, opacity: isSeen ? 0.75 : 1 }}
                >
                  <TileHeading
                    icon="sad-outline"
                    hue="rose"
                    title={n.patient}
                    hint={`Visit ${formatIstDate(n.visitAt)} · answered ${formatIstDate(n.answeredAt)}`}
                  />
                  {n.note ? (
                    <View style={{ flexDirection: "row", gap: 6 }}>
                      <Ionicons
                        name="chatbox-ellipses-outline"
                        size={15}
                        color={hues.sky.ink}
                        style={{ marginTop: 2 }}
                      />
                      <Text style={{ flex: 1, color: colors.ink }}>
                        “{n.note}”
                      </Text>
                    </View>
                  ) : null}
                  {n.followUpBooked ? (
                    <Pill tone="mint" label="Booked again" />
                  ) : null}
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <Button
                      flex
                      compact
                      variant="ghost"
                      label="Patient"
                      onPress={() =>
                        openDocbookHref(
                          `/doctor/patients/${encodeURIComponent(n.patientKey)}`,
                          n.patient,
                        )
                      }
                    />
                    <Button
                      flex
                      compact
                      variant={isSeen ? "ghost" : "primary"}
                      label={isSeen ? "Handled · undo" : "Mark handled"}
                      onPress={() => void mark(n.appointmentId, !isSeen)}
                    />
                  </View>
                </Panel>
              );
            })}
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}

const pct = (v: number | null) => (v == null ? "–" : `${v}%`);

function ShareBar({ s }: { s: OutcomeShares }) {
  if (!s.answered) return null;
  return (
    <View
      style={{
        flexDirection: "row",
        height: 10,
        borderRadius: 999,
        overflow: "hidden",
      }}
      accessibilityLabel={`Better ${s.betterPct}%, same ${s.samePct}%, worse ${s.worsePct}%`}
    >
      <View style={{ flex: s.better, backgroundColor: hues.mint.ink }} />
      <View style={{ flex: s.same, backgroundColor: hues.amber.ink }} />
      <View style={{ flex: s.worse, backgroundColor: hues.rose.ink }} />
    </View>
  );
}

function Kpi({
  icon,
  hue,
  value,
  label,
}: {
  icon: IconName;
  hue: Hue;
  value: string;
  label: string;
}) {
  return (
    <View
      style={{
        width: "48%",
        flexGrow: 1,
        flexDirection: "row",
        gap: 8,
        alignItems: "center",
        backgroundColor: colors.panel,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: colors.border,
        padding: 10,
      }}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 10,
          backgroundColor: hues[hue].soft,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name={icon} size={17} color={hues[hue].ink} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 18 }}>
          {value}
        </Text>
        <Text style={{ color: colors.muted, fontSize: 11 }}>{label}</Text>
      </View>
    </View>
  );
}
