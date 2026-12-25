import { useState } from "react";
import { Alert, Image, Pressable, RefreshControl, Text, View } from "react-native";
import { Stack, router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { EventAfterView, MyEventSignupView, MyHealthEventsView } from "@docbook/api-client";
import { EventHead, ReadingPanel } from "@/components/events";
import { IconTile } from "@/components/habits";
import { Tag } from "@/components/procedures";
import { Button, ButtonRow, ErrorText, Field, LinkButton, Muted, Panel, ScrollScreen, SectionTitle, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { colors, hues, spacing, type } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

function Feedback({ slug, title, after }: { slug: string; title: string; after: EventAfterView }) {
  const handle = useErrorHandler();
  const [saved, setSaved] = useState(after.myFeedback);
  const [editing, setEditing] = useState(!after.myFeedback);
  const [rating, setRating] = useState(after.myFeedback?.rating ?? 0);
  const [recommend, setRecommend] = useState<boolean | null>(after.myFeedback?.recommend ?? null);
  const [comment, setComment] = useState(after.myFeedback?.comment ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!after.feedbackOpen && !saved) return null;
  async function send() {
    setBusy(true);
    setError(null);
    try {
      const r = await api.sendEventFeedback(slug, { rating, recommend, comment });
      setSaved(r.feedback);
      setEditing(false);
    } catch (err) {
      setError(handle(err, "Could not save. Please try again."));
    } finally {
      setBusy(false);
    }
  }
  const stars = (value: number, onPick?: (n: number) => void, size = 30) => (
    <View style={{ flexDirection: "row", gap: 4 }} accessibilityRole={onPick ? "radiogroup" : undefined}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable
          key={n}
          disabled={!onPick}
          onPress={() => onPick?.(n)}
          accessibilityRole={onPick ? "radio" : undefined}
          accessibilityLabel={`${n} star${n === 1 ? "" : "s"}`}
          accessibilityState={{ selected: value === n }}
          hitSlop={4}
        >
          <Ionicons name={n <= value ? "star" : "star-outline"} size={size} color={n <= value ? hues.amber.ink : colors.border} />
        </Pressable>
      ))}
    </View>
  );
  return (
    <Panel style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center" }}>
        <IconTile icon="star-outline" hue="amber" size={34} />
        <Text style={[type.headline, { color: colors.ink, flex: 1 }]}>{`How was ${title}?`}</Text>
      </View>
      {saved && !editing ? (
        <View style={{ gap: 6 }}>
          {stars(saved.rating, undefined, 18)}
          <Text style={[type.subhead, { color: hues.mint.ink }]}>Thank you for your feedback</Text>
          {after.feedbackOpen ? <LinkButton label="Change" onPress={() => setEditing(true)} /> : null}
        </View>
      ) : (
        <View style={{ gap: spacing.sm }}>
          {stars(rating, setRating)}
          <Text style={[type.subhead, { color: colors.ink }]}>Would you tell a friend about it?</Text>
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            {[
              { v: true, label: "Yes", icon: "thumbs-up-outline" as const, hue: "mint" as const },
              { v: false, label: "Not really", icon: "thumbs-down-outline" as const, hue: "peach" as const },
            ].map((o) => {
              const on = recommend === o.v;
              return (
                <Pressable
                  key={o.label}
                  onPress={() => setRecommend(on ? null : o.v)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  style={{
                    flexDirection: "row",
                    gap: 6,
                    alignItems: "center",
                    borderRadius: 999,
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderWidth: 1,
                    borderColor: on ? hues[o.hue].soft : colors.border,
                    backgroundColor: on ? hues[o.hue].soft : colors.panel,
                  }}
                >
                  <Ionicons name={o.icon} size={16} color={on ? hues[o.hue].ink : colors.muted} />
                  <Text style={[type.subhead, { color: on ? hues[o.hue].ink : colors.ink }]}>{o.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Field value={comment} onChangeText={setComment} placeholder="Anything to add? (optional)" multiline maxLength={600} />
          <ButtonRow>
            <Button label="Send feedback" onPress={() => void send()} loading={busy} disabled={!rating || busy} flex />
            {saved ? <Button label="Cancel" variant="ghost" onPress={() => setEditing(false)} flex /> : null}
          </ButtonRow>
          <ErrorText>{error}</ErrorText>
        </View>
      )}
    </Panel>
  );
}

function AfterPanel({ list }: { list: MyEventSignupView[] }) {
  const after = list.find((s) => s.after)?.after;
  const [open, setOpen] = useState<string | null>(null);
  const [hindi, setHindi] = useState(false);
  if (!after) return null;
  const e = list[0]!.event;
  return (
    <View style={{ gap: spacing.sm }}>
      {after.thankYouNote ? (
        <View style={{ flexDirection: "row", gap: spacing.sm, backgroundColor: hues.lavender.soft, borderRadius: 16, padding: 12 }}>
          <IconTile icon="heart-outline" hue="lavender" size={34} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[type.headline, { color: colors.ink }]}>{`A note from ${e.hostName}`}</Text>
            <Text style={[type.body, { color: colors.ink }]}>{after.thankYouNote}</Text>
            {after.thankYouOn ? <Text style={[type.caption, { color: colors.muted }]}>{after.thankYouOn}</Text> : null}
          </View>
        </View>
      ) : null}
      {after.leaflets.length ? (
        <Panel style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
            <IconTile icon="book-outline" hue="teal" size={34} />
            <Text style={[type.headline, { color: colors.ink, flex: 1 }]}>Leaflets to read</Text>
            {after.leaflets.some((l) => l.bodyHi) ? (
              <LinkButton label={hindi ? "English" : "हिंदी"} onPress={() => setHindi((h) => !h)} />
            ) : null}
          </View>
          {after.leaflets.map((l) => {
            const on = open === l.key;
            return (
              <View key={l.key} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 12 }}>
                <Pressable
                  onPress={() => setOpen(on ? null : l.key)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: on }}
                  style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: 10 }}
                >
                  <Text style={[type.subhead, { color: colors.ink, flex: 1, fontWeight: "600" }]}>{hindi && l.titleHi ? l.titleHi : l.title}</Text>
                  <Ionicons name={on ? "chevron-up" : "chevron-down"} size={18} color={colors.muted} />
                </Pressable>
                {on ? (
                  <Text style={[type.subhead, { color: colors.ink, paddingHorizontal: 10, paddingBottom: 10 }]}>
                    {hindi && l.bodyHi ? l.bodyHi : l.bodyEn}
                  </Text>
                ) : null}
              </View>
            );
          })}
        </Panel>
      ) : null}
      <Feedback slug={e.slug} title={e.title} after={after} />
    </View>
  );
}

/** Plan K4: your places at camps and classes, the QR for the desk, readings and what came after. */
export default function MyEventsScreen() {
  const handle = useErrorHandler();
  const data = useLoad<MyHealthEventsView>(() => api.getMyHealthEvents(), [], {
    fallback: "Could not load your events.",
  });
  const [showQr, setShowQr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const d = data.data;

  const groups = (list: MyEventSignupView[]) => {
    const m = new Map<string, MyEventSignupView[]>();
    for (const s of list) m.set(s.event.slug, [...(m.get(s.event.slug) ?? []), s]);
    return [...m.values()];
  };

  function giveUp(s: MyEventSignupView) {
    Alert.alert(
      s.status === "confirmed" ? `Give up ${s.attendeeName}'s place?` : `Take ${s.attendeeName} off the waitlist?`,
      "Someone waiting may get the place.",
      [
        { text: "Keep it", style: "cancel" },
        {
          text: s.status === "confirmed" ? "Give up place" : "Leave waitlist",
          style: "destructive",
          onPress: async () => {
            setBusy(s.id);
            setError(null);
            try {
              await api.cancelEventBooking(s.id);
              await data.reload({ silent: true });
            } catch (err) {
              setError(handle(err, "Could not cancel. Please try again."));
            } finally {
              setBusy(null);
            }
          },
        },
      ],
    );
  }

  const card = (list: MyEventSignupView[], past: boolean) => {
    const e = list[0]!.event;
    const cancelled = e.status === "cancelled";
    return (
      <View key={e.slug} style={{ gap: spacing.sm }}>
        <Panel style={{ gap: spacing.sm }}>
          <Pressable onPress={() => router.push(`/event?slug=${encodeURIComponent(e.slug)}`)} accessibilityRole="link">
            <EventHead
              kind={e.kind}
              kindLabel={e.kindLabel}
              title={e.title}
              whenLabel={e.whenLabel}
              where={`${e.venue}, ${e.city} · by ${e.hostName}`}
              feeInr={e.feeInr}
              extra={cancelled ? <Tag label="Cancelled" hue="grey" /> : null}
            />
          </Pressable>
          {cancelled && e.cancelNote ? <Muted>{e.cancelNote}</Muted> : null}
          {list.map((s) => {
            const qr = d?.qr?.[s.id];
            return (
              <View key={s.id} style={{ gap: 6, backgroundColor: colors.bg, borderRadius: 12, padding: 10 }}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
                  <Text style={[type.headline, { color: colors.ink, flex: 1, minWidth: 120 }]}>{s.attendeeName}</Text>
                  {s.checkedIn ? (
                    <Tag label="Came" hue="mint" />
                  ) : s.status === "confirmed" ? (
                    <Tag label={`Booked · code ${s.code}`} hue="mint" />
                  ) : (
                    <Tag label={`Waitlist · number ${s.position ?? "?"}`} hue="amber" />
                  )}
                </View>
                {!past && !cancelled && !s.checkedIn ? (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}>
                    {qr ? (
                      <LinkButton label={showQr === s.id ? "Hide QR" : "Show at the desk"} onPress={() => setShowQr(showQr === s.id ? null : s.id)} />
                    ) : null}
                    <LinkButton
                      label={s.status === "confirmed" ? "Give up place" : "Leave waitlist"}
                      tone="danger"
                      disabled={busy === s.id}
                      onPress={() => giveUp(s)}
                    />
                  </View>
                ) : null}
                {showQr === s.id && qr ? (
                  <View style={{ alignItems: "center", gap: 6, backgroundColor: colors.panel, borderRadius: 12, padding: 12 }}>
                    <Image source={{ uri: qr }} style={{ width: 200, height: 200 }} accessibilityLabel={`QR code for booking ${s.code}`} />
                    <Muted>Show this at the desk, or say the code:</Muted>
                    <Text style={{ fontSize: 28, letterSpacing: 6, fontWeight: "600", color: colors.ink, fontFamily: "monospace" }}>{s.code}</Text>
                  </View>
                ) : null}
                {s.reading ? <ReadingPanel r={s.reading} hostName={e.hostName} hostPath={e.hostPath} /> : null}
                {s.certificate ? (
                  <Button
                    compact
                    variant="ghost"
                    label={`Certificate for ${s.attendeeName}`}
                    onPress={() => router.push(`/event-certificate?id=${encodeURIComponent(s.id)}`)}
                  />
                ) : null}
              </View>
            );
          })}
        </Panel>
        <AfterPanel list={list} />
      </View>
    );
  };

  return (
    <ScrollScreen refreshControl={<RefreshControl refreshing={data.refreshing} onRefresh={() => void data.reload()} />}>
      <Stack.Screen options={{ title: "My events", headerTitle: "My events" }} />
      <ErrorText>{error}</ErrorText>
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {d ? (
          <>
            {d.upcoming.length ? (
              groups(d.upcoming).map((g) => card(g, false))
            ) : (
              <Panel>
                <Muted>No camps or classes booked yet.</Muted>
              </Panel>
            )}
            <Button label="Find camps and classes" onPress={() => router.push("/events")} />
            {d.past.length ? (
              <>
                <SectionTitle>Past</SectionTitle>
                {groups(d.past).map((g) => card(g, true))}
              </>
            ) : null}
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
