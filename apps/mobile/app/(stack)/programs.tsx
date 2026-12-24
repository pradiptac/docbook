import { RefreshControl, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import type { ProgramDto } from "@docbook/api-client";
import {
  Button,
  Muted,
  Notice,
  Panel,
  Pill,
  Screen,
  StateView,
  type PillTone,
} from "@/components/ui";
import { MiniBars } from "@/components/practice";
import { api } from "@/lib/api";
import { formatIstDate } from "@/lib/format";
import { colors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";
import { useWorkspace } from "@/lib/workspace";

const STATUS: Record<ProgramDto["status"], { label: string; tone: PillTone }> =
  {
    on_track: { label: "On track", tone: "mint" },
    off_target: { label: "Off target", tone: "rose" },
    not_logging: { label: "Not logging", tone: "amber" },
    new: { label: "New", tone: "sky" },
  };

/** Care programmes: the patient's own, or the doctor's patients (needing attention first). */
export default function ProgramsScreen() {
  const { workspace } = useWorkspace();
  const doctor = workspace === "doctor";
  const list = useLoad(
    () => (doctor ? api.listDoctorPrograms() : api.listMyPrograms()),
    [doctor],
    {
      fallback: "Could not load programmes.",
    },
  );
  const rows = list.data ?? [];
  return (
    <Screen style={{ paddingBottom: 0 }}>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={list.refreshing}
            onRefresh={() => void list.reload()}
          />
        }
        contentContainerStyle={{ gap: 10, paddingBottom: 48 }}
      >
        <StateView
          loading={list.loading}
          error={list.error}
          onRetry={() => void list.reload()}
        >
          {rows.length === 0 ? (
            <Notice tone="grey" icon="pulse-outline">
              {doctor
                ? "No patients on a programme yet. Start one from a visit on the web."
                : "Your doctor can put you on a care programme for sugar, blood pressure, weight, thyroid or pregnancy. It shows here."}
            </Notice>
          ) : null}
          {!doctor && rows.some((p) => p.due) ? (
            <Notice tone="amber" icon="create-outline">
              A reading is due. Log it in your health record so your doctor sees
              how you are doing.
            </Notice>
          ) : null}
          {rows.map((p) => {
            const st = STATUS[p.status];
            return (
              <Panel key={p.id} style={{ gap: 8 }}>
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.ink, fontWeight: "700" }}>
                      {doctor ? p.patientName : p.label}
                    </Text>
                    <Muted>
                      {doctor ? `${p.label} · ` : `${p.doctorName} · `}since{" "}
                      {formatIstDate(p.startDate)}
                    </Muted>
                  </View>
                  <Pill label={st.label} tone={st.tone} />
                </View>
                {p.metrics.map((m) => (
                  <View key={m.metric} style={{ gap: 4 }}>
                    <Text style={{ color: colors.ink, fontSize: 13 }}>
                      {m.label} · target {m.target}
                      {m.inTargetPct != null
                        ? ` · ${m.inTargetPct}% in target`
                        : ""}
                    </Text>
                    {m.points.length > 1 ? (
                      <MiniBars
                        values={m.points}
                        hue={
                          m.inTargetPct != null && m.inTargetPct < 50
                            ? "rose"
                            : "teal"
                        }
                      />
                    ) : null}
                    <Muted>
                      {m.last
                        ? `Last: ${m.last.text} on ${formatIstDate(m.last.at)}`
                        : "No readings yet"}{" "}
                      · {m.readings} in 30 days
                    </Muted>
                  </View>
                ))}
                {p.note ? <Muted>Note: {p.note}</Muted> : null}
                {!doctor && p.due ? (
                  <Button
                    label={`Log ${p.logs}`}
                    compact
                    onPress={() => router.push("/health?tab=vitals")}
                  />
                ) : null}
              </Panel>
            );
          })}
        </StateView>
      </ScrollView>
    </Screen>
  );
}
