import { useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { ApiClientError, type DoctorInstantQueue } from "@docbook/api-client";
import { Button, ChipRow, ErrorText, Label, ListRow, Muted, Notice, Panel, RowGroup, StateView, ToggleRow } from "@/components/ui";
import { api } from "@/lib/api";
import { formatIstShort, formatIstTime, rupees } from "@/lib/format";
import { useT } from "@/lib/i18n/locale";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const HOURS = [1, 2, 4, 8, 12];
const FOLLOW_UP = [0, 3, 7, 14];

/** Doctor's instant consult desk: online switch, waiting queue, active chats. Polls every 5 s. */
export default function InstantScreen() {
  const t = useT();
  const handle = useErrorHandler();
  const q = useLoad<DoctorInstantQueue>(() => api.getDoctorInstantQueue(), [], { fallback: "Could not load instant consults.", pollMs: 5000 });
  const [hours, setHours] = useState(4);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const d = q.data;
  const s = d?.settings;

  async function save(patch: Parameters<typeof api.updateDoctorInstantSettings>[0], key: string) {
    setBusy(key);
    setError(null);
    try {
      const settings = await api.updateDoctorInstantSettings(patch);
      q.setData((prev) => (prev ? { ...prev, settings } : prev));
      await q.reload({ silent: true });
    } catch (err) {
      setError(handle(err, "Could not save."));
    } finally {
      setBusy(null);
    }
  }

  async function accept(id: string) {
    setBusy(id);
    setError(null);
    try {
      await api.acceptConsult(id);
      router.push(`/consult/${id}`);
    } catch (err) {
      setError(err instanceof ApiClientError && err.code === "ALREADY_TAKEN" ? t("consult.dTaken") : handle(err, "Could not accept."));
      await q.reload({ silent: true });
    } finally {
      setBusy(null);
    }
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={q.refreshing} onRefresh={() => void q.reload()} />}
    >
      <Muted>{t("consult.dIntro")}</Muted>
      <StateView loading={q.loading} error={q.error} onRetry={() => void q.reload()}>
        {d && s ? (
          <>
            <Panel style={{ gap: 10 }}>
              <Text style={{ color: s.online ? colors.primary : colors.ink, fontWeight: "700", fontSize: 17 }}>
                {s.online ? t("consult.dOnline") : t("consult.dOffline")}
                {s.online && s.onlineUntil ? ` · ${t("consult.dUntil", { time: formatIstTime(s.onlineUntil) })}` : ""}
              </Text>
              {!s.approved ? <Notice tone="amber">{t("consult.dNeedsApproval")}</Notice> : null}
              <ToggleRow label={t("consult.dOptIn")} value={s.enabled} disabled={busy !== null} onChange={(v) => void save({ enabled: v }, "enabled")} />
              {s.online ? (
                <Button variant="ghost" label={t("consult.dGoOffline")} loading={busy === "online"} onPress={() => void save({ onlineHours: 0 }, "online")} />
              ) : (
                <>
                  <ChipRow options={HOURS.map((h) => ({ value: h, label: `${h} h` }))} value={hours} onChange={setHours} />
                  <Button
                    label={t("consult.dGoOnline")}
                    disabled={!s.enabled || !s.approved}
                    loading={busy === "online"}
                    onPress={() => void save({ onlineHours: hours }, "online")}
                  />
                </>
              )}
              <Label>{t("consult.dFollowUpDays")}</Label>
              <ChipRow
                options={FOLLOW_UP.map((n) => ({ value: n, label: n === 0 ? t("consult.dOff") : t("consult.dDays", { n }) }))}
                value={s.followUpFreeDays}
                onChange={(n) => void save({ followUpFreeDays: n }, "followup")}
              />
              <ErrorText>{error}</ErrorText>
            </Panel>

            <Label>{t("consult.dQueue")}</Label>
            {d.queue.length === 0 ? (
              <Notice tone="grey" icon="time-outline">
                {t("consult.dQueueEmpty")}
              </Notice>
            ) : (
              d.queue.map((c) => (
                <Panel key={c.id} style={{ gap: 6 }}>
                  <Text style={{ color: colors.ink, fontWeight: "700" }}>
                    {c.topic} · {c.patientName}
                  </Text>
                  <Muted>
                    {c.expiresAt ? t("consult.dCloses", { time: formatIstTime(c.expiresAt) }) : ""} · {t("consult.dEarn", { amount: rupees(c.doctorSharePaise) })}
                  </Muted>
                  {c.symptoms ? <Text style={{ color: colors.ink }}>{c.symptoms}</Text> : null}
                  <View>
                    <Button label={t("consult.dAccept")} disabled={!s.online} loading={busy === c.id} onPress={() => void accept(c.id)} />
                  </View>
                </Panel>
              ))
            )}

            {d.active.length ? (
              <RowGroup title={t("consult.dActive")}>
                {d.active.map((c) => (
                  <ListRow
                    key={c.id}
                    icon="chatbubbles-outline"
                    title={`${c.patientName} · ${c.topic}`}
                    subtitle={c.lastMessage ? c.lastMessage.body : null}
                    badge={c.unread || undefined}
                    onPress={() => router.push(`/consult/${c.id}`)}
                  />
                ))}
              </RowGroup>
            ) : null}
            {d.followUps.length ? (
              <RowGroup title={t("consult.dFollowUps")}>
                {d.followUps.map((c) => (
                  <ListRow
                    key={c.id}
                    icon="chatbubble-ellipses-outline"
                    title={`${c.patientName} · ${c.topic}`}
                    subtitle={c.followUpUntil ? formatIstShort(c.followUpUntil) : null}
                    badge={c.unread || undefined}
                    onPress={() => router.push(`/consult/${c.id}`)}
                  />
                ))}
              </RowGroup>
            ) : null}
          </>
        ) : null}
      </StateView>
    </ScrollView>
  );
}
