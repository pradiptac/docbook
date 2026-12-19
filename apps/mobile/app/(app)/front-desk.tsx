import { useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { Redirect, router } from "expo-router";
import type { FrontDeskBoard, FrontDeskRow } from "@docbook/api-client";
import { Button, ButtonRow, ErrorText, LinkButton, Muted, Notice, Panel, Pill, SectionTitle, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { formatIstShort, formatIstTime, minuteLabel } from "@/lib/format";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

/** Live front desk: who is in, who is waiting, call next, check in arrivals. */
export default function FrontDeskScreen() {
  const { roles } = useSession();
  const isClinic = roles.includes("CLINIC_OWNER") || roles.includes("CLINIC_STAFF") || roles.includes("SUPER_ADMIN");
  const handle = useErrorHandler();
  const board = useLoad<FrontDeskBoard>(() => api.getFrontDesk(), [], {
    fallback: "Could not load the front desk.",
    enabled: isClinic,
    pollMs: 20_000,
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  if (!isClinic) return <Redirect href="/(app)" />;

  async function run(key: string, fn: () => Promise<string | void>, fallback: string) {
    setBusy(key);
    setError(null);
    setNote(null);
    try {
      const msg = await fn();
      if (msg) setNote(msg);
      await board.reload();
    } catch (err) {
      setError(handle(err, fallback));
    } finally {
      setBusy(null);
    }
  }

  const b = board.data;
  return (
    <ScrollView
      contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 12, paddingBottom: 48 }}
      refreshControl={<RefreshControl refreshing={board.refreshing} onRefresh={() => void board.reload()} />}
    >
      <StateView loading={board.loading} error={board.error} onRetry={() => void board.reload()}>
        {b ? (
          <>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <Text style={{ flex: 1, color: colors.ink, fontWeight: "700", fontSize: 18 }}>{b.clinic.name}</Text>
              <Muted>Updated {formatIstTime(b.at)}</Muted>
            </View>
            <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
              <Pill label={`${b.totals.waiting} waiting`} tone="teal" />
              <Pill label={`${b.totals.inConsult} in room`} tone="mint" />
              <Pill label={`${b.totals.booked} still to come`} tone="grey" />
              <Pill label={`${b.totals.done} seen`} tone="grey" />
              {b.totals.noShow ? <Pill label={`${b.totals.noShow} missed`} tone="amber" /> : null}
            </View>
            {note ? <Notice>{note}</Notice> : null}
            <ErrorText>{error}</ErrorText>
            <ButtonRow>
              <Button label="Add walk-in" variant="ghost" compact flex onPress={() => router.push("/(app)/clinic-queue?walkin=1")} />
              <Button label="Staff roster" variant="ghost" compact flex onPress={() => router.push("/roster")} />
            </ButtonRow>

            <StateView loading={false} error={null} onRetry={() => undefined} empty={b.doctors.length === 0} emptyText="No visits today yet.">
              {b.doctors.map((g) => (
                <Panel key={g.doctor.id} style={{ gap: 8 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text style={{ flex: 1, color: colors.ink, fontWeight: "700", fontSize: 16 }}>{g.doctor.name}</Text>
                    {g.doctor.onBreak ? (
                      <Pill label={g.doctor.onBreak.until ? `Break till ${formatIstTime(g.doctor.onBreak.until)}` : "On a break"} tone="amber" />
                    ) : g.doctor.runningLateMin ? (
                      <Pill label={`${g.doctor.runningLateMin} min late`} tone="amber" />
                    ) : null}
                  </View>
                  <Text style={{ color: colors.ink }}>
                    In room: {g.current ? `${tokenOf(g.current)}${g.current.name}` : "nobody"}
                  </Text>
                  <Muted>
                    {g.waiting.length} waiting{g.waiting.length ? ` · about ${g.waitMin} min` : ""} · {g.done} seen
                    {g.noShow ? ` · ${g.noShow} missed` : ""}
                  </Muted>
                  {g.waiting.length ? (
                    <View style={{ gap: 4 }}>
                      {g.waiting.slice(0, 6).map((r) => (
                        <Text key={r.id} style={{ color: colors.ink }}>
                          {tokenOf(r)}
                          {r.name}
                          {r.walkIn ? " · walk-in" : ""}
                          {r.checkedInForm ? " · form done" : ""}
                        </Text>
                      ))}
                      {g.waiting.length > 6 ? <Muted>+{g.waiting.length - 6} more</Muted> : null}
                    </View>
                  ) : null}
                  <ButtonRow>
                    {g.doctor.onBreak ? (
                      <Button
                        label="Doctor is back"
                        compact
                        flex
                        loading={busy === `back:${g.doctor.id}`}
                        onPress={() => void run(`back:${g.doctor.id}`, async () => void (await api.endBreak(g.doctor.id)), "Could not end the break.")}
                      />
                    ) : (
                      <Button
                        label={g.waiting.length ? "Call next" : g.current ? "Finish visit" : "Call next"}
                        compact
                        flex
                        disabled={!g.waiting.length && !g.current}
                        loading={busy === `call:${g.doctor.id}`}
                        onPress={() =>
                          void run(
                            `call:${g.doctor.id}`,
                            async () => {
                              const r = await api.callNextToken(g.doctor.id);
                              return r.called
                                ? `${r.token != null ? `Token ${r.token}` : "Next patient"} called in for ${g.doctor.name}.`
                                : "Visit finished. Nobody else waiting.";
                            },
                            "Could not call the next patient.",
                          )
                        }
                      />
                    )}
                  </ButtonRow>
                  {g.booked.length ? (
                    <>
                      <SectionTitle>Still to arrive</SectionTitle>
                      {g.booked.slice(0, 8).map((r) => (
                        <ArrivalRow
                          key={r.id}
                          row={r}
                          busy={busy === r.id}
                          onCheckIn={() =>
                            void run(r.id, async () => {
                              await api.queueTransition(r.id, "check_in");
                              return `${r.name} checked in.`;
                            }, "Could not check in.")
                          }
                        />
                      ))}
                      {g.booked.length > 8 ? <Muted>+{g.booked.length - 8} more in the Queue tab</Muted> : null}
                    </>
                  ) : null}
                </Panel>
              ))}
            </StateView>

            {b.onDuty.length ? (
              <Panel>
                <SectionTitle>On duty today</SectionTitle>
                {b.onDuty.map((s, i) => (
                  <Text key={i} style={{ color: colors.ink }}>
                    {s.name} · {minuteLabel(s.startMin)} – {minuteLabel(s.endMin)}
                    {s.branch ? ` · ${s.branch}` : ""}
                  </Text>
                ))}
              </Panel>
            ) : null}
            <Muted>Refreshes every 20 seconds. Last {formatIstShort(b.at)}.</Muted>
          </>
        ) : null}
      </StateView>
    </ScrollView>
  );
}

function tokenOf(r: FrontDeskRow) {
  return r.token != null ? `#${r.token} ` : "";
}

function ArrivalRow({ row, busy, onCheckIn }: { row: FrontDeskRow; busy: boolean; onCheckIn: () => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: colors.ink, fontWeight: "600" }}>
          {tokenOf(row)}
          {row.name}
        </Text>
        <Text style={{ color: row.late ? colors.amber : colors.muted, fontSize: 13 }}>
          {formatIstTime(row.startsAt)}
          {row.late ? " · running late" : ""}
          {row.branch ? ` · ${row.branch}` : ""}
        </Text>
      </View>
      <LinkButton label={busy ? "…" : "Check in"} disabled={busy} onPress={onCheckIn} />
    </View>
  );
}
