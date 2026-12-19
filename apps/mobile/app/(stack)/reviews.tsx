import { useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import type { ReviewableVisit } from "@docbook/api-client";
import { Button, Chip, ChipRow, ErrorText, Field, Muted, Notice, Panel, Screen, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { formatIst } from "@/lib/format";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const STARS = [1, 2, 3, 4, 5] as const;
const STAR_LABEL = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

/** Public star reviews for completed visits (doctor and/or clinic). */
export default function ReviewsScreen() {
  const list = useLoad(() => api.listReviewable(), [], { fallback: "Could not load your visits." });
  const [thanks, setThanks] = useState<string | null>(null);
  const rows = (list.data?.results ?? []).filter((r) => r.canReviewDoctor || r.canReviewClinic);

  return (
    <Screen style={{ paddingBottom: 0 }}>
      {thanks ? <Notice>{thanks}</Notice> : null}
      <ScrollView
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={() => void list.reload()} />}
        contentContainerStyle={{ gap: 10, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        <StateView
          loading={list.loading}
          error={list.error}
          onRetry={() => void list.reload()}
          empty={rows.length === 0}
          emptyText="You're all caught up. Completed visits you can rate appear here."
        >
          {rows.map((r) => (
            <ReviewCard
              key={r.id}
              visit={r}
              onDone={(msg) => {
                setThanks(msg);
                void list.reload();
              }}
            />
          ))}
        </StateView>
      </ScrollView>
    </Screen>
  );
}

function ReviewCard({ visit, onDone }: { visit: ReviewableVisit; onDone: (msg: string) => void }) {
  const handle = useErrorHandler();
  const targets = [
    ...(visit.canReviewDoctor ? [{ value: "doctor" as const, label: visit.doctor?.displayName ?? "Doctor" }] : []),
    ...(visit.canReviewClinic && visit.clinic ? [{ value: "clinic" as const, label: visit.clinic.name }] : []),
  ];
  const [target, setTarget] = useState<"doctor" | "clinic">(targets[0]?.value ?? "doctor");
  const [rating, setRating] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!rating) return;
    setSaving(true);
    setError(null);
    try {
      await api.createReview({
        appointmentId: visit.id,
        rating,
        target,
        ...(comment.trim() ? { comment: comment.trim() } : {}),
      });
      onDone("Thank you. Your review helps other patients.");
    } catch (err) {
      setError(handle(err, "Could not post your review."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel>
      <Text style={{ color: colors.ink, fontWeight: "700" }}>{visit.doctor?.displayName ?? "Visit"}</Text>
      <Muted>{formatIst(visit.startsAt)}</Muted>
      {targets.length > 1 ? <ChipRow options={targets} value={target} onChange={setTarget} /> : null}
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        {STARS.map((n) => (
          <Chip key={n} label={"★".repeat(n)} selected={rating === n} onPress={() => setRating(n)} accessibilityLabel={`${n} star${n === 1 ? "" : "s"}, ${STAR_LABEL[n]}`} />
        ))}
      </View>
      {rating ? <Muted>{STAR_LABEL[rating]}</Muted> : null}
      <Field placeholder="Share a few words (optional)" value={comment} onChangeText={setComment} multiline maxLength={1000} />
      <ErrorText>{error}</ErrorText>
      <Button label="Post review" disabled={!rating} loading={saving} onPress={() => void submit()} />
    </Panel>
  );
}
