import { useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import type { ProviderReviewDto } from "@docbook/api-client";
import { Button, ErrorText, Field, LinkButton, Muted, Panel, Pill, Screen, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { formatIstShort } from "@/lib/format";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

/** Reviews of my doctor profile or my clinic, with public replies. */
export default function ManageReviewsScreen() {
  const params = useLocalSearchParams<{ kind?: string }>();
  const kind = params.kind === "clinic" ? "clinic" : "doctor";
  const list = useLoad(() => api.listOwnReviews(kind), [kind], { fallback: "Could not load reviews." });
  const items = list.data?.items ?? [];

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={() => void list.reload()} />}
        contentContainerStyle={{ gap: 10, paddingBottom: 48 }}
        keyboardShouldPersistTaps="handled"
      >
        <StateView
          loading={list.loading}
          error={list.error}
          onRetry={() => void list.reload()}
          empty={items.length === 0}
          emptyText="Reviews from patients appear here."
        >
          {list.data ? (
            <Panel style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Text style={{ fontSize: 28, fontWeight: "700", color: colors.ink }}>
                {list.data.averageRating != null ? list.data.averageRating.toFixed(1) : "–"}
              </Text>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.ink, fontWeight: "600" }}>
                  {list.data.count} review{list.data.count === 1 ? "" : "s"}
                </Text>
                <Muted>{list.data.unanswered ? `${list.data.unanswered} waiting for a reply` : "All replied"}</Muted>
              </View>
            </Panel>
          ) : null}
          {items.map((r) => (
            <ReviewItem key={r.id} review={r} reload={list.reload} />
          ))}
        </StateView>
      </ScrollView>
    </Screen>
  );
}

function ReviewItem({ review, reload }: { review: ProviderReviewDto; reload: () => Promise<void> }) {
  const handle = useErrorHandler();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(review.replyText ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(next: string) {
    setSaving(true);
    setError(null);
    try {
      await api.replyToReview(review.id, { kind: review.kind, text: next });
      setEditing(false);
      await reload();
    } catch (err) {
      setError(handle(err, "Could not save the reply."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text style={{ color: colors.primary, fontWeight: "700" }}>{"★".repeat(review.rating)}</Text>
        <Text style={{ flex: 1, color: colors.ink, fontWeight: "600" }}>{review.patientName}</Text>
        <Muted>{formatIstShort(review.createdAt)}</Muted>
      </View>
      {review.hidden ? <Pill label="Hidden by moderation" tone="grey" /> : null}
      {review.comment ? <Text style={{ color: colors.ink, lineHeight: 21 }}>{review.comment}</Text> : null}
      {editing ? (
        <>
          <Field value={text} onChangeText={setText} multiline maxLength={1000} placeholder="Thank the patient or respond kindly" />
          <ErrorText>{error}</ErrorText>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Button label="Post reply" compact flex disabled={!text.trim()} loading={saving} onPress={() => void save(text.trim())} />
            <Button label="Cancel" variant="ghost" compact flex onPress={() => setEditing(false)} />
          </View>
        </>
      ) : review.replyText ? (
        <View style={{ backgroundColor: colors.primarySoft, borderRadius: 10, padding: 10, gap: 4 }}>
          <Text style={{ color: colors.ink, fontSize: 14 }}>Your reply: {review.replyText}</Text>
          <View style={{ flexDirection: "row", gap: 16 }}>
            <LinkButton label="Edit" onPress={() => setEditing(true)} />
            <LinkButton label="Remove" tone="muted" disabled={saving} onPress={() => void save("")} />
          </View>
        </View>
      ) : (
        <LinkButton label="Reply publicly" onPress={() => setEditing(true)} />
      )}
    </Panel>
  );
}
