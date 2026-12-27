import { useState } from "react";
import { Alert, RefreshControl, ScrollView, Text, View } from "react-native";
import { Redirect, router } from "expo-router";
import {
  BREAK_MINUTES,
  BREAK_REASON_LABELS,
  RUNNING_LATE_CHOICES,
  type BreakMinutes,
  type BreakReason,
  type QuickBlockPreset,
} from "@docbook/api-client";
import { QueueCard, type QueueAction } from "@/components/queue-card";
import { MorningBriefCard } from "@/components/doctor-tools";
import {
  Button,
  ChipRow,
  ErrorText,
  Label,
  ListRow,
  Muted,
  Notice,
  Panel,
  Pill,
  RowGroup,
  SectionTitle,
  StateView,
} from "@/components/ui";
import { api } from "@/lib/api";
import { formatIstTime, istIsoDate } from "@/lib/format";
import { useSession } from "@/lib/session";
import { colors, hues, type Hue } from "@/lib/theme";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useErrorHandler, useLoad } from "@/lib/use-load";
import { webScreenHref } from "@/lib/web-session";

const ACTIVE = new Set(["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"]);
const BLOCKS: Array<{ preset: QuickBlockPreset; label: string }> = [
  { preset: "rest_of_today", label: "Rest of today" },
  { preset: "today", label: "All of today" },
  { preset: "tomorrow", label: "Tomorrow" },
  { preset: "next_7_days", label: "Next 7 days" },
];

/** Doctor's day: queue, short breaks, running late and quick leave. */
export default function DoctorHomeScreen() {
  const { roles } = useSession();
  const isDoctor = roles.includes("DOCTOR");
  const handle = useErrorHandler();
  const today = istIsoDate();
  const data = useLoad(
    async () => {
      const [doctor, brk, queue, late] = await Promise.all([
        api.getDoctorMe(),
        api.getBreak(),
        api.listDoctorDayQueue({ date: today }),
        api.getRunningLate(),
      ]);
      return { doctor, brk: brk.break, queue: queue.results, late: late.runningLate };
    },
    [today],
    { fallback: "Could not load your day.", enabled: isDoctor, pollMs: 60_000 },
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [minutes, setMinutes] = useState<BreakMinutes | 0>(15);
  const [reason, setReason] = useState<BreakReason>("personal");

  if (!isDoctor) return <Redirect href="/(app)" />;

  async function run(key: string, fn: () => Promise<string | void>, fallback: string) {
    setBusy(key);
    setError(null);
    setNote(null);
    try {
      const msg = await fn();
      if (msg) setNote(msg);
      await data.reload();
    } catch (err) {
      setError(handle(err, fallback));
    } finally {
      setBusy(null);
    }
  }

  const queue = data.data?.queue ?? [];
  const active = queue.filter((r) => ACTIVE.has(r.status));
  const done = queue.filter((r) => r.status === "COMPLETED").length;
  const brk = data.data?.brk;
  const lateMin = data.data?.late.minutes ?? null;

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 12, paddingBottom: 48 }}
      refreshControl={<RefreshControl refreshing={data.refreshing} onRefresh={() => void data.reload()} />}
    >
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {data.data ? (
          <>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text style={{ flex: 1, fontSize: 20, fontWeight: "700", color: colors.ink }}>{data.data.doctor.displayName}</Text>
              <Pill
                label={data.data.doctor.verificationStatus === "APPROVED" ? "Verified" : data.data.doctor.verificationStatus.replace(/_/g, " ").toLowerCase()}
                tone={data.data.doctor.verificationStatus === "APPROVED" ? "mint" : "amber"}
              />
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Stat label="Waiting" value={active.length} icon="hourglass-outline" hue="amber" />
              <Stat label="Seen" value={done} icon="checkmark-circle-outline" hue="mint" />
              <Stat label="Today" value={queue.length} icon="calendar-outline" hue="sky" />
            </View>
            {note ? <Notice>{note}</Notice> : null}
            <ErrorText>{error}</ErrorText>
            <MorningBriefCard />

            {/* Short break */}
            <Panel>
              <Label>Take a short break</Label>
              {brk ? (
                <>
                  <Notice icon="cafe-outline">
                    On a break{brk.reasonLabel ? ` (${brk.reasonLabel.toLowerCase()})` : ""}
                    {brk.until ? ` until ${formatIstTime(brk.until)}` : " until you're back"}. Waiting patients were told.
                  </Notice>
                  <Button label="I'm back" loading={busy === "back"} onPress={() => void run("back", async () => {
                    const r = await api.endBreak();
                    return r.notified ? `Welcome back. ${r.notified} patient${r.notified === 1 ? "" : "s"} told.` : "Welcome back.";
                  }, "Could not end the break.")} />
                </>
              ) : (
                <>
                  <ChipRow
                    options={[...BREAK_MINUTES.map((m) => ({ value: m as BreakMinutes | 0, label: `${m} min` })), { value: 0 as const, label: "Until I'm back" }]}
                    value={minutes}
                    onChange={setMinutes}
                  />
                  <ChipRow
                    options={(Object.keys(BREAK_REASON_LABELS) as BreakReason[]).map((k) => ({ value: k, label: BREAK_REASON_LABELS[k] }))}
                    value={reason}
                    onChange={setReason}
                  />
                  <Button
                    label="Start break"
                    variant="ghost"
                    loading={busy === "break"}
                    onPress={() =>
                      void run(
                        "break",
                        async () => {
                          const r = await api.startBreak({ minutes: minutes || null, reason });
                          return r.notified
                            ? `Break started. ${r.notified} patient${r.notified === 1 ? "" : "s"} due soon were told gently.`
                            : "Break started.";
                        },
                        "Could not start the break.",
                      )
                    }
                  />
                </>
              )}
            </Panel>

            {/* Running late */}
            <Panel>
              <Label>Running late?</Label>
              {lateMin ? (
                <Notice icon="time-outline">
                  Patients know you're about {lateMin} min late
                  {data.data.late.until ? ` (until ${formatIstTime(data.data.late.until)})` : ""}. Tap "On time" when you've caught up.
                </Notice>
              ) : (
                <Muted>You're on time. Today's patients get a gentle heads-up if you choose a delay. No need for them to rebook.</Muted>
              )}
              <ChipRow
                options={[...RUNNING_LATE_CHOICES.map((m) => ({ value: m as number, label: `${m} min` })), { value: 0, label: "On time" }]}
                value={lateMin ?? 0}
                onChange={(m) =>
                  m === (lateMin ?? 0) ? undefined : void run(
                    "late",
                    async () => {
                      const r = await api.setRunningLate(m || null);
                      return m ? `Patients told you're about ${m} min late (${r.notified} notified).` : "Marked as on time.";
                    },
                    "Could not update.",
                  )
                }
              />
            </Panel>

            {/* Not available */}
            <Panel>
              <Label>Not available</Label>
              <Muted>Closes booking. Existing visits stay; you'll see who to call.</Muted>
              <ChipRow
                options={BLOCKS.map((b) => ({ value: b.preset, label: b.label }))}
                value={null}
                onChange={(preset) => {
                  const label = BLOCKS.find((b) => b.preset === preset)?.label ?? "";
                  Alert.alert(`Close booking: ${label.toLowerCase()}?`, "New patients won't be able to book these times.", [
                    { text: "Cancel", style: "cancel" },
                    {
                      text: "Close booking",
                      onPress: () =>
                        void run(
                          "block",
                          async () => {
                            const r = await api.quickBlock(preset);
                            return r.affectedAppointments
                              ? `Booking closed. ${r.affectedAppointments} existing visit${r.affectedAppointments === 1 ? "" : "s"} still booked; see Schedule.`
                              : "Booking closed for those days.";
                          },
                          "Could not close booking.",
                        ),
                    },
                  ]);
                }}
              />
              <Button label="Leave & custom hours" variant="ghost" compact onPress={() => router.push("/schedule-exceptions")} />
            </Panel>

            <SectionTitle>Now and next</SectionTitle>
            <StateView loading={false} error={null} onRetry={() => undefined} empty={active.length === 0} emptyText="Nobody waiting right now.">
              {active.slice(0, 5).map((row) => (
                <QueueCard
                  key={row.id}
                  row={row}
                  busy={busy === row.id}
                  onAction={(a: QueueAction) => void run(row.id, async () => void (await api.queueTransition(row.id, a)), "Queue update failed.")}
                  extra={
                    row.status === "IN_CONSULTATION" || row.status === "CHECKED_IN" ? (
                      <Text
                        onPress={() => router.push(webScreenHref(`/doctor/consult/${row.id}`, "Consultation"))}
                        style={{ color: colors.primary, fontWeight: "600" }}
                      >
                        Open consultation
                      </Text>
                    ) : undefined
                  }
                />
              ))}
              {active.length > 5 ? (
                <Button label={`See all ${active.length}`} variant="ghost" onPress={() => router.push("/(app)/doctor-appointments")} />
              ) : null}
            </StateView>

            <RowGroup title="Practice">
              <ListRow icon="flash-outline" title="Instant consults" onPress={() => router.push("/instant")} />
              <ListRow icon="document-text-outline" title="Prescriptions" onPress={() => router.push("/prescriptions")} />
              <ListRow icon="star-outline" title="Reviews" onPress={() => router.push("/manage-reviews?kind=doctor")} />
              <ListRow icon="wallet-outline" title="Earnings" external onPress={() => router.push(webScreenHref("/doctor/earnings", "Earnings"))} />
            </RowGroup>
          </>
        ) : null}
      </StateView>
    </ScrollView>
  );
}

function Stat({ label, value, icon, hue }: { label: string; value: number; icon: keyof typeof Ionicons.glyphMap; hue: Hue }) {
  return (
    <View
      style={{
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: colors.panel,
        borderRadius: 18,
        padding: 10,
        gap: 8,
        boxShadow: "0px 6px 20px rgba(20, 70, 66, 0.07)",
      }}
      accessible
      accessibilityLabel={`${label}: ${value}`}
    >
      <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: hues[hue].soft, alignItems: "center", justifyContent: "center" }}>
        <Ionicons name={icon} size={17} color={hues[hue].ink} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.ink, fontSize: 20, fontWeight: "600", fontVariant: ["tabular-nums"] }}>{value}</Text>
        <Text style={{ color: colors.muted, fontSize: 12, fontWeight: "500" }} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </View>
  );
}
