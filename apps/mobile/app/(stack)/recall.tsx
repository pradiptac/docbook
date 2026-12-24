import { useState } from "react";
import {
  Alert,
  Linking,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { templatesForMonth } from "@docbook/shared-types";
import type { RecallReason } from "@docbook/api-client";
import {
  Button,
  ChipRow,
  ErrorText,
  Field,
  Label,
  LinkButton,
  Muted,
  Notice,
  Panel,
  Pill,
  Screen,
  StateView,
} from "@/components/ui";
import { usePracticeScope } from "@/components/practice";
import { api } from "@/lib/api";
import { formatIstDate } from "@/lib/format";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const REASON: Record<RecallReason, string> = {
  follow_up: "Follow-up overdue",
  feeling_worse: "Not feeling better",
  medicines_ending: "Medicines running out",
};
const TEMPLATES = templatesForMonth(
  new Date(Date.now() + 5.5 * 3_600_000).getUTCMonth() + 1,
);

/** Patients to call back, one-by-one reminders and a campaign to all of them. */
export default function RecallScreen() {
  const scope = usePracticeScope();
  const handle = useErrorHandler();
  const [reason, setReason] = useState<RecallReason | "">("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const list = useLoad(
    () => api.getRecallList(scope, reason || undefined),
    [scope, reason],
    { fallback: "Could not load the recall list." },
  );
  const reach = useLoad(
    () => api.previewRecallCampaign(scope, reason || null),
    [scope, reason],
    { fallback: "" },
  );
  const past = useLoad(() => api.listRecallCampaigns(scope), [scope], {
    fallback: "",
  });
  const counts = list.data?.counts;

  async function remind(id: string) {
    setBusy(id);
    setError(null);
    try {
      await api.sendRecallReminder(scope, id);
      await list.reload();
    } catch (err) {
      setError(handle(err, "Could not send the reminder."));
    } finally {
      setBusy(null);
    }
  }

  function sendAll() {
    const n = reach.data?.reach ?? 0;
    if (!n) return;
    Alert.alert(
      `Send to ${n} patient${n === 1 ? "" : "s"}?`,
      message.trim() || "The standard recall message with a link to book.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Send",
          onPress: async () => {
            setBusy("all");
            setError(null);
            try {
              const r = await api.sendRecallCampaign(scope, {
                reason: reason || null,
                message: message.trim(),
              });
              Alert.alert(
                "Sent",
                `Sent to ${r.sent} patient${r.sent === 1 ? "" : "s"}.`,
              );
              setMessage("");
              await Promise.all([list.reload(), reach.reload(), past.reload()]);
            } catch (err) {
              setError(handle(err, "Could not send."));
            } finally {
              setBusy(null);
            }
          },
        },
      ],
    );
  }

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
        keyboardShouldPersistTaps="handled"
      >
        <ChipRow
          options={[
            {
              value: "" as const,
              label: `All${counts ? ` · ${counts.all}` : ""}`,
            },
            ...(Object.keys(REASON) as RecallReason[]).map((r) => ({
              value: r,
              label: `${REASON[r]}${counts ? ` · ${counts[r]}` : ""}`,
            })),
          ]}
          value={reason}
          onChange={setReason}
        />
        <ErrorText>{error}</ErrorText>
        <Panel style={{ gap: 8 }}>
          <Text style={{ color: colors.ink, fontWeight: "700" }}>
            Message everyone on this list
          </Text>
          <Label>Seasonal line</Label>
          <ChipRow
            options={TEMPLATES.map((t) => ({
              value: t.key,
              label: t.inSeason ? `${t.label} · in season` : t.label,
            }))}
            value={TEMPLATES.find((t) => t.text === message)?.key ?? null}
            onChange={(k) =>
              setMessage(TEMPLATES.find((t) => t.key === k)?.text ?? "")
            }
          />
          <Field
            placeholder="Personal line (optional)"
            value={message}
            onChangeText={setMessage}
            maxLength={300}
            multiline
          />
          <Muted>
            Patients reminded in the last week are skipped
            {reach.data?.skipped ? ` (${reach.data.skipped} now)` : ""}.
          </Muted>
          <Button
            label={reach.data ? `Send to ${reach.data.reach}` : "Send"}
            disabled={!reach.data?.reach}
            loading={busy === "all"}
            onPress={sendAll}
          />
        </Panel>
        <StateView
          loading={list.loading}
          error={list.error}
          onRetry={() => void list.reload()}
        >
          {list.data?.results.length === 0 ? (
            <Notice tone="mint">No one to call back right now.</Notice>
          ) : null}
          {list.data?.results.map((r) => (
            <Panel key={r.appointmentId} style={{ gap: 6 }}>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <Text style={{ flex: 1, color: colors.ink, fontWeight: "700" }}>
                  {r.patientName}
                </Text>
                {r.remindedAt ? (
                  <Pill
                    label={`Reminded ${formatIstDate(r.remindedAt)}`}
                    tone="grey"
                  />
                ) : null}
              </View>
              <Muted>
                Last visit {formatIstDate(r.lastVisitAt)}
                {scope === "clinic" ? ` · ${r.doctorName}` : ""}
              </Muted>
              {r.reasons.map((x) => (
                <View
                  key={x.reason}
                  style={{ flexDirection: "row", gap: 6, alignItems: "center" }}
                >
                  <Pill
                    label={REASON[x.reason]}
                    tone={
                      x.reason === "feeling_worse"
                        ? "rose"
                        : x.reason === "medicines_ending"
                          ? "amber"
                          : "sky"
                    }
                  />
                  <Text style={{ flex: 1, color: colors.muted, fontSize: 12 }}>
                    {x.detail}
                  </Text>
                </View>
              ))}
              <View style={{ flexDirection: "row", gap: 16 }}>
                <LinkButton
                  label={
                    busy === r.appointmentId ? "Sending…" : "Send reminder"
                  }
                  disabled={busy === r.appointmentId}
                  onPress={() => void remind(r.appointmentId)}
                />
                {r.phone ? (
                  <LinkButton
                    label="Call"
                    onPress={() => void Linking.openURL(`tel:${r.phone}`)}
                  />
                ) : null}
              </View>
            </Panel>
          ))}
        </StateView>
        {past.data?.length ? (
          <Panel style={{ gap: 6 }}>
            <Text style={{ color: colors.ink, fontWeight: "700" }}>
              Past campaigns
            </Text>
            {past.data.slice(0, 6).map((c) => (
              <Muted key={c.id}>
                {formatIstDate(c.createdAt)} ·{" "}
                {c.reason ? REASON[c.reason] : "Everyone"} · sent {c.sent} ·
                booked {c.booked}
                {c.bookedPct != null ? ` (${c.bookedPct}%)` : ""}
              </Muted>
            ))}
          </Panel>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
