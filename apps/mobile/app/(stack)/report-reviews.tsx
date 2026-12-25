import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { Stack } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type {
  HealthRecordItem,
  MyReportReview,
  ReviewVerdictKey,
} from "@docbook/api-client";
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
  ScrollScreen,
  SectionTitle,
  StateView,
} from "@/components/ui";
import { TileHeading } from "@/components/visit-extras";
import { api } from "@/lib/api";
import { extensionFor, openSignedFile } from "@/lib/files";
import { formatIstDate } from "@/lib/format";
import { colors, hues, type Hue } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

/** Plan E1: ask a doctor you have seen to take a quick look at a report. */

const VERDICT_HUE: Record<ReviewVerdictKey, Hue> = {
  normal: "mint",
  discuss: "sky",
  change_medicine: "amber",
  repeat_test: "lavender",
};

function ReviewCard({
  r,
  onWithdraw,
}: {
  r: MyReportReview;
  onWithdraw: () => void;
}) {
  const hue: Hue = r.verdict ? VERDICT_HUE[r.verdict] : "peach";
  return (
    <Panel style={{ gap: 6 }}>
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
            name={r.verdict ? "checkmark-done-outline" : "hourglass-outline"}
            size={18}
            color={hues[hue].ink}
          />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: colors.ink, fontWeight: "700" }}>
            {r.recordTitle}
          </Text>
          <Muted>{`${r.doctorName} · asked ${formatIstDate(r.askedAt)}`}</Muted>
        </View>
      </View>
      {r.question ? (
        <Text
          style={{ color: colors.ink, fontSize: 14 }}
        >{`“${r.question}”`}</Text>
      ) : null}
      {r.status === "answered" ? (
        <View
          style={{
            backgroundColor: hues[hue].soft,
            borderRadius: 10,
            padding: 10,
            gap: 2,
          }}
        >
          <Text style={{ color: hues[hue].ink, fontWeight: "700" }}>
            {r.verdictLabel}
          </Text>
          {r.reply ? (
            <Text style={{ color: colors.ink, fontSize: 14 }}>{r.reply}</Text>
          ) : null}
          {r.answeredAt ? (
            <Text
              style={{ color: colors.muted, fontSize: 12 }}
            >{`Answered ${formatIstDate(r.answeredAt)}`}</Text>
          ) : null}
        </View>
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text
            style={{
              flex: 1,
              color: hues.peach.ink,
              fontSize: 13,
              fontWeight: "600",
            }}
          >
            Waiting for the doctor
          </Text>
          <LinkButton label="Withdraw" tone="muted" onPress={onWithdraw} />
        </View>
      )}
    </Panel>
  );
}

export default function ReportReviewsScreen() {
  const handle = useErrorHandler();
  const data = useLoad(
    async () => {
      const [reviews, records] = await Promise.all([
        api.myReportReviews(),
        api.listHealthRecords().catch(() => null),
      ]);
      return { ...reviews, records: records?.records ?? [] };
    },
    [],
    { fallback: "Could not load your report questions." },
  );
  const [recordId, setRecordId] = useState<string | null>(null);
  const [doctorId, setDoctorId] = useState<string | null>(null);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function ask(doc: string | null) {
    if (!recordId || !doc) return;
    setBusy(true);
    setError(null);
    try {
      await api.askReportReview({
        recordId,
        doctorProfileId: doc,
        question: question.trim() || null,
      });
      setRecordId(null);
      setQuestion("");
      await data.reload({ silent: true });
    } catch (err) {
      setError(handle(err, "Could not send the report."));
    } finally {
      setBusy(false);
    }
  }

  function withdraw(r: MyReportReview) {
    Alert.alert("Withdraw this question?", r.recordTitle, [
      { text: "Keep", style: "cancel" },
      {
        text: "Withdraw",
        style: "destructive",
        onPress: () =>
          void api
            .withdrawReportReview(r.id)
            .then(() => data.reload({ silent: true })),
      },
    ]);
  }

  const d = data.data;
  const doctors = (d?.doctors ?? []).filter((x) => x.accepts);
  const records: HealthRecordItem[] = (d?.records ?? []).slice(0, 12);
  const full = d ? d.openCount >= d.openLimit : false;
  const picked = records.find((r) => r.id === recordId);
  // With one doctor to ask, they are chosen already.
  const chosenDoctor =
    doctorId ?? (doctors.length === 1 ? doctors[0]!.doctorProfileId : null);

  return (
    <ScrollScreen>
      <Stack.Screen
        options={{
          title: "Ask about a report",
          headerTitle: "Ask about a report",
        }}
      />
      <Muted>
        Send a lab report or scan to a doctor you have seen in the last year.
        They reply with a short verdict: all normal, let&apos;s talk, a change
        in medicine or repeat the test.
      </Muted>
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
      >
        {d ? (
          <>
            <Panel style={{ gap: 8 }}>
              <TileHeading
                icon="document-attach-outline"
                hue="teal"
                title="Ask a doctor"
                hint={`${d.openCount} of ${d.openLimit} questions open`}
              />
              {!doctors.length ? (
                <Notice tone="grey">
                  After a completed visit, the doctor you saw can look at your
                  reports here.
                </Notice>
              ) : !records.length ? (
                <Notice tone="grey">
                  Add a report to your health record first, then come back to
                  ask.
                </Notice>
              ) : full ? (
                <Notice tone="amber">
                  You have {d.openLimit} questions waiting. Ask again once a
                  doctor answers.
                </Notice>
              ) : (
                <>
                  <Label>Report</Label>
                  <ChipRow
                    options={records.map((r) => ({
                      value: r.id,
                      label: `${r.title} · ${formatIstDate(r.recordDate)}`,
                    }))}
                    value={recordId}
                    onChange={setRecordId}
                  />
                  {picked ? (
                    <LinkButton
                      label="Open the report"
                      onPress={() =>
                        void openSignedFile(
                          api.healthRecordUrl(picked.url),
                          `${picked.title}.${extensionFor(picked.contentType)}`,
                          picked.contentType,
                        ).catch(() => null)
                      }
                    />
                  ) : null}
                  <Label>Doctor</Label>
                  <ChipRow
                    options={doctors.map((x) => ({
                      value: x.doctorProfileId,
                      label: x.speciality
                        ? `${x.name} · ${x.speciality}`
                        : x.name,
                    }))}
                    value={chosenDoctor}
                    onChange={setDoctorId}
                  />
                  <Label>Your question (optional)</Label>
                  <Field
                    value={question}
                    onChangeText={(v) => setQuestion(v.slice(0, 500))}
                    placeholder="e.g. Is my sugar level okay?"
                    multiline
                    style={{ minHeight: 70, textAlignVertical: "top" }}
                  />
                  <ErrorText>{error}</ErrorText>
                  <Button
                    label="Send to doctor"
                    onPress={() => void ask(chosenDoctor)}
                    loading={busy}
                    disabled={!recordId || !chosenDoctor}
                  />
                </>
              )}
            </Panel>
            {d.reviews.length ? (
              <SectionTitle>Your questions</SectionTitle>
            ) : null}
            {d.reviews.map((r) => (
              <ReviewCard key={r.id} r={r} onWithdraw={() => withdraw(r)} />
            ))}
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
