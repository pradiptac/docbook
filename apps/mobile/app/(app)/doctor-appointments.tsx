import { useMemo, useState } from "react";
import { RefreshControl, ScrollView, Text } from "react-native";
import { Redirect, router } from "expo-router";
import { QueueCard } from "@/components/queue-card";
import { ChipRow, ErrorText, Muted, Screen, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { dayChipLabel, istDays } from "@/lib/format";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";
import { canJoinVideo, joinVideoVisit } from "@/lib/video";
import { webScreenHref } from "@/lib/web-session";

const DAYS = istDays(16, -2);
const HIDDEN = new Set(["HELD", "EXPIRED"]);

/** Doctor's day list for any date, with queue steps, video and consult. */
export default function DoctorScheduleScreen() {
  const { roles } = useSession();
  const isDoctor = roles.includes("DOCTOR");
  const handle = useErrorHandler();
  const [date, setDate] = useState(DAYS[2]!);
  const [showCancelled, setShowCancelled] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const day = useLoad(() => api.listDoctorDayQueue({ date }), [date], {
    fallback: "Could not load your schedule.",
    enabled: isDoctor,
    pollMs: 60_000,
  });

  const rows = useMemo(
    () =>
      (day.data?.results ?? [])
        .filter((r) => !HIDDEN.has(r.status) && (showCancelled || r.status !== "CANCELLED"))
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    [day.data, showCancelled],
  );
  const cancelled = (day.data?.results ?? []).filter((r) => r.status === "CANCELLED").length;

  if (!isDoctor) return <Redirect href="/(app)" />;

  async function run(id: string, fn: () => Promise<unknown>, fallback: string) {
    setBusy(id);
    setError(null);
    try {
      await fn();
      await day.reload();
    } catch (err) {
      setError(handle(err, fallback));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen style={{ paddingBottom: 0, paddingTop: 8 }}>
      <ChipRow options={DAYS.map((d) => ({ value: d, label: dayChipLabel(d) }))} value={date} onChange={setDate} />
      <ErrorText>{error}</ErrorText>
      <ScrollView
        refreshControl={<RefreshControl refreshing={day.refreshing} onRefresh={() => void day.reload()} />}
        contentContainerStyle={{ gap: 10, paddingBottom: 48 }}
      >
        <StateView
          loading={day.loading}
          error={day.error}
          onRetry={() => void day.reload()}
          empty={rows.length === 0}
          emptyText="No visits booked for this day."
        >
          <Muted>
            {rows.length} visit{rows.length === 1 ? "" : "s"}
            {cancelled ? ` · ${cancelled} cancelled` : ""}
          </Muted>
          {rows.map((row) => (
            <QueueCard
              key={row.id}
              row={row}
              busy={busy === row.id}
              onAction={(a) => void run(row.id, () => api.queueTransition(row.id, a), "Queue update failed.")}
              extra={
                <>
                  {canJoinVideo(row) ? (
                    <Text style={{ color: colors.primary, fontWeight: "600" }} onPress={() => void run(row.id, () => joinVideoVisit(row.id), "Could not open the video room.")}>
                      Join video
                    </Text>
                  ) : null}
                  {row.status !== "CANCELLED" && row.status !== "NO_SHOW" ? (
                    <Text style={{ color: colors.primary, fontWeight: "600" }} onPress={() => router.push(webScreenHref(`/doctor/consult/${row.id}`, "Consultation"))}>
                      Consultation
                    </Text>
                  ) : null}
                  {["CHECKED_IN", "IN_CONSULTATION", "COMPLETED"].includes(row.status) ? (
                    <Text
                      style={{ color: colors.primary, fontWeight: "600" }}
                      onPress={() =>
                        router.push(
                          `/visit-certificate?visit=${row.id}&name=${encodeURIComponent(row.familyMember?.fullName ?? row.patient?.name ?? "")}&at=${encodeURIComponent(row.startsAt)}`,
                        )
                      }
                    >
                      Certificate
                    </Text>
                  ) : null}
                  {row.status === "COMPLETED" ? (
                    <Text style={{ color: colors.primary, fontWeight: "600" }} onPress={() => router.push(`/messages/${row.id}`)}>
                      Messages
                    </Text>
                  ) : null}
                </>
              }
            />
          ))}
          {cancelled ? (
            <Text style={{ color: colors.primary, fontWeight: "600", textAlign: "center", paddingVertical: 8 }} onPress={() => setShowCancelled((v) => !v)}>
              {showCancelled ? "Hide cancelled" : "Show cancelled"}
            </Text>
          ) : null}
        </StateView>
      </ScrollView>
    </Screen>
  );
}
