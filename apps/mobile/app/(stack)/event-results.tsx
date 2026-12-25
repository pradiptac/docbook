import { useState } from "react";
import { Linking, Pressable, RefreshControl, Text, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { CallBackRow, CallStatus, EventHostSide, EventResultsView } from "@docbook/api-client";
import { EventHead } from "@/components/events";
import { IconTile } from "@/components/habits";
import { Tag } from "@/components/procedures";
import { Button, ChipRow, ErrorText, Field, Muted, Notice, Panel, ScrollScreen, SectionTitle, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { colors, hues, spacing, type, type Hue } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const CALL_HUE: Record<CallStatus, Hue | "grey"> = {
  to_call: "amber",
  called: "sky",
  no_answer: "peach",
  booked: "mint",
  not_needed: "grey",
};

function CallRow({
  row,
  statuses,
  onSave,
}: {
  row: CallBackRow;
  statuses: EventResultsView["callStatuses"];
  onSave: (status: CallStatus, note: string) => Promise<void>;
}) {
  const [status, setStatus] = useState<CallStatus>(row.callStatus);
  const [note, setNote] = useState(row.callNote ?? "");
  const [busy, setBusy] = useState(false);
  const dirty = status !== row.callStatus || note.trim() !== (row.callNote ?? "");
  return (
    <Panel style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" }}>
        <IconTile icon="call-outline" hue="amber" size={36} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: colors.ink }]}>{`${row.name}${row.age != null ? ` · ${row.age} yrs` : ""}`}</Text>
          {row.phone ? (
            <Pressable onPress={() => void Linking.openURL(`tel:${row.phone}`)} accessibilityRole="link" accessibilityLabel={`Call ${row.name}`}>
              <Text style={[type.subhead, { color: colors.primary }]}>{row.phone}</Text>
            </Pressable>
          ) : (
            <Muted>No mobile number</Muted>
          )}
          <Text style={[type.subhead, { color: colors.ink }]}>{row.reading}</Text>
        </View>
        <Tag label={row.callStatusLabel} hue={CALL_HUE[row.callStatus]} />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {row.walkIn ? <Tag label="Walk-in" hue="peach" /> : null}
        {row.savedToRecord ? <Tag label="In record" hue="teal" /> : null}
        {row.flags.map((f) => (
          <Tag key={f.kind} label={f.label} hue={f.tone === 2 ? "peach" : "amber"} />
        ))}
      </View>
      <ChipRow<CallStatus> options={statuses.map((s) => ({ value: s.key, label: s.label }))} value={status} onChange={setStatus} wrap />
      <Field value={note} onChangeText={setNote} placeholder="Note (optional)" maxLength={300} accessibilityLabel={`Call note for ${row.name}`} />
      <Button
        compact
        label="Save"
        loading={busy}
        disabled={!dirty || busy}
        onPress={async () => {
          setBusy(true);
          try {
            await onSave(status, note);
          } finally {
            setBusy(false);
          }
        }}
      />
      {row.callUpdated ? <Text style={[type.caption, { color: colors.muted }]}>{`Updated ${row.callUpdated}`}</Text> : null}
    </Panel>
  );
}

/** Plan K4: how a camp went: counts, readings, call-backs, the thank-you and feedback. */
export default function EventResultsScreen() {
  const { side: raw, id = "" } = useLocalSearchParams<{ side?: string; id: string }>();
  const side: EventHostSide = raw === "clinics" ? "clinics" : "doctors";
  const handle = useErrorHandler();
  const data = useLoad<EventResultsView>(() => api.getEventResults(side, id), [side, id], {
    fallback: "Could not load the results.",
  });
  const [note, setNote] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const r = data.data;
  const noteText = note ?? (r ? `Thank you for coming to ${r.event.title}. We hope it was useful. If any reading was outside the usual range, please book a check soon. Take care.` : "");

  const tiles: { label: string; value: number; icon: React.ComponentProps<typeof IconTile>["icon"]; hue: Hue }[] = r
    ? [
        { label: "Booked", value: r.totals.booked, icon: "clipboard-outline", hue: "teal" },
        { label: "Came", value: r.totals.came, icon: "person-add-outline", hue: "mint" },
        { label: "Did not come", value: r.totals.noShows, icon: "person-remove-outline", hue: "lavender" },
        { label: "Walk-ins", value: r.totals.walkIns, icon: "walk-outline", hue: "peach" },
        { label: "Readings", value: r.totals.readings, icon: "pulse-outline", hue: "sky" },
        { label: "Follow-up", value: r.totals.followUp, icon: "alert-circle-outline", hue: "amber" },
      ]
    : [];

  return (
    <ScrollScreen refreshControl={<RefreshControl refreshing={data.refreshing} onRefresh={() => void data.reload()} />}>
      <Stack.Screen options={{ title: "Event results", headerTitle: "Event results" }} />
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {r ? (
          <>
            <Panel>
              <EventHead kind={r.event.kind} title={r.event.title} whenLabel={r.event.whenLabel} where={r.event.venue} />
            </Panel>
            {message ? <Notice tone="mint">{message}</Notice> : null}
            <ErrorText>{error}</ErrorText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              {tiles.map((t) => (
                <View
                  key={t.label}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    backgroundColor: hues[t.hue].soft,
                    borderRadius: 14,
                    paddingHorizontal: 10,
                    paddingVertical: 8,
                    minWidth: "47%",
                    flexGrow: 1,
                  }}
                >
                  <IconTile icon={t.icon} hue={t.hue} size={30} />
                  <View>
                    <Text style={[type.headline, { color: hues[t.hue].ink }]}>{t.value}</Text>
                    <Text style={[type.caption, { color: hues[t.hue].ink }]}>{t.label}</Text>
                  </View>
                </View>
              ))}
            </View>

            {r.totals.readings ? (
              <Panel style={{ gap: 6 }}>
                {[
                  { label: "BP outside the usual range", value: r.flags.bp, icon: "heart-outline" as const, hue: "rose" as const },
                  { label: "Sugar outside the usual range", value: r.flags.sugar, icon: "water-outline" as const, hue: "sky" as const },
                  { label: "Weight outside the healthy range", value: r.flags.bmi, icon: "scale-outline" as const, hue: "lavender" as const },
                ].map((f) => (
                  <View key={f.label} style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
                    <IconTile icon={f.icon} hue={f.hue} size={30} />
                    <Text style={[type.headline, { color: colors.ink, width: 28 }]}>{f.value}</Text>
                    <Text style={[type.subhead, { color: colors.muted, flex: 1 }]}>{f.label}</Text>
                  </View>
                ))}
                <Muted>{`${r.totals.savedToRecord} of ${r.totals.readings} saved to the person's health record with their agreement.`}</Muted>
              </Panel>
            ) : null}

            <SectionTitle>{`Call-back list${r.callBack.length ? ` · ${r.callBack.filter((c) => c.callStatus === "to_call").length} to call` : ""}`}</SectionTitle>
            {r.callBack.length ? (
              r.callBack.map((c) => (
                <CallRow
                  key={c.signupId}
                  row={c}
                  statuses={r.callStatuses}
                  onSave={async (status, n) => {
                    try {
                      const res = await api.setEventCallBack(side, id, c.signupId, { status, note: n });
                      data.setData((x) => (x ? { ...x, callBack: x.callBack.map((y) => (y.signupId === c.signupId ? res.row : y)) } : x));
                      setError(null);
                      setMessage(`Saved: ${res.row.name}, ${res.row.callStatusLabel.toLowerCase()}.`);
                    } catch (err) {
                      setError(handle(err, "Could not save."));
                    }
                  }}
                />
              ))
            ) : (
              <Muted>Nobody to call back. People whose readings are outside the usual range appear here.</Muted>
            )}

            <SectionTitle>Thank-you and leaflets</SectionTitle>
            <Panel style={{ gap: spacing.sm }}>
              {r.thankYou.sent ? (
                <>
                  <Text style={[type.subhead, { color: hues.mint.ink }]}>{`Sent on ${r.thankYou.sentOn} to ${r.thankYou.recipients} ${r.thankYou.recipients === 1 ? "person" : "people"}.`}</Text>
                  <Text style={[type.body, { color: colors.ink }]}>{r.thankYou.note}</Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {r.thankYou.leaflets.map((l) => (
                      <Tag key={l.key} label={l.title} hue="teal" />
                    ))}
                  </View>
                </>
              ) : r.canThank ? (
                <>
                  <Field value={noteText} onChangeText={setNote} multiline maxLength={1000} accessibilityLabel="Thank-you note" />
                  <Muted>{`Leaflets to share (up to 5, ${picked.length} chosen)`}</Muted>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {r.leafletChoices.map((l) => {
                      const on = picked.includes(l.key);
                      return (
                        <Pressable
                          key={l.key}
                          onPress={() => setPicked((p) => (on ? p.filter((x) => x !== l.key) : p.length >= 5 ? p : [...p, l.key]))}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: on }}
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 4,
                            borderRadius: 999,
                            paddingHorizontal: 10,
                            paddingVertical: 5,
                            borderWidth: 1,
                            borderColor: on ? hues.teal.soft : colors.border,
                            backgroundColor: on ? hues.teal.soft : colors.panel,
                          }}
                        >
                          {on ? <Ionicons name="checkmark-circle" size={14} color={hues.teal.ink} /> : null}
                          <Text style={[type.footnote, { color: on ? hues.teal.ink : colors.ink }]}>{l.title}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Button
                    label={`Send to ${r.thankYou.recipients} ${r.thankYou.recipients === 1 ? "person" : "people"}`}
                    loading={busy}
                    disabled={busy || noteText.trim().length < 10}
                    onPress={async () => {
                      setBusy(true);
                      setError(null);
                      try {
                        const next = await api.sendEventThankYou(side, id, { note: noteText, leaflets: picked });
                        data.setData(next);
                        setMessage(`Thank-you sent to ${next.thankYou.recipients} ${next.thankYou.recipients === 1 ? "person" : "people"}.`);
                      } catch (err) {
                        setError(handle(err, "Could not send."));
                      } finally {
                        setBusy(false);
                      }
                    }}
                  />
                  <Muted>Goes to account holders who came, with a short feedback form. It can be sent once.</Muted>
                </>
              ) : (
                <Muted>{r.event.status !== "published" ? "A thank-you can be sent for published events." : "You can send a thank-you once the event has started."}</Muted>
              )}
            </Panel>

            <SectionTitle>Feedback</SectionTitle>
            <Panel style={{ gap: spacing.sm }}>
              {r.feedback.count ? (
                <>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" }}>
                    <Text style={[type.largeTitle, { color: colors.ink }]}>{r.feedback.average?.toFixed(1)}</Text>
                    <Ionicons name="star" size={22} color={hues.amber.ink} />
                    <Muted>{`${r.feedback.count} ${r.feedback.count === 1 ? "rating" : "ratings"}`}</Muted>
                    {r.feedback.recommendPct != null ? <Tag label={`${r.feedback.recommendPct}% would recommend it`} hue="mint" /> : null}
                  </View>
                  {r.feedback.comments.map((c, i) => (
                    <View key={i} style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8, gap: 2 }}>
                      <Text style={[type.caption, { color: colors.muted }]}>{`${"★".repeat(c.rating)}${"☆".repeat(5 - c.rating)} · ${c.date}`}</Text>
                      <Text style={[type.subhead, { color: colors.ink }]}>{c.comment}</Text>
                    </View>
                  ))}
                </>
              ) : (
                <Muted>No feedback yet. People who came can rate the event for 30 days.</Muted>
              )}
            </Panel>
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
