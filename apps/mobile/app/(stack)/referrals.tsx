import { useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import type { DoctorReferralDto, ReferralStatus } from "@docbook/api-client";
import {
  Button,
  ButtonRow,
  ChipRow,
  ErrorText,
  Field,
  Muted,
  Notice,
  Panel,
  Pill,
  Screen,
  StateView,
  type PillTone,
} from "@/components/ui";
import { api } from "@/lib/api";
import { formatIst, formatIstDate } from "@/lib/format";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";
import { useWorkspace } from "@/lib/workspace";

const STATUS: Record<ReferralStatus, { label: string; tone: PillTone }> = {
  sent: { label: "Waiting", tone: "amber" },
  accepted: { label: "Accepted", tone: "sky" },
  declined: { label: "Declined", tone: "grey" },
  booked: { label: "Booked", tone: "teal" },
  seen: { label: "Seen", tone: "mint" },
  cancelled: { label: "Withdrawn", tone: "grey" },
};
const URGENCY: Record<string, PillTone> = {
  urgent: "red",
  soon: "peach",
  routine: "lavender",
};

/** Referrals: a patient's from their doctors, or a doctor's received and sent. */
export default function ReferralsScreen() {
  const { workspace } = useWorkspace();
  return workspace === "doctor" ? <DoctorReferrals /> : <PatientReferrals />;
}

function PatientReferrals() {
  const list = useLoad(() => api.listMyReferrals(), [], {
    fallback: "Could not load referrals.",
  });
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
            <Notice tone="grey" icon="git-branch-outline">
              When a doctor refers you to a specialist, it shows here with a
              link to book.
            </Notice>
          ) : null}
          {rows.map((r) => (
            <Panel key={r.id} style={{ gap: 6 }}>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
              >
                <Text style={{ flex: 1, color: colors.ink, fontWeight: "700" }}>
                  {r.toDoctor}
                </Text>
                <Pill
                  label={STATUS[r.status].label}
                  tone={STATUS[r.status].tone}
                />
              </View>
              <Muted>
                {r.toSpecialities.join(", ") || "Specialist"} · for {r.patient}
              </Muted>
              <Text style={{ color: colors.ink }}>{r.reason}</Text>
              <Muted>
                Referred by {r.fromDoctor} on {formatIstDate(r.createdAt)} ·{" "}
                {r.urgency}
                {r.bookedFor ? ` · visit ${formatIst(r.bookedFor)}` : ""}
              </Muted>
              {r.status === "sent" || r.status === "accepted" ? (
                <Button
                  label="Book this visit"
                  compact
                  onPress={() => router.push(`/book/${r.toSlug}`)}
                />
              ) : null}
            </Panel>
          ))}
        </StateView>
      </ScrollView>
    </Screen>
  );
}

function DoctorReferrals() {
  const handle = useErrorHandler();
  const [tab, setTab] = useState<"in" | "out">("in");
  const [declining, setDeclining] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const list = useLoad(() => api.listDoctorReferrals(), [], {
    fallback: "Could not load referrals.",
  });
  const d = list.data;
  const rows = d ? (tab === "in" ? d.incoming : d.outgoing) : [];

  async function respond(r: DoctorReferralDto, action: "accept" | "decline") {
    if (action === "decline" && !note.trim())
      return setError("Add a short note for the referring doctor.");
    setBusy(r.id);
    setError(null);
    try {
      await api.respondReferral(
        r.id,
        action,
        action === "decline" ? note.trim() : undefined,
      );
      setDeclining(null);
      setNote("");
      await list.reload();
    } catch (err) {
      setError(handle(err, "Could not save your reply."));
    } finally {
      setBusy(null);
    }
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
        <StateView
          loading={list.loading}
          error={list.error}
          onRetry={() => void list.reload()}
        >
          {d ? (
            <>
              <ChipRow
                options={[
                  {
                    value: "in",
                    label: `Received${d.waiting ? ` · ${d.waiting} new` : ""}`,
                  },
                  { value: "out", label: `Sent · ${d.outgoing.length}` },
                ]}
                value={tab}
                onChange={setTab}
              />
              <ErrorText>{error}</ErrorText>
              {rows.length === 0 ? (
                <Notice tone="grey" icon="git-branch-outline">
                  {tab === "in"
                    ? "No referrals received yet."
                    : "Refer a patient from a finished visit on the web."}
                </Notice>
              ) : null}
              {rows.map((r) => (
                <Panel key={r.id} style={{ gap: 6 }}>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <Text
                      style={{ flex: 1, color: colors.ink, fontWeight: "700" }}
                    >
                      {r.patient}
                    </Text>
                    <Pill
                      label={r.urgency}
                      tone={URGENCY[r.urgency] ?? "grey"}
                    />
                    <Pill
                      label={STATUS[r.status].label}
                      tone={STATUS[r.status].tone}
                    />
                  </View>
                  <Muted>
                    {tab === "in" ? "From" : "To"} {r.otherDoctor} ·{" "}
                    {formatIstDate(r.createdAt)}
                  </Muted>
                  <Text style={{ color: colors.ink }}>{r.reason}</Text>
                  {r.note ? <Muted>Note: {r.note}</Muted> : null}
                  {r.replyNote ? <Muted>Reply: {r.replyNote}</Muted> : null}
                  {r.bookedFor ? (
                    <Muted>Visit {formatIst(r.bookedFor)}</Muted>
                  ) : null}
                  {tab === "in" && r.status === "sent" ? (
                    declining === r.id ? (
                      <>
                        <Field
                          placeholder="Why you can't take this one"
                          value={note}
                          onChangeText={setNote}
                          maxLength={300}
                        />
                        <ButtonRow>
                          <Button
                            label="Decline"
                            variant="danger"
                            flex
                            loading={busy === r.id}
                            onPress={() => void respond(r, "decline")}
                          />
                          <Button
                            label="Back"
                            variant="ghost"
                            flex
                            onPress={() => setDeclining(null)}
                          />
                        </ButtonRow>
                      </>
                    ) : (
                      <ButtonRow>
                        <Button
                          label="Accept"
                          flex
                          compact
                          loading={busy === r.id}
                          onPress={() => void respond(r, "accept")}
                        />
                        <Button
                          label="Decline"
                          variant="ghost"
                          flex
                          compact
                          onPress={() => setDeclining(r.id)}
                        />
                      </ButtonRow>
                    )
                  ) : null}
                </Panel>
              ))}
            </>
          ) : null}
        </StateView>
      </ScrollView>
    </Screen>
  );
}
