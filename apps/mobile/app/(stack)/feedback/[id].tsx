import { useEffect, useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Button, Chip, ErrorText, Field, Label, Muted, Notice, ScrollScreen, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { formatIst } from "@/lib/format";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const SCORES = Array.from({ length: 11 }, (_, i) => i);

/** Private post-visit feedback (0–10) for the clinic or doctor. */
export default function FeedbackScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const handle = useErrorHandler();
  const data = useLoad(() => api.getFeedback(id), [id], { fallback: "Could not load this visit." });
  const [score, setScore] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const a = data.data?.answer;
    if (a) {
      setScore(a.score);
      setComment(a.comment ?? "");
    }
  }, [data.data]);

  async function submit() {
    if (score == null) return;
    setSaving(true);
    setError(null);
    try {
      await api.submitFeedback(id, { score, ...(comment.trim() ? { comment: comment.trim() } : {}) });
      setDone(true);
    } catch (err) {
      setError(handle(err, "Could not send your feedback."));
    } finally {
      setSaving(false);
    }
  }

  const place = data.data?.clinicName ?? data.data?.doctorName ?? "this clinic";
  return (
    <ScrollScreen>
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {data.data ? (
          <>
            <Muted>
              {data.data.doctorName} · {formatIst(data.data.startsAt)}
            </Muted>
            <Label>{`How likely are you to recommend ${place} to a friend?`}</Label>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {SCORES.map((n) => (
                <Chip key={n} label={String(n)} selected={score === n} onPress={() => setScore(n)} accessibilityLabel={`${n} out of 10`} />
              ))}
            </View>
            <Muted>0 = not likely, 10 = very likely. Only the clinic sees this.</Muted>
            <Field placeholder="What went well, or what could be better? (optional)" value={comment} onChangeText={setComment} multiline maxLength={1000} style={{ minHeight: 80, textAlignVertical: "top" }} />
            <ErrorText>{error}</ErrorText>
            {done ? <Notice>Thank you. Your feedback was sent.</Notice> : null}
            <Button label={data.data.answer ? "Update feedback" : "Send feedback"} disabled={score == null} loading={saving} onPress={() => void submit()} />
            {done ? <Button label="Done" variant="ghost" onPress={() => router.back()} /> : null}
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
