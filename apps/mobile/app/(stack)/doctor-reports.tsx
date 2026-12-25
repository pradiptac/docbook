import { useState } from "react";
import { Text, View } from "react-native";
import { Stack } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { DoctorReportReview, ReviewVerdictKey } from "@docbook/api-client";
import {
  Button,
  ChipRow,
  ErrorText,
  Field,
  LinkButton,
  Muted,
  Notice,
  Panel,
  ScrollScreen,
  SectionTitle,
  StateView,
} from "@/components/ui";
import { api } from "@/lib/api";
import { extensionFor, openSignedFile } from "@/lib/files";
import { formatIstDate } from "@/lib/format";
import { colors, hues, type Hue } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

/** Plan E1, doctor side: reports patients sent for a quick look, answered with a short verdict. */

const VERDICT_HUE: Record<ReviewVerdictKey, Hue> = {
  normal: "mint",
  discuss: "sky",
  change_medicine: "amber",
  repeat_test: "lavender",
};

function ReportHeader({ r }: { r: DoctorReportReview }) {
  const hue: Hue = r.verdict ? VERDICT_HUE[r.verdict] : "teal";
  return (
    <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 10,
          backgroundColor: hues[hue].soft,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons
          name="document-attach-outline"
          size={18}
          color={hues[hue].ink}
        />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: colors.ink, fontWeight: "700" }}>
          {r.recordTitle}
        </Text>
        <Muted>{`${r.patient} · report ${formatIstDate(r.recordDate)} · asked ${formatIstDate(r.askedAt)}`}</Muted>
      </View>
    </View>
  );
}

function WaitingCard({
  r,
  verdicts,
  onAnswered,
}: {
  r: DoctorReportReview;
  verdicts: Array<{ key: ReviewVerdictKey; label: string }>;
  onAnswered: () => void;
}) {
  const handle = useErrorHandler();
  const [verdict, setVerdict] = useState<ReviewVerdictKey | null>(null);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const needsLine = verdict === "change_medicine" || verdict === "repeat_test";

  async function send() {
    if (!verdict) return;
    setBusy(true);
    setError(null);
    try {
      await api.answerReportReview(r.id, {
        verdict,
        reply: reply.trim() || null,
      });
      onAnswered();
    } catch (err) {
      setError(handle(err, "Could not send your answer."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel style={{ gap: 8 }}>
      <ReportHeader r={r} />
      {r.question ? (
        <Text
          style={{ color: colors.ink, fontSize: 14 }}
        >{`“${r.question}”`}</Text>
      ) : null}
      <LinkButton
        label="Open the report"
        onPress={() =>
          void openSignedFile(
            api.healthRecordUrl(r.recordUrl),
            `${r.recordTitle}.${extensionFor(r.contentType)}`,
            r.contentType,
          ).catch(() => null)
        }
      />
      <ChipRow
        options={verdicts.map((v) => ({ value: v.key, label: v.label }))}
        value={verdict}
        onChange={setVerdict}
        wrap
      />
      <Field
        value={reply}
        onChangeText={(v) => setReply(v.slice(0, 600))}
        placeholder={
          needsLine
            ? "What should the patient do? (needed)"
            : "Add a line (optional)"
        }
        multiline
        style={{ minHeight: 60, textAlignVertical: "top" }}
      />
      <ErrorText>{error}</ErrorText>
      <Button
        label="Send answer"
        onPress={() => void send()}
        loading={busy}
        disabled={!verdict || (needsLine && !reply.trim())}
      />
    </Panel>
  );
}

export default function DoctorReportsScreen() {
  const data = useLoad(() => api.doctorReportReviews(), [], {
    fallback: "Could not load reports.",
  });
  const d = data.data;
  return (
    <ScrollScreen>
      <Stack.Screen
        options={{
          title: "Reports to look at",
          headerTitle: "Reports to look at",
        }}
      />
      <Muted>
        Patients you have seen sent these for a quick look. Pick a verdict; add
        a line when something needs doing.
      </Muted>
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {d ? (
          <>
            {d.waiting.length ? (
              d.waiting.map((r) => (
                <WaitingCard
                  key={r.id}
                  r={r}
                  verdicts={d.verdicts}
                  onAnswered={() => void data.reload({ silent: true })}
                />
              ))
            ) : (
              <Notice tone="mint">
                Nothing waiting. New reports show up here and in your morning
                brief.
              </Notice>
            )}
            {d.answered.length ? <SectionTitle>Answered</SectionTitle> : null}
            {d.answered.map((r) => {
              const hue: Hue = r.verdict ? VERDICT_HUE[r.verdict] : "teal";
              return (
                <Panel key={r.id} style={{ gap: 6 }}>
                  <ReportHeader r={r} />
                  <Text style={{ color: hues[hue].ink, fontWeight: "700" }}>
                    {r.verdictLabel}
                  </Text>
                  {r.reply ? <Muted>{r.reply}</Muted> : null}
                </Panel>
              );
            })}
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
