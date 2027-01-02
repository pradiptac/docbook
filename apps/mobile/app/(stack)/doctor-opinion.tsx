import { useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import type { DoctorOpinionView } from "@docbook/api-client";
import { OPINION_STATUS } from "@/components/certificates";
import { SureButton } from "@/components/phone-list";
import {
  Button,
  ErrorText,
  Field,
  IconTile,
  Label,
  ListRow,
  Muted,
  Notice,
  Panel,
  Pill,
  RowGroup,
  ScrollScreen,
  SectionTitle,
  StateView,
  ToggleRow,
} from "@/components/ui";
import { api } from "@/lib/api";
import { formatCalendarDate, formatIstDate, formatIstShort, rupees } from "@/lib/format";
import { colors, type } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

/** One second-opinion question with its records, and the doctor's answer. */
export default function DoctorOpinionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const fail = useErrorHandler();
  const data = useLoad<DoctorOpinionView>(() => api.getDoctorOpinion(id), [id], { fallback: "Could not load this request." });
  const [error, setError] = useState<string | null>(null);
  const o = data.data;
  const status = o ? OPINION_STATUS[o.status] : undefined;

  async function open(r: DoctorOpinionView["records"][number]) {
    setError(null);
    try {
      // Loaded here: the file parts of the app exist on phones only.
      const { extensionFor, openSignedFile } = await import("@/lib/files");
      await openSignedFile(
        api.healthRecordUrl(`/api/v1/me/health-records/${encodeURIComponent(r.id)}`),
        `${r.title}.${extensionFor(r.contentType)}`,
        r.contentType,
      );
    } catch (e) {
      setError(fail(e, "Could not open this file."));
    }
  }

  return (
    <ScrollScreen>
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {o ? (
          <>
            <Panel style={{ gap: 10 }}>
              <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
                <IconTile icon="person-outline" tone="lavender" size={40} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[type.headline, { color: colors.ink }]}>{o.patientName}</Text>
                  <Muted>{`Asked ${formatIstDate(o.createdAt)} · you receive ${rupees(o.doctorSharePaise)}`}</Muted>
                  <View style={{ flexDirection: "row" }}>
                    <Pill label={status?.label ?? o.status} tone={status?.tone ?? "grey"} />
                  </View>
                </View>
              </View>
              {o.status === "OPEN" && o.dueAt ? (
                <Notice
                  tone="amber"
                  icon="time-outline"
                >{`Reply by ${formatIstShort(o.dueAt)}. After that the patient is refunded.`}</Notice>
              ) : null}
              <Label>Question</Label>
              <Text selectable style={[type.body, { color: colors.ink }]}>
                {o.question}
              </Text>
            </Panel>
            {o.records.length ? (
              <RowGroup title="Records sent with it">
                {o.records.map((r) => (
                  <ListRow
                    key={r.id}
                    icon="document-attach-outline"
                    title={r.title}
                    subtitle={formatCalendarDate(r.recordDate)}
                    onPress={() => void open(r)}
                  />
                ))}
              </RowGroup>
            ) : (
              <Muted>No records were sent with this question.</Muted>
            )}
            <ErrorText>{error}</ErrorText>
            {o.status === "OPEN" ? <Reply id={o.id} onDone={data.setData} /> : null}
            {o.answer ? (
              <>
                <SectionTitle>Your answer</SectionTitle>
                <Panel style={{ gap: 8 }}>
                  {o.answeredAt ? <Muted>{formatIstShort(o.answeredAt)}</Muted> : null}
                  <Text selectable style={[type.body, { color: colors.ink }]}>
                    {o.answer}
                  </Text>
                  {o.suggestVisit ? <Notice tone="sky">You suggested a visit.</Notice> : null}
                </Panel>
              </>
            ) : null}
            {o.status === "DECLINED" ? (
              <Notice tone="grey">{`You declined: “${o.declineReason ?? ""}”. The patient was refunded.`}</Notice>
            ) : null}
            {o.status === "EXPIRED" ? <Notice tone="grey">No answer was sent in time; the patient was refunded.</Notice> : null}
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}

function Reply({ id, onDone }: { id: string; onDone: (o: DoctorOpinionView) => void }) {
  const fail = useErrorHandler();
  const [answer, setAnswer] = useState("");
  const [visit, setVisit] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<"answer" | "decline" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const length = answer.trim().length;
  async function run(key: "answer" | "decline", fn: () => Promise<DoctorOpinionView>) {
    setBusy(key);
    setError(null);
    try {
      onDone(await fn());
    } catch (e) {
      setError(fail(e, "Could not send. Please try again."));
      setBusy(null);
    }
  }
  return (
    <>
      <SectionTitle>Write your answer</SectionTitle>
      <Panel style={{ gap: 10 }}>
        <Field
          value={answer}
          onChangeText={setAnswer}
          multiline
          maxLength={4000}
          style={{ minHeight: 160, textAlignVertical: "top" }}
          placeholder="What the reports show, what you'd advise, and what to watch for."
          accessibilityLabel="Your answer"
        />
        <Muted>{length < 40 ? `${length} letters, at least 40` : `${length} of 4,000`}</Muted>
        <ToggleRow label="Suggest a visit" hint="The patient sees a button to book you." value={visit} onChange={setVisit} />
        <ErrorText>{error}</ErrorText>
        <Button
          label="Send answer"
          disabled={length < 40 || busy !== null}
          loading={busy === "answer"}
          onPress={() => void run("answer", () => api.answerOpinion(id, { answer, suggestVisit: visit }))}
        />
      </Panel>
      <SectionTitle>{"Can't answer this one?"}</SectionTitle>
      <Panel style={{ gap: 10 }}>
        <Field
          value={reason}
          onChangeText={setReason}
          maxLength={300}
          placeholder="For example: this needs an in-person exam"
          accessibilityLabel="Reason for declining"
        />
        <SureButton
          label="Decline"
          question="Decline this request? The patient is told your reason and refunded in full."
          yes="Yes, decline"
          disabled={reason.trim().length < 5 || busy !== null}
          loading={busy === "decline"}
          onYes={() => void run("decline", () => api.declineOpinion(id, reason))}
        />
      </Panel>
    </>
  );
}
